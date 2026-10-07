import { useEffect, useState } from 'react';
import { deleteField, doc, getDoc, onSnapshot, setDoc, updateDoc } from 'firebase/firestore';
import { db } from '@/firebase';
import { obtenerTokenGraph } from '@/services/microsoftGraphToken';
import { Sesion, OutlookIntegrationState } from './formacionesData';
import { parseFechaCortaToISO } from './calendarioData';
import { COLOR_CERTIFICADO } from './certificadosData';

// Integración REAL con Microsoft Graph (calendario de Outlook y reuniones de Teams) usando el
// token delegado de quien conectó su cuenta (ver AuthContext.connectMicrosoftGraph). Los eventos
// se crean en el calendario de ESA persona y las invitaciones salen desde su cuenta.

const INTEGRACIONES_COLLECTION = 'ia_academy_integraciones';
const OUTLOOK_DOC_ID = 'outlook';
const GRAPH_URL = 'https://graph.microsoft.com/v1.0';
/** Zona horaria de Bogotá en el formato de Windows que Graph acepta (UTC−5, sin horario de verano). */
export const ZONA_HORARIA_GRAPH = 'SA Pacific Standard Time';

/** No hay token de Microsoft en esta pestaña: hay que conectar (o reconectar) la cuenta. */
export class MicrosoftNoConectadoError extends Error {}
/** Microsoft rechazó el token (expiró tras ~1 hora o se revocó): hay que reconectar. */
export class MicrosoftAuthExpiredError extends Error {}
/** La cuenta no tiene (o un administrador no aprobó) el permiso de calendario en Azure. */
export class MicrosoftPermisoDenegadoError extends Error {}
/** El evento ya no existe en el calendario de esta cuenta (borrado, o creado por otra persona). */
export class EventoOutlookNoEncontradoError extends Error {}

// Estado inicial de la integración: desconectada y sin sincronización automática hasta que
// alguien la conecte y la active explícitamente (crear eventos reales puede enviar invitaciones).
export const DEFAULT_OUTLOOK_STATE: OutlookIntegrationState = {
  conectado: false,
  emailConectado: null,
  nombreCuenta: null,
  autoSync: false,
  ultimoSync: null,
};

/** Hook reactivo para el estado de la integración de Outlook (documento compartido en Firestore). */
export function useOutlookIntegration(): OutlookIntegrationState {
  const [state, setState] = useState<OutlookIntegrationState>(DEFAULT_OUTLOOK_STATE);

  useEffect(() => {
    const docRef = doc(db, INTEGRACIONES_COLLECTION, OUTLOOK_DOC_ID);
    const unsubscribe = onSnapshot(
      docRef,
      (snap) => {
        if (snap.exists()) {
          setState({ ...DEFAULT_OUTLOOK_STATE, ...(snap.data() as OutlookIntegrationState) });
        } else {
          setDoc(docRef, DEFAULT_OUTLOOK_STATE).catch((err) =>
            console.warn('Error inicializando doc de Outlook:', err),
          );
        }
      },
      (err) => {
        console.warn('Error suscribiendo a integración Outlook:', err);
        setState((prev) => ({ ...prev, conectado: false }));
      },
    );

    return () => unsubscribe();
  }, []);

  return state;
}

/** Llamada autenticada a Graph con el token de esta pestaña; traduce los errores a clases propias. */
async function graphFetch(ruta: string, init?: RequestInit): Promise<Response> {
  const token = obtenerTokenGraph();
  if (!token) throw new MicrosoftNoConectadoError('Conecta tu cuenta de Microsoft para usar Outlook y Teams.');

  const res = await fetch(`${GRAPH_URL}${ruta}`, {
    ...init,
    headers: { ...(init?.headers || {}), Authorization: `Bearer ${token}` },
  });
  if (res.status === 401) throw new MicrosoftAuthExpiredError('La conexión con Microsoft expiró o fue revocada.');
  if (res.status === 403) {
    throw new MicrosoftPermisoDenegadoError(
      'Tu cuenta no tiene permiso para usar el calendario (Calendars.ReadWrite). Un administrador de Microsoft 365 debe aprobarlo.',
    );
  }
  if (res.status === 404) throw new EventoOutlookNoEncontradoError('El evento no existe en este calendario de Outlook.');
  if (!res.ok) throw new Error(`Error de Microsoft Graph (${res.status}): ${await motivoDelError(res)}`);
  return res;
}

/** Mensaje que Graph devuelve en el cuerpo del error; si el cuerpo no es JSON, el texto del estado HTTP. */
async function motivoDelError(res: Response): Promise<string> {
  try {
    const cuerpo = (await res.json()) as { error?: { message?: string } } | null;
    return cuerpo?.error?.message || res.statusText;
  } catch {
    return res.statusText;
  }
}

/** Datos reales de la cuenta conectada (valida además que el token funcione). */
export async function perfilMicrosoft(): Promise<{ email: string; nombre: string }> {
  const res = await graphFetch('/me?$select=displayName,mail,userPrincipalName');
  const data = (await res.json()) as { displayName?: string; mail?: string | null; userPrincipalName?: string };
  const email = data.mail || data.userPrincipalName || '';
  return { email, nombre: data.displayName || email };
}

/** Guarda en Firestore quién conectó la integración (con los datos reales devueltos por Graph). */
export async function conectarOutlook(cuenta: { email: string; nombre: string }): Promise<void> {
  const docRef = doc(db, INTEGRACIONES_COLLECTION, OUTLOOK_DOC_ID);
  await setDoc(
    docRef,
    {
      conectado: true,
      emailConectado: cuenta.email,
      nombreCuenta: cuenta.nombre,
      ultimoSync: new Date().toISOString(),
      // Campo del antiguo modo de demostración: ya no existe.
      modoSimulado: deleteField(),
    },
    { merge: true },
  );
}

/** Desconectar la integración (la persona debe además olvidar su token con `disconnectMicrosoftGraph`). */
export async function desconectarOutlook(): Promise<void> {
  const docRef = doc(db, INTEGRACIONES_COLLECTION, OUTLOOK_DOC_ID);
  await updateDoc(docRef, {
    conectado: false,
    autoSync: false,
  });
}

/** Alternar sincronización automática de sesiones al crear o editarlas. */
export async function toggleAutoSync(enabled: boolean): Promise<void> {
  const docRef = doc(db, INTEGRACIONES_COLLECTION, OUTLOOK_DOC_ID);
  await updateDoc(docRef, { autoSync: enabled });
}

/** ¿Debe una sesión nueva o editada sincronizarse sola? Hace falta integración conectada, la
 * sincronización automática activa Y un token vivo en esta pestaña. */
export async function outlookListoParaAutoSync(): Promise<boolean> {
  if (!obtenerTokenGraph()) return false;
  const snap = await getDoc(doc(db, INTEGRACIONES_COLLECTION, OUTLOOK_DOC_ID));
  const estado = snap.exists() ? (snap.data() as Partial<OutlookIntegrationState>) : null;
  return Boolean(estado?.conectado && estado?.autoSync);
}

/** Los eventos creados por el antiguo modo de demostración llevan un id `ms_evt_…` inventado. */
export function esEventoSimulado(eventId?: string | null): boolean {
  return Boolean(eventId && eventId.startsWith('ms_evt_'));
}

/** Enlace de Teams utilizable: descarta los enlaces inventados por el antiguo modo de demostración. */
export function teamsUrlReal(url?: string | null): string | null {
  return url && !url.includes('meeting_ms_evt_') ? url : null;
}

export interface GraphEventAttendee {
  emailAddress: {
    address: string;
    name?: string;
  };
  type: 'required' | 'optional';
}

export interface GraphEventPayload {
  subject: string;
  body: {
    contentType: 'HTML';
    content: string;
  };
  start: {
    dateTime: string;
    timeZone: string;
  };
  end: {
    dateTime: string;
    timeZone: string;
  };
  location?: {
    displayName: string;
  };
  attendees?: GraphEventAttendee[];
  isOnlineMeeting?: boolean;
  onlineMeetingProvider?: 'teamsForBusiness';
}

/** Construye el payload formal de Microsoft Graph para una sesión */
/**
 * Colores del cuerpo HTML del evento de Outlook. Van en `style` en línea y como hex a propósito: el correo lo muestra el
 * cliente de Outlook/Teams del destinatario, que no conoce las variables CSS ni los temas de la aplicación.
 */
const COLORES_CORREO = {
  texto: '#14171c',
  subtitulo: '#333',
  descripcion: '#555',
  separador: '#d7dbe0',
  pie: '#767d87',
} as const;

const HTML_ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
/** Los textos de la sesión los escribe una persona: se escapan antes de ir al HTML del evento. */
const escaparHtml = (texto: string) => texto.replace(/[&<>"']/g, (c) => HTML_ESCAPES[c]);

export function buildGraphEventPayload(
  sesion: Partial<Sesion>,
  formacionNombre?: string,
  studentEmails: string[] = [],
): GraphEventPayload {
  const diaISO = sesion.fecha ? parseFechaCortaToISO(sesion.fecha) : new Date().toISOString().split('T')[0];
  const horaInicio = sesion.horaInicio || '08:00';
  const horaFin = sesion.horaFin || '10:00';

  const startDateTime = `${diaISO}T${horaInicio}:00`;
  const endDateTime = `${diaISO}T${horaFin}:00`;

  const isVirtual = sesion.modalidad === 'Virtual' || sesion.modalidad === 'Híbrida';
  const subject = `[IA Academy] ${formacionNombre || 'Formación'} · ${sesion.nombre || 'Sesión'}`;

  const attendees: GraphEventAttendee[] = studentEmails
    .filter((email) => Boolean(email && email.includes('@')))
    .map((address) => ({
      emailAddress: { address },
      type: 'required',
    }));

  const formacion = escaparHtml(formacionNombre || 'IA Academy');
  const nombreSesion = escaparHtml(sesion.nombre || 'Sesión de formación');
  const htmlContent = `
    <div style="font-family: Arial, sans-serif; line-height: 1.6; color: ${COLORES_CORREO.texto};">
      <h2 style="color: ${COLOR_CERTIFICADO}; margin-bottom: 4px;">${formacion}</h2>
      <h3 style="margin-top: 0; color: ${COLORES_CORREO.subtitulo};">${nombreSesion}</h3>
      <p><strong>Trainer / Responsable:</strong> ${escaparHtml(sesion.responsable || 'Sin asignar')}</p>
      <p><strong>Modalidad:</strong> ${escaparHtml(sesion.modalidad || 'Presencial')}</p>
      <p><strong>Ubicación:</strong> ${escaparHtml(sesion.ubicacion || 'Por definir')}</p>
      ${sesion.descripcion ? `<p style="margin-top: 12px; color: ${COLORES_CORREO.descripcion};">${escaparHtml(sesion.descripcion)}</p>` : ''}
      <hr style="border: none; border-top: 1px solid ${COLORES_CORREO.separador}; margin: 16px 0;" />
      <p style="font-size: 11px; color: ${COLORES_CORREO.pie};">Evento generado y sincronizado automáticamente por Campuslands CRM.</p>
    </div>
  `;

  const payload: GraphEventPayload = {
    subject,
    body: {
      contentType: 'HTML',
      content: htmlContent,
    },
    start: {
      dateTime: startDateTime,
      timeZone: ZONA_HORARIA_GRAPH,
    },
    end: {
      dateTime: endDateTime,
      timeZone: ZONA_HORARIA_GRAPH,
    },
    location: {
      displayName: sesion.ubicacion || 'Campuslands IA Academy',
    },
    attendees: attendees.length > 0 ? attendees : undefined,
    isOnlineMeeting: isVirtual,
    onlineMeetingProvider: isVirtual ? 'teamsForBusiness' : undefined,
  };

  return payload;
}

export interface SyncEventResult {
  outlookEventId: string;
  teamsMeetingUrl: string | null;
  webLink: string;
}

interface EventoGraph {
  id: string;
  webLink?: string;
  onlineMeeting?: { joinUrl?: string | null } | null;
}

const aResultado = (evento: EventoGraph): SyncEventResult => ({
  outlookEventId: evento.id,
  teamsMeetingUrl: evento.onlineMeeting?.joinUrl ?? null,
  webLink: evento.webLink ?? '',
});

const JSON_HEADERS = { 'Content-Type': 'application/json' };

async function publicarEvento(payload: GraphEventPayload): Promise<SyncEventResult> {
  const res = await graphFetch('/me/events', { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify(payload) });
  const resultado = aResultado((await res.json()) as EventoGraph);
  await registrarUltimoSync();
  return resultado;
}

/** Marca la hora del último sync. Es informativo: si falla no debe tumbar la sincronización. */
async function registrarUltimoSync(): Promise<void> {
  try {
    await setDoc(doc(db, INTEGRACIONES_COLLECTION, OUTLOOK_DOC_ID), { ultimoSync: new Date().toISOString() }, { merge: true });
  } catch (err) {
    console.warn('Error actualizando último sync de Outlook:', err);
  }
}

/** Crea el evento en el calendario de Outlook de la cuenta conectada (con reunión de Teams si es virtual o híbrida). */
export async function crearEventoOutlook(
  sesion: Partial<Sesion>,
  formacionNombre?: string,
  studentEmails: string[] = [],
): Promise<SyncEventResult> {
  return publicarEvento(buildGraphEventPayload(sesion, formacionNombre, studentEmails));
}

/**
 * Actualiza el evento. `sesion` debe ser la sesión COMPLETA (no solo los campos cambiados): Graph
 * recibe asunto, fechas y cuerpo de una vez. No se reenvía la reunión de Teams (evita crear otra)
 * ni los invitados cuando no se indican (para no quitarlos).
 */
export async function actualizarEventoOutlook(
  eventId: string,
  sesion: Partial<Sesion>,
  formacionNombre?: string,
  studentEmails: string[] = [],
): Promise<SyncEventResult> {
  const payload = buildGraphEventPayload(sesion, formacionNombre, studentEmails);
  delete payload.isOnlineMeeting;
  delete payload.onlineMeetingProvider;
  const res = await graphFetch(`/me/events/${encodeURIComponent(eventId)}`, {
    method: 'PATCH',
    headers: JSON_HEADERS,
    body: JSON.stringify(payload),
  });
  const resultado = aResultado((await res.json()) as EventoGraph);
  await registrarUltimoSync();
  return resultado;
}

/** Elimina el evento del calendario. Si ya no existe se da por hecho (el resultado es el mismo). */
export async function eliminarEventoOutlook(eventId: string): Promise<void> {
  if (!eventId || esEventoSimulado(eventId)) return;
  try {
    await graphFetch(`/me/events/${encodeURIComponent(eventId)}`, { method: 'DELETE' });
  } catch (err) {
    if (err instanceof EventoOutlookNoEncontradoError) return;
    throw err;
  }
  await registrarUltimoSync();
}

/** Hora local de Bogotá como `YYYY-MM-DDTHH:mm:ss`, el formato que Graph espera junto a su zona. */
function fechaHoraBogota(fecha: Date): string {
  const partes = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'America/Bogota',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).format(fecha);
  return partes.replace(' ', 'T');
}

/** Crea un evento REAL de prueba (en una hora, 30 min, con Teams y sin invitados) para validar la conexión. */
export async function crearEventoPrueba(): Promise<{ message: string; link: string; joinUrl: string | null; eventId: string }> {
  const inicio = new Date(Date.now() + 60 * 60 * 1000);
  const fin = new Date(inicio.getTime() + 30 * 60 * 1000);
  const payload = buildGraphEventPayload(
    {
      nombre: 'Evento de prueba de la integración',
      descripcion: 'Evento creado desde el CRM para verificar la conexión con Outlook y Teams. Puedes eliminarlo.',
      modalidad: 'Virtual',
      responsable: 'Campuslands CRM',
      ubicacion: 'Microsoft Teams',
    },
    'Prueba de integración',
  );
  payload.start = { dateTime: fechaHoraBogota(inicio), timeZone: ZONA_HORARIA_GRAPH };
  payload.end = { dateTime: fechaHoraBogota(fin), timeZone: ZONA_HORARIA_GRAPH };

  const res = await publicarEvento(payload);
  return {
    message: 'Evento de prueba creado en tu calendario de Outlook.',
    link: res.webLink,
    joinUrl: res.teamsMeetingUrl,
    eventId: res.outlookEventId,
  };
}

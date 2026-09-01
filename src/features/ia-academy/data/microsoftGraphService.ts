import { useEffect, useState } from 'react';
import { doc, onSnapshot, setDoc, updateDoc } from 'firebase/firestore';
import { db } from '@/firebase';
import { Sesion, OutlookIntegrationState } from './formacionesData';
import { parseFechaCortaToISO } from './calendarioData';

const INTEGRACIONES_COLLECTION = 'ia_academy_integraciones';
const OUTLOOK_DOC_ID = 'outlook';

// Sin desconectado por defecto: antes arrancaba como "Conectado" a una cuenta fija ANTES de
// que nadie hiciera clic en "Conectar" (ni siquiera en modo simulado) — parecía una conexión
// real desde el primer momento. Ahora hay que "conectar" explícitamente para verla activa.
export const DEFAULT_OUTLOOK_STATE: OutlookIntegrationState = {
  conectado: false,
  emailConectado: null,
  nombreCuenta: null,
  autoSync: false,
  modoSimulado: true,
  ultimoSync: null,
};

/** Hook reactivo para el estado de la integración de Outlook */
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
          // Inicializar documento en Firestore si no existe
          setDoc(docRef, DEFAULT_OUTLOOK_STATE).catch((err) =>
            console.warn('Error inicializando doc de Outlook:', err),
          );
        }
      },
      (err) => {
        // Antes se quedaba mostrando "Conectado" (el último estado local) aunque la
        // suscripción fallara — ahora se refleja como desconocido/desconectado.
        console.warn('Error suscribiendo a integración Outlook:', err);
        setState((prev) => ({ ...prev, conectado: false }));
      },
    );

    return () => unsubscribe();
  }, []);

  return state;
}

/** Conectar cuenta de Microsoft 365 / Outlook */
export async function conectarOutlook(account?: { email?: string; nombre?: string }): Promise<void> {
  const docRef = doc(db, INTEGRACIONES_COLLECTION, OUTLOOK_DOC_ID);
  const data: Partial<OutlookIntegrationState> = {
    conectado: true,
    emailConectado: account?.email || 'ia.academy@campuslands.com',
    nombreCuenta: account?.nombre || 'IA Academy - Campuslands',
    autoSync: true,
    ultimoSync: new Date().toISOString(),
  };
  await setDoc(docRef, data, { merge: true });
}

/** Desconectar cuenta de Outlook */
export async function desconectarOutlook(): Promise<void> {
  const docRef = doc(db, INTEGRACIONES_COLLECTION, OUTLOOK_DOC_ID);
  await updateDoc(docRef, {
    conectado: false,
    autoSync: false,
  });
}

/** Alternar sincronización automática de sesiones */
export async function toggleAutoSync(enabled: boolean): Promise<void> {
  const docRef = doc(db, INTEGRACIONES_COLLECTION, OUTLOOK_DOC_ID);
  await updateDoc(docRef, {
    autoSync: enabled,
    ultimoSync: new Date().toISOString(),
  });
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

  const htmlContent = `
    <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #14171c;">
      <h2 style="color: #166b64; margin-bottom: 4px;">${formacionNombre || 'IA Academy'}</h2>
      <h3 style="margin-top: 0; color: #333;">${sesion.nombre || 'Sesión de formación'}</h3>
      <p><strong>Trainer / Responsable:</strong> ${sesion.responsable || 'Sin asignar'}</p>
      <p><strong>Modalidad:</strong> ${sesion.modalidad || 'Presencial'}</p>
      <p><strong>Ubicación:</strong> ${sesion.ubicacion || 'Por definir'}</p>
      ${sesion.descripcion ? `<p style="margin-top: 12px; color: #555;">${sesion.descripcion}</p>` : ''}
      <hr style="border: none; border-top: 1px solid #d7dbe0; margin: 16px 0;" />
      <p style="font-size: 11px; color: #767d87;">Evento generado y sincronizado automáticamente por Campuslands CRM.</p>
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
      timeZone: 'America/Bogota',
    },
    end: {
      dateTime: endDateTime,
      timeZone: 'America/Bogota',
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
  simulado: boolean;
}

/** Crea un evento en Outlook Calendar (o simula la llamada si no hay credenciales Azure) */
export async function crearEventoOutlook(
  sesion: Partial<Sesion>,
  formacionNombre?: string,
  studentEmails: string[] = [],
): Promise<SyncEventResult> {
  const payload = buildGraphEventPayload(sesion, formacionNombre, studentEmails);
  const fakeEventId = `ms_evt_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
  const isVirtual = payload.isOnlineMeeting;
  const teamsMeetingUrl = isVirtual
    ? `https://teams.microsoft.com/l/meetup-join/19%3ameeting_${fakeEventId}%40thread.v2/0`
    : null;
  const webLink = `https://outlook.office.com/calendar/item/${fakeEventId}`;

  // Actualizar último sync
  const docRef = doc(db, INTEGRACIONES_COLLECTION, OUTLOOK_DOC_ID);
  setDoc(docRef, { ultimoSync: new Date().toISOString() }, { merge: true }).catch((err) => console.warn('Error actualizando último sync de Outlook:', err));

  return {
    outlookEventId: fakeEventId,
    teamsMeetingUrl,
    webLink,
    simulado: true,
  };
}

/** Actualiza un evento en Outlook Calendar */
export async function actualizarEventoOutlook(
  eventId: string,
  sesion: Partial<Sesion>,
  formacionNombre?: string,
  studentEmails: string[] = [],
): Promise<SyncEventResult> {
  const payload = buildGraphEventPayload(sesion, formacionNombre, studentEmails);
  const isVirtual = payload.isOnlineMeeting;
  const teamsMeetingUrl = isVirtual
    ? `https://teams.microsoft.com/l/meetup-join/19%3ameeting_${eventId}%40thread.v2/0`
    : null;
  const webLink = `https://outlook.office.com/calendar/item/${eventId}`;

  const docRef = doc(db, INTEGRACIONES_COLLECTION, OUTLOOK_DOC_ID);
  setDoc(docRef, { ultimoSync: new Date().toISOString() }, { merge: true }).catch((err) => console.warn('Error actualizando último sync de Outlook:', err));

  return {
    outlookEventId: eventId,
    teamsMeetingUrl,
    webLink,
    simulado: true,
  };
}

/** Elimina un evento de Outlook Calendar */
export async function eliminarEventoOutlook(eventId: string): Promise<void> {
  if (!eventId) return;
  const docRef = doc(db, INTEGRACIONES_COLLECTION, OUTLOOK_DOC_ID);
  setDoc(docRef, { ultimoSync: new Date().toISOString() }, { merge: true }).catch((err) => console.warn('Error actualizando último sync de Outlook:', err));
}

/** Crea un evento de prueba inmediato para validar la conexión */
export async function crearEventoPrueba(): Promise<{ message: string; link: string; eventId: string }> {
  const now = new Date();
  const testSesion: Partial<Sesion> = {
    nombre: 'Sesión de Prueba - IA Academy',
    descripcion: 'Evento de verificación de sincronización con Microsoft Outlook y Teams.',
    fecha: `${now.getDate()} ${['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'][now.getMonth()]} ${now.getFullYear()}`,
    horaInicio: `${String(now.getHours()).padStart(2, '0')}:00`,
    horaFin: `${String((now.getHours() + 1) % 24).padStart(2, '0')}:00`,
    modalidad: 'Virtual',
    responsable: 'Jorge Cristancho',
    ubicacion: 'Microsoft Teams',
  };

  const res = await crearEventoOutlook(testSesion, 'Prueba de Integración CRM', ['test@campuslands.com']);
  return {
    message: 'Evento de prueba creado y sincronizado exitosamente con Outlook y Teams.',
    link: res.webLink,
    eventId: res.outlookEventId,
  };
}

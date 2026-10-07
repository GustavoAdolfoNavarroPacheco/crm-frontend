// Store respaldado por Firestore (colección 'ia_academy_sesiones') — mismo patrón que
// formacionesStore.ts.
import { collection, doc, getDoc, query, where, getDocs, deleteDoc } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL, deleteObject } from 'firebase/storage';
import { db, storage } from '@/firebase';
import { toast } from '@/lib/toast';
import { addItem, updateItem, deleteItem } from '@/services/firebaseService';
import { Sesion } from './formacionesData';
import { toMinutes, parseFechaCortaToISO } from './calendarioData';
import {
  crearEventoOutlook,
  actualizarEventoOutlook,
  eliminarEventoOutlook,
  outlookListoParaAutoSync,
  esEventoSimulado,
  teamsUrlReal,
  EventoOutlookNoEncontradoError,
  MicrosoftAuthExpiredError,
  MicrosoftNoConectadoError,
  SyncEventResult,
} from './microsoftGraphService';
import { eliminarAsistenciaPorSesiones } from './asistenciaStore';
import { useColeccionFirestore } from '@/hooks/useColeccionFirestore';

const COLLECTION = 'ia_academy_sesiones';

/** Campos de la sesión que viajan al evento de Outlook: si cambia alguno, el evento queda desactualizado. */
const CAMPOS_DEL_EVENTO: (keyof Sesion)[] = [
  'nombre', 'descripcion', 'fecha', 'horaInicio', 'horaFin', 'modalidad', 'ubicacion', 'responsable',
];

/** La sesión ya está guardada: un fallo de Outlook no la revierte, pero la persona debe enterarse. */
function avisarFalloOutlook(err: unknown, accion: string) {
  console.warn(`Error de Outlook al ${accion}:`, err);
  if (err instanceof MicrosoftAuthExpiredError || err instanceof MicrosoftNoConectadoError) {
    toast.warning('La conexión con Microsoft expiró', {
      description: 'Reconéctala en Integraciones y sincroniza la sesión de nuevo.',
    });
    return;
  }
  toast.warning(`No se pudo ${accion} en Outlook`, {
    description: err instanceof Error ? err.message : 'Inténtalo de nuevo desde el detalle de la sesión.',
  });
}

async function nombreDeFormacion(formacionId?: string): Promise<string | undefined> {
  if (!formacionId) return undefined;
  try {
    const snap = await getDoc(doc(db, 'ia_academy_formaciones', formacionId));
    return snap.exists() ? (snap.data().nombre as string | undefined) : undefined;
  } catch (err) {
    console.warn('No se pudo leer el nombre de la formación para el evento de Outlook:', err);
    return undefined;
  }
}

/** Refleja en Outlook los cambios de una sesión que ya tiene evento. Devuelve los campos de
 * sincronización a guardar junto con la sesión (no escribe nada por su cuenta). */
async function sincronizarCambiosConOutlook(id: string, updates: Partial<Sesion>): Promise<Partial<Sesion>> {
  if (!CAMPOS_DEL_EVENTO.some((campo) => campo in updates)) return {};
  const snap = await getDoc(doc(db, COLLECTION, id));
  if (!snap.exists()) return {};
  const actual = snap.data() as Sesion;
  if (!actual.outlookEventId || esEventoSimulado(actual.outlookEventId)) return {};

  try {
    // Sin conexión viva o sin sincronización automática: el evento queda desactualizado y se avisa en la sesión.
    if (!(await outlookListoParaAutoSync())) return { outlookSincronizado: false };
    // Graph recibe asunto, fechas y cuerpo completos: se mezcla lo guardado con lo que cambia.
    await actualizarEventoOutlook(actual.outlookEventId, { ...actual, ...updates }, await nombreDeFormacion(actual.formacionId));
    return { outlookSincronizado: true, ultimoSyncOutlook: new Date().toISOString() };
  } catch (err) {
    avisarFalloOutlook(err, 'actualizar el evento');
    return { outlookSincronizado: false };
  }
}

/** Igual que `useSesiones`, pero también devuelve `cargando` (hasta la primera respuesta) para mostrar un esqueleto. */
export function useSesionesConEstado() {
  return useColeccionFirestore<Sesion>(COLLECTION, 'createdAt');
}

export function useSesiones(): Sesion[] {
  return useSesionesConEstado().datos;
}

/** Sube un archivo de documento de planeación a Firebase Storage */
export async function uploadDocumentoPlaneacion(
  file: File,
  sesionId?: string,
): Promise<{ url: string; nombre: string }> {
  const cleanName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const path = `ia-academy/sesiones/${sesionId || 'general'}/planeacion_${Date.now()}_${cleanName}`;
  const storageRef = ref(storage, path);
  const snapshot = await uploadBytes(storageRef, file);
  const url = await getDownloadURL(snapshot.ref);
  return { url, nombre: file.name };
}

/** Elimina un archivo de planeación de Firebase Storage de forma segura */
export async function deleteDocumentoPlaneacion(url?: string | null): Promise<void> {
  if (!url || !url.startsWith('http')) return;
  try {
    const storageRef = ref(storage, url);
    await deleteObject(storageRef);
  } catch (err) {
    console.warn('No se pudo eliminar el documento de planeación de Storage:', err);
  }
}

/** Recalcula y sincroniza automáticamente las métricas de la Formación padre
 * (horasRealizadas, sesionesRealizadas, fechaInicio, fechaFin). */
export async function sincronizarMetricasFormacion(formacionId: string): Promise<void> {
  if (!formacionId) return;
  try {
    const sesionesRef = collection(db, COLLECTION);
    const q = query(sesionesRef, where('formacionId', '==', formacionId));
    const snap = await getDocs(q);
    const sesiones = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Sesion, 'id'>) }));

    let horasRealizadas = 0;
    let sesionesRealizadas = 0;

    sesiones.forEach((s) => {
      if (s.estado === 'Realizada') {
        sesionesRealizadas += 1;
        if (s.horaInicio && s.horaFin) {
          const mins = Math.max(0, toMinutes(s.horaFin) - toMinutes(s.horaInicio));
          horasRealizadas += mins / 60;
        }
      }
    });

    const sesionesConFecha = sesiones
      .filter((s) => Boolean(s.fecha))
      .sort((a, b) => parseFechaCortaToISO(a.fecha).localeCompare(parseFechaCortaToISO(b.fecha)));

    const fechaInicio = sesionesConFecha[0]?.fecha ?? null;
    const fechaFin = sesionesConFecha[sesionesConFecha.length - 1]?.fecha ?? null;

    await updateItem('ia_academy_formaciones', formacionId, {
      horasRealizadas: Math.round(horasRealizadas * 10) / 10,
      sesionesRealizadas,
      fechaInicio,
      fechaFin,
    });
  } catch (err) {
    console.warn('Error al sincronizar métricas de formación:', err);
  }
}

export async function addSesion(
  sesion: Omit<Sesion, 'id'>,
  file?: File | null,
): Promise<string> {
  let docUrl = sesion.documentoPlaneacionUrl ?? null;
  let docNombre = sesion.documentoPlaneacionNombre ?? sesion.documentoPlaneacion ?? null;

  if (file) {
    const res = await uploadDocumentoPlaneacion(file);
    docUrl = res.url;
    docNombre = res.nombre;
  }

  // Outlook y Teams: solo se crea el evento si la integración está conectada, con sincronización
  // automática activa y un token vivo en esta pestaña; si no, la sesión queda «sin sincronizar»
  // (se puede sincronizar a mano desde su detalle). Los ids/enlaces del antiguo modo de
  // demostración se descartan.
  let outlookEventId = esEventoSimulado(sesion.outlookEventId) ? null : (sesion.outlookEventId ?? null);
  let teamsMeetingUrl = teamsUrlReal(sesion.teamsMeetingUrl);
  let outlookSincronizado = Boolean(outlookEventId) && (sesion.outlookSincronizado ?? false);
  let ultimoSyncOutlook: string | null = outlookEventId ? (sesion.ultimoSyncOutlook ?? null) : null;

  try {
    if (!outlookEventId && (await outlookListoParaAutoSync())) {
      const outlookRes = await crearEventoOutlook(sesion, await nombreDeFormacion(sesion.formacionId));
      outlookEventId = outlookRes.outlookEventId;
      teamsMeetingUrl = outlookRes.teamsMeetingUrl;
      outlookSincronizado = true;
      ultimoSyncOutlook = new Date().toISOString();
    }
  } catch (err) {
    avisarFalloOutlook(err, 'crear el evento');
  }

  const refDoc = await addItem(COLLECTION, {
    ...sesion,
    documentoPlaneacion: docNombre ?? undefined,
    documentoPlaneacionUrl: docUrl,
    documentoPlaneacionNombre: docNombre,
    outlookEventId,
    teamsMeetingUrl,
    outlookSincronizado,
    ultimoSyncOutlook,
  });

  if (sesion.formacionId) {
    await sincronizarMetricasFormacion(sesion.formacionId);
  }

  return refDoc.id;
}

export interface UpdateSesionOptions {
  newFile?: File | null;
  removeOldFile?: boolean;
  oldDocUrl?: string | null;
}

export async function updateSesion(
  id: string,
  updates: Partial<Sesion>,
  options?: UpdateSesionOptions,
) {
  const finalUpdates = { ...updates };

  if (options?.removeOldFile || options?.newFile) {
    if (options?.oldDocUrl) {
      await deleteDocumentoPlaneacion(options.oldDocUrl);
    }
    finalUpdates.documentoPlaneacion = undefined;
    finalUpdates.documentoPlaneacionUrl = null;
    finalUpdates.documentoPlaneacionNombre = null;
  }

  if (options?.newFile) {
    const res = await uploadDocumentoPlaneacion(options.newFile, id);
    finalUpdates.documentoPlaneacion = res.nombre;
    finalUpdates.documentoPlaneacionUrl = res.url;
    finalUpdates.documentoPlaneacionNombre = res.nombre;
  }

  // Si la sesión ya tiene evento en Outlook y cambió algo que viaja en él, se actualiza el evento.
  Object.assign(finalUpdates, await sincronizarCambiosConOutlook(id, finalUpdates));

  await updateItem(COLLECTION, id, finalUpdates);

  if (updates.formacionId) {
    await sincronizarMetricasFormacion(updates.formacionId);
  }
}

export async function deleteSesion(id: string, formacionId?: string, outlookEventId?: string | null) {
  // 1. Eliminar evento de Outlook (los ids del antiguo modo de demostración no existen en Outlook)
  if (outlookEventId && !esEventoSimulado(outlookEventId)) {
    try {
      await eliminarEventoOutlook(outlookEventId);
    } catch (err) {
      if (err instanceof MicrosoftNoConectadoError) {
        toast.warning('La sesión se eliminó, pero su evento sigue en Outlook', {
          description: 'Conecta tu cuenta de Microsoft en Integraciones o bórralo a mano en tu calendario.',
        });
      } else {
        avisarFalloOutlook(err, 'eliminar el evento');
      }
    }
  }

  // 2. Eliminar bloque de calendario asociado
  try {
    const bloquesRef = collection(db, 'ia_academy_calendario_bloques');
    const q = query(bloquesRef, where('sesionId', '==', id));
    const snap = await getDocs(q);
    await Promise.all(snap.docs.map((b) => deleteDoc(b.ref)));
  } catch (err) {
    console.warn('Error al eliminar bloque de calendario de la sesión:', err);
  }

  // 3. Eliminar registros de asistencia asociados (si no, quedan huérfanos en Firestore)
  try {
    await eliminarAsistenciaPorSesiones([id]);
  } catch (err) {
    console.warn('Error al eliminar registros de asistencia de la sesión:', err);
  }

  // 4. Eliminar sesión
  await deleteItem(COLLECTION, id);

  // 5. Sincronizar métricas de formación padre
  if (formacionId) {
    await sincronizarMetricasFormacion(formacionId);
  }
}

/** Sincronizar manualmente una sesión con Outlook y generar Teams */
export async function sincronizarSesionConOutlook(
  sesion: Sesion,
  formacionNombre?: string,
  studentEmails: string[] = [],
): Promise<SyncEventResult> {
  // Si la sesión ya tiene un evento real se actualiza; si no existe (o es del antiguo modo de
  // demostración, o se borró del calendario) se crea uno nuevo. Los estudiantes reciben la
  // invitación desde la cuenta de Microsoft conectada.
  const eventoActual = esEventoSimulado(sesion.outlookEventId) ? null : (sesion.outlookEventId ?? null);
  let res: SyncEventResult;
  if (eventoActual) {
    try {
      res = await actualizarEventoOutlook(eventoActual, sesion, formacionNombre, studentEmails);
    } catch (err) {
      if (!(err instanceof EventoOutlookNoEncontradoError)) throw err;
      res = await crearEventoOutlook(sesion, formacionNombre, studentEmails);
    }
  } else {
    res = await crearEventoOutlook(sesion, formacionNombre, studentEmails);
  }
  await updateItem(COLLECTION, sesion.id, {
    outlookEventId: res.outlookEventId,
    teamsMeetingUrl: res.teamsMeetingUrl ?? teamsUrlReal(sesion.teamsMeetingUrl),
    outlookSincronizado: true,
    ultimoSyncOutlook: new Date().toISOString(),
  });
  return res;
}

/** Actualización en lote de múltiples sesiones y sus correspondientes bloques de calendario */
export async function bulkUpdateSesiones(
  sesionIds: string[],
  updates: Partial<Sesion>,
  formacionId?: string,
): Promise<void> {
  if (sesionIds.length === 0) return;

  // Actualizar documentos en Firestore. Los cambios en lote no se envían a Outlook: si tocan
  // algo que viaja en el evento, las sesiones quedan «sin sincronizar» hasta sincronizarlas a mano.
  const cambiaElEvento = CAMPOS_DEL_EVENTO.some((campo) => campo in updates);
  const cambios = cambiaElEvento ? { ...updates, outlookSincronizado: false } : updates;
  await Promise.all(sesionIds.map((id) => updateItem(COLLECTION, id, cambios)));

  // Sincronizar bloques de calendario si se cambió el responsable/trainer
  if (updates.responsable !== undefined) {
    try {
      const bloquesRef = collection(db, 'ia_academy_calendario_bloques');
      for (const sId of sesionIds) {
        const q = query(bloquesRef, where('sesionId', '==', sId));
        const snap = await getDocs(q);
        await Promise.all(
          snap.docs.map((b) =>
            updateItem('ia_academy_calendario_bloques', b.id, {
              trainer: updates.responsable === 'Sin asignar' ? null : updates.responsable,
            }),
          ),
        );
      }
    } catch (err) {
      console.warn('Error al actualizar bloques de calendario en lote:', err);
    }
  }

  if (formacionId) {
    await sincronizarMetricasFormacion(formacionId);
  }
}

/** Eliminación en lote de múltiples sesiones y sus correspondientes bloques de calendario */
export async function bulkDeleteSesiones(
  sesionIds: string[],
  formacionId?: string,
): Promise<void> {
  if (sesionIds.length === 0) return;

  // 1. Eliminar bloques de calendario
  try {
    const bloquesRef = collection(db, 'ia_academy_calendario_bloques');
    for (const sId of sesionIds) {
      const q = query(bloquesRef, where('sesionId', '==', sId));
      const snap = await getDocs(q);
      await Promise.all(snap.docs.map((b) => deleteDoc(b.ref)));
    }
  } catch (err) {
    console.warn('Error al eliminar bloques en lote:', err);
  }

  // 2. Eliminar registros de asistencia asociados
  try {
    await eliminarAsistenciaPorSesiones(sesionIds);
  } catch (err) {
    console.warn('Error al eliminar registros de asistencia en lote:', err);
  }

  // 3. Eliminar sesiones
  await Promise.all(sesionIds.map((id) => deleteItem(COLLECTION, id)));

  // 4. Sincronizar formación
  if (formacionId) {
    await sincronizarMetricasFormacion(formacionId);
  }
}



// Store respaldado por Firestore (colección 'ia_academy_sesiones') — mismo patrón que
// formacionesStore.ts.
import { useEffect, useState } from 'react';
import { collection, query, where, getDocs, deleteDoc } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL, deleteObject } from 'firebase/storage';
import { db, storage } from '@/firebase';
import { subscribeToCollection, addItem, updateItem, deleteItem } from '@/services/firebaseService';
import { Sesion } from './formacionesData';
import { toMinutes, parseFechaCortaToISO } from './calendarioData';
import {
  crearEventoOutlook,
  actualizarEventoOutlook,
  eliminarEventoOutlook,
  SyncEventResult,
} from './microsoftGraphService';
import { eliminarAsistenciaPorSesiones } from './asistenciaStore';

const COLLECTION = 'ia_academy_sesiones';

export function useSesiones(): Sesion[] {
  const [sesiones, setSesiones] = useState<Sesion[]>([]);

  useEffect(() => {
    return subscribeToCollection<Sesion>(COLLECTION, setSesiones, 'createdAt');
  }, []);

  return sesiones;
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

  // Sincronizar con Outlook y Teams si la sesión no tiene evento aún
  let outlookEventId = sesion.outlookEventId ?? null;
  let teamsMeetingUrl = sesion.teamsMeetingUrl ?? null;
  let outlookSincronizado = sesion.outlookSincronizado ?? false;

  try {
    const outlookRes = await crearEventoOutlook(sesion);
    if (outlookRes?.outlookEventId) {
      outlookEventId = outlookRes.outlookEventId;
      teamsMeetingUrl = outlookRes.teamsMeetingUrl;
      outlookSincronizado = true;
    }
  } catch (err) {
    console.warn('Error al sincronizar sesión con Outlook en creación:', err);
  }

  const refDoc = await addItem(COLLECTION, {
    ...sesion,
    documentoPlaneacion: docNombre ?? undefined,
    documentoPlaneacionUrl: docUrl,
    documentoPlaneacionNombre: docNombre,
    outlookEventId,
    teamsMeetingUrl,
    outlookSincronizado,
    ultimoSyncOutlook: new Date().toISOString(),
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

  // Sincronizar actualización de evento en Outlook si existe
  if (finalUpdates.outlookEventId) {
    actualizarEventoOutlook(finalUpdates.outlookEventId, finalUpdates).catch((err) =>
      console.warn('Error sincronizando evento de Outlook al actualizar sesión:', err),
    );
    finalUpdates.ultimoSyncOutlook = new Date().toISOString();
  }

  await updateItem(COLLECTION, id, finalUpdates);

  if (updates.formacionId) {
    await sincronizarMetricasFormacion(updates.formacionId);
  }
}

export async function deleteSesion(id: string, formacionId?: string, outlookEventId?: string | null) {
  // 1. Eliminar evento de Outlook
  if (outlookEventId) {
    eliminarEventoOutlook(outlookEventId).catch((err) =>
      console.warn('Error eliminando evento de Outlook al borrar sesión:', err),
    );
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
  const res = await crearEventoOutlook(sesion, formacionNombre, studentEmails);
  await updateItem(COLLECTION, sesion.id, {
    outlookEventId: res.outlookEventId,
    teamsMeetingUrl: res.teamsMeetingUrl,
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

  // Actualizar documentos en Firestore
  await Promise.all(sesionIds.map((id) => updateItem(COLLECTION, id, updates)));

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



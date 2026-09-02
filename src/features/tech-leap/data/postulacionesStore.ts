import { useEffect, useState } from 'react';
import { collection, query, where, getDocs, writeBatch } from 'firebase/firestore';
import { db } from '@/firebase';
import { subscribeToCollection, addItem, updateItem, deleteItem } from '@/services/firebaseService';
import { crearNotificacion } from '@/services/notificationService';
import { Postulacion, EstadoPostulacion } from './postulacionesData';

const COLLECTION = 'tech_leap_postulaciones';

export function usePostulacionesTechLeap(): Postulacion[] {
  const [postulaciones, setPostulaciones] = useState<Postulacion[]>([]);

  useEffect(() => {
    return subscribeToCollection<Postulacion>(COLLECTION, setPostulaciones, 'createdAt');
  }, []);

  return postulaciones;
}

export async function crearPostulacionTechLeap(
  data: Omit<Postulacion, 'id' | 'estado' | 'fechaPostulacion' | 'historialEstados' | 'createdAt'>,
  responsable: string,
): Promise<string> {
  const now = new Date().toISOString();
  const nueva: Omit<Postulacion, 'id'> = {
    ...data,
    estado: 'Identificado',
    fechaPostulacion: now,
    historialEstados: [{ id: `evt_${Date.now()}`, estado: 'Identificado', fecha: now, responsable, motivo: 'Postulación creada' }],
    createdAt: now,
  };
  const ref = await addItem(COLLECTION, nueva);
  return ref.id;
}

export async function cambiarEstadoPostulacionTechLeap(
  postulacion: Postulacion,
  nuevoEstado: EstadoPostulacion,
  responsable: string,
  motivo?: string,
): Promise<void> {
  const now = new Date().toISOString();
  const evento = { id: `evt_${Date.now()}`, estado: nuevoEstado, fecha: now, responsable, motivo: motivo?.trim() || undefined };
  await updateItem(COLLECTION, postulacion.id, {
    estado: nuevoEstado,
    historialEstados: [evento, ...(postulacion.historialEstados || [])],
    updatedAt: now,
  });

  // Cambio de estado relevante (§10 de la especificación) — solo para los 3 desenlaces que
  // el área marcó como dignos de notificar, no para cada paso intermedio del proceso.
  if (nuevoEstado === 'Seleccionado' || nuevoEstado === 'No seleccionado' || nuevoEstado === 'Vinculado') {
    const mensaje =
      nuevoEstado === 'Seleccionado'
        ? `${postulacion.candidatoNombre} fue seleccionado para "${postulacion.vacanteTitulo}" (${postulacion.empresaNombre})`
        : nuevoEstado === 'No seleccionado'
          ? `${postulacion.candidatoNombre} no fue seleccionado para "${postulacion.vacanteTitulo}" (${postulacion.empresaNombre})`
          : `${postulacion.candidatoNombre} quedó vinculado a "${postulacion.vacanteTitulo}" (${postulacion.empresaNombre})`;
    // visibilidad 'todos': ni Postulación ni Vacante tienen hoy un responsable/dueño asignado
    // distinto de quien registra el cambio — mismo criterio que ya usan reunion_cercana/
    // factura_cercana para el resto de la app.
    await crearNotificacion({
      tipo: 'tech_leap_postulacion_estado',
      mensaje,
      visibilidad: 'todos',
      creadoPor: responsable,
      accion: { label: 'Ver', tipo: 'ver', ruta: '/tech-leap/vacantes' },
    }).catch((err) => console.error('Error creando notificación de cambio de estado de postulación:', err));
  }
}

export async function eliminarPostulacionTechLeap(id: string): Promise<void> {
  await deleteItem(COLLECTION, id);
}

/** Elimina todas las postulaciones de un candidato (llamar al borrar el candidato del banco
 * de talento — si no, quedan huérfanas referenciando un candidatoId inexistente). */
export async function eliminarPostulacionesPorCandidato(candidatoId: string): Promise<void> {
  if (!candidatoId) return;

  const postulacionesRef = collection(db, COLLECTION);
  const q = query(postulacionesRef, where('candidatoId', '==', candidatoId));
  const snap = await getDocs(q);
  if (snap.empty) return;

  const batch = writeBatch(db);
  snap.docs.forEach((d) => batch.delete(d.ref));
  await batch.commit();
}

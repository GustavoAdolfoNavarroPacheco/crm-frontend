import { useEffect, useState } from 'react';
import { collection, query, where, getDocs, writeBatch } from 'firebase/firestore';
import { db } from '@/firebase';
import { subscribeToCollection, addItem, updateItem, deleteItem } from '@/services/firebaseService';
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

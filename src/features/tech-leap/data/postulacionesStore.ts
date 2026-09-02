import { useEffect, useState } from 'react';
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
): Promise<string> {
  const now = new Date().toISOString();
  const nueva: Omit<Postulacion, 'id'> = {
    ...data,
    estado: 'Identificado',
    fechaPostulacion: now,
    historialEstados: [{ id: `evt_${Date.now()}`, estado: 'Identificado', fecha: now, motivo: 'Postulación creada' }],
    createdAt: now,
  };
  const ref = await addItem(COLLECTION, nueva);
  return ref.id;
}

export async function cambiarEstadoPostulacionTechLeap(
  postulacion: Postulacion,
  nuevoEstado: EstadoPostulacion,
  motivo?: string,
): Promise<void> {
  const now = new Date().toISOString();
  const evento = { id: `evt_${Date.now()}`, estado: nuevoEstado, fecha: now, motivo: motivo?.trim() || undefined };
  await updateItem(COLLECTION, postulacion.id, {
    estado: nuevoEstado,
    historialEstados: [evento, ...(postulacion.historialEstados || [])],
    updatedAt: now,
  });
}

export async function eliminarPostulacionTechLeap(id: string): Promise<void> {
  await deleteItem(COLLECTION, id);
}

// Store respaldado por Firestore (colección 'tech_leap_vinculaciones') — mismo patrón que el
// resto de Tech Leap (oportunidadesStore.ts, postulacionesStore.ts).
import { useEffect, useState } from 'react';
import { subscribeToCollection, addItem, updateItem, deleteItem } from '@/services/firebaseService';
import { Vinculacion, EstadoVinculacion } from './vinculacionesData';

const COLLECTION = 'tech_leap_vinculaciones';

export function useVinculacionesTechLeap(): Vinculacion[] {
  const [vinculaciones, setVinculaciones] = useState<Vinculacion[]>([]);

  useEffect(() => {
    return subscribeToCollection<Vinculacion>(COLLECTION, setVinculaciones, 'createdAt');
  }, []);

  return vinculaciones;
}

/** Crea el Proceso de Vinculación a partir de una Postulación en estado "Seleccionado" —
 * ver especificación §5.5/§5.6. El llamador es responsable de validar que esa Postulación
 * no tenga ya una Vinculación asociada (se filtra en el cliente sobre el listener ya
 * suscrito, mismo patrón que el resto del módulo). */
export async function crearVinculacionTechLeap(
  data: Omit<Vinculacion, 'id' | 'estado' | 'clienteId' | 'historialEstados' | 'createdAt'>,
  responsable: string,
): Promise<string> {
  const now = new Date().toISOString();
  const nueva: Omit<Vinculacion, 'id'> = {
    ...data,
    estado: 'Pendiente de documentos',
    historialEstados: [
      { id: `evt_${Date.now()}`, estado: 'Pendiente de documentos', fecha: now, responsable, motivo: 'Proceso de vinculación iniciado desde la postulación seleccionada.' },
    ],
    createdAt: now,
  };
  const ref = await addItem(COLLECTION, nueva);
  return ref.id;
}

export async function actualizarVinculacionTechLeap(id: string, updates: Partial<Vinculacion>): Promise<void> {
  await updateItem(COLLECTION, id, { ...updates, updatedAt: new Date().toISOString() });
}

/** Cambia el estado y, opcionalmente, actualiza otros campos en la MISMA escritura
 * (`extraUpdates`) — para que guardar un formulario que además cambió de estado sea una sola
 * llamada a Firestore en vez de dos round-trips separados. */
export async function cambiarEstadoVinculacionTechLeap(
  vinculacion: Vinculacion,
  nuevoEstado: EstadoVinculacion,
  responsable: string,
  motivo?: string,
  extraUpdates?: Partial<Vinculacion>,
): Promise<void> {
  const now = new Date().toISOString();
  const evento = { id: `evt_${Date.now()}`, estado: nuevoEstado, fecha: now, responsable, motivo: motivo?.trim() || undefined };
  await updateItem(COLLECTION, vinculacion.id, {
    ...extraUpdates,
    estado: nuevoEstado,
    historialEstados: [evento, ...(vinculacion.historialEstados || [])],
    updatedAt: now,
  });
}

export async function eliminarVinculacionTechLeap(id: string): Promise<void> {
  await deleteItem(COLLECTION, id);
}

import { useEffect, useState } from 'react';
import { subscribeToCollection, addItem, updateItem, deleteItem } from '@/services/firebaseService';
import { AgendamientoHubux, EstadoAgendamientoHubux } from './agendamientosHubuxData';

const COLLECTION = 'hubux_agendamientos';

export function useAgendamientosHubux(enabled = true): AgendamientoHubux[] {
  const [agendamientos, setAgendamientos] = useState<AgendamientoHubux[]>([]);

  useEffect(() => {
    if (!enabled) return;
    return subscribeToCollection<AgendamientoHubux>(COLLECTION, setAgendamientos, 'createdAt');
  }, [enabled]);

  return agendamientos;
}

export async function crearAgendamientoHubux(
  data: Omit<AgendamientoHubux, 'id' | 'origen' | 'createdAt'>,
): Promise<string> {
  const nuevo: Omit<AgendamientoHubux, 'id'> = { ...data, origen: 'manual', createdAt: new Date().toISOString() };
  const ref = await addItem(COLLECTION, nuevo);
  return ref.id;
}

export async function actualizarAgendamientoHubux(id: string, updates: Partial<AgendamientoHubux>): Promise<void> {
  await updateItem(COLLECTION, id, { ...updates, updatedAt: new Date().toISOString() });
}

export async function cambiarEstadoAgendamientoHubux(id: string, estado: EstadoAgendamientoHubux): Promise<void> {
  await updateItem(COLLECTION, id, { estado, updatedAt: new Date().toISOString() });
}

export async function eliminarAgendamientoHubux(id: string): Promise<void> {
  await deleteItem(COLLECTION, id);
}

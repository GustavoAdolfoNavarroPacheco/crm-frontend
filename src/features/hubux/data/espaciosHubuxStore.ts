import { useEffect, useState } from 'react';
import { subscribeToCollection, addItem, updateItem, deleteItem } from '@/services/firebaseService';
import { EspacioHubux } from './espaciosHubuxData';

const COLLECTION = 'hubux_espacios';

export function useEspaciosHubux(enabled = true): EspacioHubux[] {
  const [espacios, setEspacios] = useState<EspacioHubux[]>([]);

  useEffect(() => {
    if (!enabled) return;
    return subscribeToCollection<EspacioHubux>(COLLECTION, setEspacios, 'createdAt');
  }, [enabled]);

  return espacios;
}

export async function crearEspacioHubux(data: Omit<EspacioHubux, 'id' | 'createdAt'>): Promise<string> {
  const nuevo: Omit<EspacioHubux, 'id'> = { ...data, createdAt: new Date().toISOString() };
  const ref = await addItem(COLLECTION, nuevo);
  return ref.id;
}

export async function actualizarEspacioHubux(id: string, updates: Partial<EspacioHubux>): Promise<void> {
  await updateItem(COLLECTION, id, updates);
}

export async function eliminarEspacioHubux(id: string): Promise<void> {
  await deleteItem(COLLECTION, id);
}

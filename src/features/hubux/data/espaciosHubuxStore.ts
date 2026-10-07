import { addItem, updateItem, deleteItem } from '@/services/firebaseService';
import { EspacioHubux } from './espaciosHubuxData';
import { useColeccionFirestore } from '@/hooks/useColeccionFirestore';

const COLLECTION = 'hubux_espacios';

/** Igual que `useEspaciosHubux`, pero también devuelve `cargando` (hasta la primera respuesta) para mostrar un esqueleto. */
export function useEspaciosHubuxConEstado(enabled = true) {
  return useColeccionFirestore<EspacioHubux>(COLLECTION, 'createdAt', enabled);
}

export function useEspaciosHubux(enabled = true): EspacioHubux[] {
  return useEspaciosHubuxConEstado(enabled).datos;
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

// Store respaldado por Firestore (colección 'ia_academy_calendario_bloques') — mismo
// patrón que formacionesStore.ts.
import { addItem, updateItem, deleteItem } from '@/services/firebaseService';
import { BloqueCalendario } from './calendarioData';
import { useColeccionFirestore } from '@/hooks/useColeccionFirestore';

const COLLECTION = 'ia_academy_calendario_bloques';

/** Igual que `useBloquesCalendario`, pero también devuelve `cargando` (hasta la primera respuesta) para mostrar un esqueleto. */
export function useBloquesCalendarioConEstado() {
  return useColeccionFirestore<BloqueCalendario>(COLLECTION, 'createdAt');
}

export function useBloquesCalendario(): BloqueCalendario[] {
  return useBloquesCalendarioConEstado().datos;
}

export async function addBloques(nuevos: Omit<BloqueCalendario, 'id'>[]) {
  await Promise.all(nuevos.map((b) => addItem(COLLECTION, b)));
}

export async function updateBloque(id: string, updates: Partial<BloqueCalendario>) {
  await updateItem(COLLECTION, id, updates);
}

export async function deleteBloque(id: string) {
  await deleteItem(COLLECTION, id);
}

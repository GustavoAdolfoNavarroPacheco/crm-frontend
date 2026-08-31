// Store respaldado por Firestore (colección 'ia_academy_calendario_bloques') — mismo
// patrón que formacionesStore.ts.
import { useEffect, useState } from 'react';
import { subscribeToCollection, addItem, updateItem, deleteItem } from '@/services/firebaseService';
import { BloqueCalendario } from './calendarioData';

const COLLECTION = 'ia_academy_calendario_bloques';

export function useBloquesCalendario(): BloqueCalendario[] {
  const [bloques, setBloques] = useState<BloqueCalendario[]>([]);

  useEffect(() => {
    return subscribeToCollection<BloqueCalendario>(COLLECTION, setBloques, 'createdAt');
  }, []);

  return bloques;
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

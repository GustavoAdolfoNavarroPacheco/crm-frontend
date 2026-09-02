import { useEffect, useState } from 'react';
import { subscribeToCollection, addItem, updateItem, deleteItem } from '@/services/firebaseService';
import { Vacante, EstadoVacante } from './vacantesData';

const COLLECTION = 'tech_leap_vacantes';

export function useVacantesTechLeap(): Vacante[] {
  const [vacantes, setVacantes] = useState<Vacante[]>([]);

  useEffect(() => {
    return subscribeToCollection<Vacante>(COLLECTION, setVacantes, 'createdAt');
  }, []);

  return vacantes;
}

export async function crearVacanteTechLeap(data: Omit<Vacante, 'id' | 'createdAt'>): Promise<string> {
  const nueva: Omit<Vacante, 'id'> = { ...data, createdAt: new Date().toISOString() };
  // addItem() devuelve el DocumentReference completo (addDoc de Firestore), no el id como
  // string — hay que extraerlo explícitamente (ver el mismo bug ya corregido en
  // crmOportunidadesStore.ts de IA Academy).
  const ref = await addItem(COLLECTION, nueva);
  return ref.id;
}

export async function actualizarVacanteTechLeap(id: string, updates: Partial<Vacante>): Promise<void> {
  await updateItem(COLLECTION, id, { ...updates, updatedAt: new Date().toISOString() });
}

export async function cambiarEstadoVacanteTechLeap(id: string, nuevoEstado: EstadoVacante): Promise<void> {
  await updateItem(COLLECTION, id, { estado: nuevoEstado, updatedAt: new Date().toISOString() });
}

export async function eliminarVacanteTechLeap(id: string): Promise<void> {
  await deleteItem(COLLECTION, id);
}

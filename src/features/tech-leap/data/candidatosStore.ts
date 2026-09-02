// Store respaldado por Firestore (colección 'tech_leap_candidatos') — mismo patrón que
// estudiantesStore.ts (IA Academy): el id del documento es el documento de identidad
// normalizado, no un id autogenerado, así Firestore mismo impide bancos de talento duplicados
// para la misma persona.
import { useEffect, useState } from 'react';
import { subscribeToCollection, setItem, updateItem, deleteItem } from '@/services/firebaseService';
import { Candidato } from './candidatosData';

const COLLECTION = 'tech_leap_candidatos';

export function normalizeDocumento(documento: string): string {
  return documento.replace(/\s+/g, '').trim();
}

export function useCandidatosTechLeap(): Candidato[] {
  const [candidatos, setCandidatos] = useState<Candidato[]>([]);

  useEffect(() => {
    return subscribeToCollection<Candidato>(COLLECTION, setCandidatos, 'createdAt');
  }, []);

  return candidatos;
}

export async function crearCandidatoTechLeap(data: Omit<Candidato, 'id' | 'documento' | 'createdAt'> & { documento: string }): Promise<string> {
  const docId = normalizeDocumento(data.documento);
  if (!docId) throw new Error('El documento es obligatorio.');

  await setItem(COLLECTION, docId, {
    ...data,
    documento: docId,
    createdAt: new Date().toISOString(),
  });
  return docId;
}

export async function actualizarCandidatoTechLeap(id: string, updates: Partial<Candidato>): Promise<void> {
  await updateItem(COLLECTION, id, { ...updates, updatedAt: new Date().toISOString() });
}

export async function eliminarCandidatoTechLeap(id: string): Promise<void> {
  await deleteItem(COLLECTION, id);
}

// Store respaldado por Firestore (colección 'tech_leap_candidatos') — mismo patrón que
// estudiantesStore.ts (IA Academy): el id del documento es el documento de identidad
// normalizado, no un id autogenerado, así Firestore mismo impide bancos de talento duplicados
// para la misma persona.
import { useEffect, useState } from 'react';
import { ref, uploadBytes, getDownloadURL, deleteObject } from 'firebase/storage';
import { storage } from '@/firebase';
import { subscribeToCollection, setItem, updateItem, deleteItem } from '@/services/firebaseService';
import { registrarEventoHistorial } from './historialStore';
import { Candidato } from './candidatosData';
import { eliminarPostulacionesPorCandidato } from './postulacionesStore';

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

export async function crearCandidatoTechLeap(
  data: Omit<Candidato, 'id' | 'documento' | 'createdAt'> & { documento: string },
  responsable: string,
): Promise<string> {
  const docId = normalizeDocumento(data.documento);
  if (!docId) throw new Error('El documento es obligatorio.');

  await setItem(COLLECTION, docId, {
    ...data,
    documento: docId,
    createdAt: new Date().toISOString(),
  });
  await registrarEventoHistorial({ entidadTipo: 'Candidato', entidadId: docId, accion: 'Creación', responsable, valorNuevo: data.nombreCompleto });
  return docId;
}

export async function actualizarCandidatoTechLeap(id: string, updates: Partial<Candidato>, responsable: string): Promise<void> {
  await updateItem(COLLECTION, id, { ...updates, updatedAt: new Date().toISOString() });
  await registrarEventoHistorial({ entidadTipo: 'Candidato', entidadId: id, accion: 'Actualización de datos', responsable });
}

/** Elimina el candidato y, en cascada, sus postulaciones y su hoja de vida en Storage — si no,
 * quedan huérfanas referenciando un candidatoId inexistente (ver auditoría del módulo). */
export async function eliminarCandidatoTechLeap(id: string, hojaVidaUrl?: string): Promise<void> {
  await eliminarPostulacionesPorCandidato(id);
  await deleteHojaVidaCandidato(hojaVidaUrl);
  await deleteItem(COLLECTION, id);
}

/** Sube la hoja de vida de un candidato a Storage. `docId` es el documento normalizado
 * (candidato nuevo aún no guardado) o el id ya existente (edición). */
export async function uploadHojaVidaCandidato(file: File, docId: string): Promise<{ url: string; nombre: string }> {
  const path = `tech-leap/candidatos/${docId}/cv_${Date.now()}_${file.name}`;
  const storageRef = ref(storage, path);
  const snapshot = await uploadBytes(storageRef, file);
  const url = await getDownloadURL(snapshot.ref);
  return { url, nombre: file.name };
}

/** Elimina una hoja de vida de Storage de forma segura (no bloquea si ya no existe). */
export async function deleteHojaVidaCandidato(url?: string | null): Promise<void> {
  if (!url || !url.startsWith('http')) return;
  try {
    await deleteObject(ref(storage, url));
  } catch (err) {
    console.warn('No se pudo eliminar la hoja de vida de Storage:', err);
  }
}

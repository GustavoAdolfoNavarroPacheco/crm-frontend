// Store respaldado por Firestore (colección 'tech_leap_candidatos') — mismo patrón que
// estudiantesStore.ts (IA Academy): el id del documento es el documento de identidad
// normalizado, no un id autogenerado, así Firestore mismo impide bancos de talento duplicados
// para la misma persona.
import { useEffect, useState } from 'react';
import { ref, uploadBytes, getDownloadURL, deleteObject } from 'firebase/storage';
import { storage } from '@/firebase';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '@/firebase';
import { setItem, updateItem, deleteItem, convertDoc } from '@/services/firebaseService';
import { registrarEventoHistorial } from './historialStore';
import { Candidato, SoporteCandidato, TipoSoporteCandidato } from './candidatosData';
import { eliminarPostulacionesPorCandidato } from './postulacionesStore';
import { useColeccionFirestore } from '@/hooks/useColeccionFirestore';

const COLLECTION = 'tech_leap_candidatos';

export function normalizeDocumento(documento: string): string {
  return documento.replace(/\s+/g, '').trim();
}

/** Igual que `useCandidatosTechLeap`, pero también devuelve `cargando` (hasta la primera respuesta) para mostrar un esqueleto. */
export function useCandidatosTechLeapConEstado() {
  return useColeccionFirestore<Candidato>(COLLECTION, 'createdAt');
}

export function useCandidatosTechLeap(): Candidato[] {
  return useCandidatosTechLeapConEstado().datos;
}

/** Un candidato en vivo por id — para que un panel que escribe en su ficha (soportes) vea el
 * resultado al instante aunque el diálogo que lo abrió tenga una copia vieja del objeto. */
export function useCandidatoTechLeapPorId(id: string | undefined): Candidato | null {
  const [candidato, setCandidato] = useState<Candidato | null>(null);

  useEffect(() => {
    if (!id) { setCandidato(null); return; }
    return onSnapshot(doc(db, COLLECTION, id), (snap) => setCandidato(snap.exists() ? convertDoc<Candidato>(snap) : null));
  }, [id]);

  return candidato;
}

export async function crearCandidatoTechLeap(
  data: Omit<Candidato, 'id' | 'documento' | 'createdAt'> & { documento: string },
  responsable: string,
): Promise<string> {
  const docId = normalizeDocumento(data.documento);
  if (!docId) throw new Error('El documento es obligatorio.');

  const ahora = new Date();
  await setItem(COLLECTION, docId, {
    ...data,
    documento: docId,
    // Quien entra sin fecha (p. ej. importado desde Excel) empieza a esperar desde hoy.
    fechaIngresoEtapaElectiva: data.fechaIngresoEtapaElectiva || `${ahora.getFullYear()}-${String(ahora.getMonth() + 1).padStart(2, '0')}-${String(ahora.getDate()).padStart(2, '0')}`,
    createdAt: ahora.toISOString(),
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
export async function eliminarCandidatoTechLeap(id: string, hojaVidaUrl?: string, soportes?: SoporteCandidato[]): Promise<void> {
  await eliminarPostulacionesPorCandidato(id);
  await deleteHojaVidaCandidato(hojaVidaUrl);
  await Promise.all((soportes || []).map((x) => deleteHojaVidaCandidato(x.url)));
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

/** Sube un soporte (resultado de prueba, soporte de entrevista…) a Storage y lo agrega a la ficha
 * del candidato. Queda en el historial de la ficha con quién lo subió. */
export async function agregarSoporteCandidatoTechLeap(
  candidato: Candidato,
  file: File,
  tipo: TipoSoporteCandidato,
  subidoPor: string,
): Promise<void> {
  const storageRef = ref(storage, `tech-leap/candidatos/${candidato.id}/soportes/${Date.now()}_${file.name}`);
  const snapshot = await uploadBytes(storageRef, file);
  const url = await getDownloadURL(snapshot.ref);
  const soporte: SoporteCandidato = { id: `sop_${Date.now()}`, tipo, nombre: file.name, url, fecha: new Date().toISOString(), subidoPor };
  await updateItem(COLLECTION, candidato.id, { soportes: [soporte, ...(candidato.soportes || [])], updatedAt: new Date().toISOString() });
  await registrarEventoHistorial({
    entidadTipo: 'Candidato', entidadId: candidato.id, accion: 'Soporte agregado', campo: 'soporte',
    valorNuevo: `${tipo}: ${file.name}`, responsable: subidoPor,
  });
}

export async function eliminarSoporteCandidatoTechLeap(candidato: Candidato, soporteId: string, responsable: string): Promise<void> {
  const soporte = (candidato.soportes || []).find((x) => x.id === soporteId);
  if (!soporte) return;
  await updateItem(COLLECTION, candidato.id, {
    soportes: (candidato.soportes || []).filter((x) => x.id !== soporteId),
    updatedAt: new Date().toISOString(),
  });
  await deleteHojaVidaCandidato(soporte.url); // Mismo borrado seguro de Storage que la hoja de vida.
  await registrarEventoHistorial({
    entidadTipo: 'Candidato', entidadId: candidato.id, accion: 'Soporte eliminado', campo: 'soporte',
    valorAnterior: `${soporte.tipo}: ${soporte.nombre}`, responsable,
  });
}

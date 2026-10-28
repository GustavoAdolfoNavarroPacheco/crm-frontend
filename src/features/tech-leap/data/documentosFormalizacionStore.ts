// Store respaldado por Firestore (colección 'tech_leap_documentos_formalizacion'). Sigue el
// mismo patrón de subida/borrado propio del store (no el uploadFile/deleteFile genérico de
// DataContext) ya usado en candidatosStore.ts (hoja de vida) y formacionesStore.ts (IA
// Academy) — y el mismo patrón de suscripción filtrada en Firestore que historialStore.ts /
// actividadesStore.ts, porque esta colección también puede crecer bastante (varias versiones
// por documento, varios documentos por oportunidad/vinculación).
import { useEffect, useState } from 'react';
import { collection, query, where, onSnapshot, getDocs } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL, deleteObject } from 'firebase/storage';
import { db, storage } from '@/firebase';
import { addItem, updateItem, escribirLote, convertDoc } from '@/services/firebaseService';
import {
  DocumentoFormalizacion,
  EstadoDocumentoFormalizacion,
  EntidadDocumentoFormalizacion,
  TipoDocumentoFormalizacion,
  ESTADOS_DOCUMENTO_BLOQUEADOS,
} from './documentosFormalizacionData';

import { diferenciasAuditadas, operacionEliminacion, operacionesAuditoria } from './auditoriaTechLeap';
const COLLECTION = 'tech_leap_documentos_formalizacion';

/** Documentos de una entidad, leídos una vez — para comprobar los requisitos de una vinculación. */
export async function cargarDocumentosDeEntidad(entidadId: string): Promise<DocumentoFormalizacion[]> {
  const snap = await getDocs(query(collection(db, COLLECTION), where('entidadId', '==', entidadId)));
  return snap.docs.map((d) => convertDoc<DocumentoFormalizacion>(d));
}

/** Los documentos de formalización solo los leen quienes tienen el permiso (`habilitada`): con `false` no se suscribe. */
export function useDocumentosFormalizacion(entidadId: string | undefined, habilitada: boolean): DocumentoFormalizacion[] {
  const [items, setItems] = useState<DocumentoFormalizacion[]>([]);

  useEffect(() => {
    if (!entidadId || !habilitada) {
      setItems([]);
      return;
    }
    const q = query(collection(db, COLLECTION), where('entidadId', '==', entidadId));
    return onSnapshot(q, (snap) => {
      const lista = snap.docs.map((d) => convertDoc<DocumentoFormalizacion>(d));
      lista.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
      setItems(lista);
    });
  }, [entidadId, habilitada]);

  return items;
}

/** Todos los documentos "En revisión" de TODAS las entidades (no uno en particular) — usado
 * por Reportes para el panel "Pendientes por Función" (§13.3 de la verificación de
 * requerimientos): necesita ver cuántos documentos esperan aprobación por cada función, no los
 * de una sola Oportunidad/Vinculación. Filtra por estado en la propia consulta a Firestore (un
 * único `where`, no necesita índice compuesto) en vez de traer TODA la colección. */
export function useDocumentosFormalizacionEnRevision(habilitada: boolean): DocumentoFormalizacion[] {
  const [items, setItems] = useState<DocumentoFormalizacion[]>([]);

  useEffect(() => {
    if (!habilitada) {
      setItems([]);
      return;
    }
    const q = query(collection(db, COLLECTION), where('estado', '==', 'En revisión'));
    return onSnapshot(q, (snap) => {
      setItems(snap.docs.map((d) => convertDoc<DocumentoFormalizacion>(d)));
    });
  }, [habilitada]);

  return items;
}

/** Documentos que esperan una acción de otra persona ("En revisión" o "Pendiente de firma"), de
 * todas las entidades — alimenta las alertas de documentos pendientes (NotificationContext). */
export function useDocumentosFormalizacionPendientes(habilitada: boolean): DocumentoFormalizacion[] {
  const [items, setItems] = useState<DocumentoFormalizacion[]>([]);

  useEffect(() => {
    if (!habilitada) {
      setItems([]);
      return;
    }
    const q = query(collection(db, COLLECTION), where('estado', 'in', ['En revisión', 'Pendiente de firma']));
    return onSnapshot(
      q,
      (snap) => setItems(snap.docs.map((d) => convertDoc<DocumentoFormalizacion>(d))),
      (err) => console.error('Error escuchando documentos pendientes de Tech Leap:', err),
    );
  }, [habilitada]);

  return items;
}

async function subirArchivoVersion(entidadId: string, version: number, file: File): Promise<string> {
  const path = `tech-leap/documentos-formalizacion/${entidadId}/v${version}_${Date.now()}_${file.name}`;
  const storageRef = ref(storage, path);
  const snapshot = await uploadBytes(storageRef, file);
  return getDownloadURL(snapshot.ref);
}

export async function crearDocumentoFormalizacion(data: {
  entidadTipo: EntidadDocumentoFormalizacion;
  entidadId: string;
  entidadNombre: string;
  tipo: TipoDocumentoFormalizacion;
  nombre: string;
  file: File;
  subidoPor: string;
}): Promise<string> {
  const url = await subirArchivoVersion(data.entidadId, 1, data.file);
  const nueva: Omit<DocumentoFormalizacion, 'id' | 'createdAt'> = {
    entidadTipo: data.entidadTipo,
    entidadId: data.entidadId,
    entidadNombre: data.entidadNombre,
    tipo: data.tipo,
    nombre: data.nombre,
    estado: 'Borrador',
    versiones: [{ version: 1, url, nombreArchivo: data.file.name, subidoPor: data.subidoPor, fecha: new Date().toISOString() }],
  };
  const ref2 = await addItem(COLLECTION, nueva);
  return ref2.id;
}

/** Sube una nueva versión del archivo — rechazado si el documento está en un estado
 * bloqueado (ver ESTADOS_DOCUMENTO_BLOQUEADOS). Al subir una nueva versión, el documento
 * vuelve a "Borrador": una aprobación o firma nunca aplica al contenido de una versión
 * distinta a la que se aprobó. */
export async function subirNuevaVersionDocumento(
  doc: DocumentoFormalizacion,
  file: File,
  subidoPor: string,
  comentario?: string,
): Promise<void> {
  if (ESTADOS_DOCUMENTO_BLOQUEADOS.includes(doc.estado)) {
    throw new Error(`El documento está en estado "${doc.estado}" y no admite nuevas versiones — cámbialo primero a Borrador, En revisión o Rechazado.`);
  }

  const nuevaVersionNum = (doc.versiones[0]?.version || 0) + 1;
  const url = await subirArchivoVersion(doc.entidadId, nuevaVersionNum, file);
  const nuevaVersion = { version: nuevaVersionNum, url, nombreArchivo: file.name, subidoPor, fecha: new Date().toISOString(), comentario: comentario?.trim() || undefined };

  await updateItem(COLLECTION, doc.id, {
    versiones: [nuevaVersion, ...doc.versiones],
    estado: 'Borrador' as EstadoDocumentoFormalizacion,
    actualizadoPor: subidoPor,
    updatedAt: new Date().toISOString(),
  });
}

export async function cambiarEstadoDocumentoFormalizacion(
  documento: DocumentoFormalizacion,
  nuevoEstado: EstadoDocumentoFormalizacion,
  actualizadoPor: string,
): Promise<void> {
  await escribirLote([
    { tipo: 'actualizar', coleccion: COLLECTION, id: documento.id, data: { estado: nuevoEstado, actualizadoPor, updatedAt: new Date().toISOString() } },
    // G-05: cada cambio de estado (aprobar, rechazar, firmar, reabrir) queda con quién lo hizo, cuándo y de qué estado a cuál, en el mismo lote.
    ...operacionesAuditoria('Documento', documento.id, diferenciasAuditadas('Documento', documento, { estado: nuevoEstado }), actualizadoPor, { accion: `Cambio de estado (${documento.tipo})` }),
  ]);
}

export async function actualizarObservacionesDocumento(id: string, observaciones: string): Promise<void> {
  await updateItem(COLLECTION, id, { observaciones: observaciones.trim() || undefined, updatedAt: new Date().toISOString() });
}

/** Elimina el documento y TODAS sus versiones de Storage (no solo la más reciente) — si no,
 * las versiones anteriores quedan huérfanas para siempre. Primero se borra el documento en
 * Firestore, donde la regla comprueba el permiso (un documento aprobado solo lo borra quien lo
 * puede reabrir): si la regla lo rechaza, los archivos no se tocan. */
export async function eliminarDocumentoFormalizacion(doc: DocumentoFormalizacion, responsable: string): Promise<void> {
  // G-05: el borrado queda registrado en el mismo lote; si la regla lo rechaza, no se borra ni se registra nada.
  await escribirLote([
    { tipo: 'eliminar', coleccion: COLLECTION, id: doc.id },
    operacionEliminacion('Documento', doc.id, `${doc.tipo} (${doc.estado})`, responsable),
  ]);
  await Promise.all(
    doc.versiones.map((v) =>
      deleteObject(ref(storage, v.url)).catch((err) => console.warn('No se pudo eliminar una versión de Storage:', err)),
    ),
  );
}

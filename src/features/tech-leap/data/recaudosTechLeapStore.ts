// Store respaldado por Firestore (colección 'tech_leap_recaudos'). La suscripción es filtrada
// por facturaId con la SDK directa (no `subscribeToCollection`, que trae toda la colección) —
// mismo patrón que `useActividadesEntidad`/`useDocumentosFormalizacion`.
import { useEffect, useState } from 'react';
import { collection, query, where, onSnapshot, getDocs, writeBatch, doc } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL, deleteObject } from 'firebase/storage';
import { db, storage } from '@/firebase';
import { addItem, deleteItem, convertDoc } from '@/services/firebaseService';
import { RecaudoTechLeap } from './recaudosTechLeapData';

const COLLECTION = 'tech_leap_recaudos';

export function useRecaudosPorFactura(facturaId: string | undefined): RecaudoTechLeap[] {
  const [recaudos, setRecaudos] = useState<RecaudoTechLeap[]>([]);

  useEffect(() => {
    if (!facturaId) {
      setRecaudos([]);
      return;
    }
    const q = query(collection(db, COLLECTION), where('facturaId', '==', facturaId));
    return onSnapshot(q, (snapshot) => {
      const items = snapshot.docs.map((d) => convertDoc<RecaudoTechLeap>(d));
      items.sort((a, b) => new Date(b.fecha).getTime() - new Date(a.fecha).getTime());
      setRecaudos(items);
    });
  }, [facturaId]);

  return recaudos;
}

/** Todos los recaudos del módulo — para los indicadores de Reportes (ingresos por modalidad,
 * facturación por cobrar). `enabled` evita abrir el listener a quien no tiene acceso al área. */
export function useRecaudosTechLeap(enabled = true): RecaudoTechLeap[] {
  const [recaudos, setRecaudos] = useState<RecaudoTechLeap[]>([]);

  useEffect(() => {
    if (!enabled) return;
    return onSnapshot(collection(db, COLLECTION), (snapshot) => setRecaudos(snapshot.docs.map((d) => convertDoc<RecaudoTechLeap>(d))));
  }, [enabled]);

  return recaudos;
}

export async function registrarRecaudoTechLeap(data: Omit<RecaudoTechLeap, 'id' | 'createdAt'>): Promise<string> {
  const ref = await addItem(COLLECTION, data);
  return ref.id;
}

/** Sube el comprobante de un pago a Storage y devuelve su URL y nombre. */
export async function subirSoporteRecaudoTechLeap(file: File, facturaId: string): Promise<{ url: string; nombre: string }> {
  const snapshot = await uploadBytes(ref(storage, `tech-leap/recaudos/${facturaId}/${Date.now()}_${file.name}`), file);
  return { url: await getDownloadURL(snapshot.ref), nombre: file.name };
}

async function borrarSoporteDeStorage(url?: string): Promise<void> {
  if (!url || !url.startsWith('http')) return;
  try {
    await deleteObject(ref(storage, url));
  } catch (err) {
    console.warn('No se pudo eliminar el soporte de pago de Storage:', err);
  }
}

export async function eliminarRecaudoTechLeap(id: string, soporteUrl?: string): Promise<void> {
  await deleteItem(COLLECTION, id);
  await borrarSoporteDeStorage(soporteUrl);
}

/** Cascada al eliminar una Factura (o, transitivamente, su Vinculación) — mismo patrón que
 * `eliminarPostulacionesPorCandidato` en postulacionesStore.ts. */
export async function eliminarRecaudosPorFactura(facturaId: string): Promise<void> {
  const snapshot = await getDocs(query(collection(db, COLLECTION), where('facturaId', '==', facturaId)));
  if (snapshot.empty) return;
  const batch = writeBatch(db);
  snapshot.docs.forEach((d) => batch.delete(doc(db, COLLECTION, d.id)));
  await batch.commit();
  await Promise.all(snapshot.docs.map((d) => borrarSoporteDeStorage(d.data().soporteUrl)));
}

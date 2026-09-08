// Store respaldado por Firestore (colección 'tech_leap_recaudos'). La suscripción es filtrada
// por facturaId con la SDK directa (no `subscribeToCollection`, que trae toda la colección) —
// mismo patrón que `useActividadesEntidad`/`useDocumentosFormalizacion`.
import { useEffect, useState } from 'react';
import { collection, query, where, onSnapshot, getDocs, writeBatch, doc } from 'firebase/firestore';
import { db } from '@/firebase';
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

export async function registrarRecaudoTechLeap(data: Omit<RecaudoTechLeap, 'id' | 'createdAt'>): Promise<string> {
  const ref = await addItem(COLLECTION, data);
  return ref.id;
}

export async function eliminarRecaudoTechLeap(id: string): Promise<void> {
  await deleteItem(COLLECTION, id);
}

/** Cascada al eliminar una Factura (o, transitivamente, su Vinculación) — mismo patrón que
 * `eliminarPostulacionesPorCandidato` en postulacionesStore.ts. */
export async function eliminarRecaudosPorFactura(facturaId: string): Promise<void> {
  const snapshot = await getDocs(query(collection(db, COLLECTION), where('facturaId', '==', facturaId)));
  if (snapshot.empty) return;
  const batch = writeBatch(db);
  snapshot.docs.forEach((d) => batch.delete(doc(db, COLLECTION, d.id)));
  await batch.commit();
}

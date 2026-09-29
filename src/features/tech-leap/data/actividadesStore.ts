// Store respaldado por Firestore (colección 'tech_leap_actividades'). Igual que
// historialStore.ts, la suscripción filtra EN FIRESTORE (where) en vez de traer toda la
// colección y filtrar en cliente — esta colección crece sin límite. Un único filtro de
// igualdad (`entidadId`) no requiere índice compuesto.
import { useEffect, useState } from 'react';
import { collection, query, where, onSnapshot, getDocs } from 'firebase/firestore';
import { db } from '@/firebase';
import { addItem, deleteItem, convertDoc } from '@/services/firebaseService';
import { ActividadTechLeap, CanalActividad, EntidadActividadTechLeap } from './actividadesData';

const COLLECTION = 'tech_leap_actividades';

/** Todas las actividades, leídas UNA vez (al exportar) — no se suscribe: esta colección crece sin
 * límite y solo la necesita la exportación de Reportes. */
export async function cargarActividadesTechLeap(): Promise<ActividadTechLeap[]> {
  const snap = await getDocs(collection(db, COLLECTION));
  return snap.docs.map((d) => convertDoc<ActividadTechLeap>(d));
}

export function useActividadesEntidad(entidadId: string | undefined): ActividadTechLeap[] {
  const [items, setItems] = useState<ActividadTechLeap[]>([]);

  useEffect(() => {
    if (!entidadId) {
      setItems([]);
      return;
    }
    const q = query(collection(db, COLLECTION), where('entidadId', '==', entidadId));
    return onSnapshot(q, (snap) => {
      const lista = snap.docs.map((d) => convertDoc<ActividadTechLeap>(d));
      lista.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
      setItems(lista);
    });
  }, [entidadId]);

  return items;
}

export async function registrarActividadTechLeap(data: {
  entidadTipo: EntidadActividadTechLeap;
  entidadId: string;
  entidadNombre: string;
  canal: CanalActividad;
  comentario: string;
  responsable: string;
}): Promise<void> {
  await addItem(COLLECTION, data);
}

export async function eliminarActividadTechLeap(id: string): Promise<void> {
  await deleteItem(COLLECTION, id);
}

// Store respaldado por Firestore (colección 'tech_leap_actividades'). Igual que
// historialStore.ts, las suscripciones filtran EN FIRESTORE (where) en vez de traer toda la
// colección y filtrar en cliente — esta colección también crece sin límite. Cada query usa un
// único filtro de igualdad para no requerir un índice compuesto; el resto (responsable, estado)
// se filtra en el cliente sobre ese resultado ya acotado.
import { useEffect, useState } from 'react';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { db } from '@/firebase';
import { addItem, updateItem, deleteItem, convertDoc } from '@/services/firebaseService';
import { ActividadTechLeap, CanalActividad, EntidadActividadTechLeap, EstadoTarea } from './actividadesData';

const COLLECTION = 'tech_leap_actividades';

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

/** Todas las Tareas del módulo — respalda el panel "Mis tareas" del dashboard (§5.8), que
 * agrupa tareas de CUALQUIER entidad para el usuario logueado. `responsable`/`estado` se
 * filtran en el cliente (ver nota arriba). */
/** `enabled` (default true): ver la misma nota en oportunidadesStore.ts. */
export function useTareasTechLeap(enabled = true): ActividadTechLeap[] {
  const [items, setItems] = useState<ActividadTechLeap[]>([]);

  useEffect(() => {
    if (!enabled) return;
    const q = query(collection(db, COLLECTION), where('tipo', '==', 'Tarea'));
    return onSnapshot(q, (snap) => setItems(snap.docs.map((d) => convertDoc<ActividadTechLeap>(d))));
  }, [enabled]);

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
  await addItem(COLLECTION, { ...data, tipo: 'Actividad' });
}

export async function crearTareaTechLeap(data: {
  entidadTipo: EntidadActividadTechLeap;
  entidadId: string;
  entidadNombre: string;
  comentario: string;
  responsable: string;
  fechaVencimiento: string;
}): Promise<void> {
  await addItem(COLLECTION, { ...data, tipo: 'Tarea', estado: 'Pendiente' as EstadoTarea });
}

export async function actualizarEstadoTareaTechLeap(id: string, estado: EstadoTarea): Promise<void> {
  await updateItem(COLLECTION, id, { estado });
}

export async function eliminarActividadTechLeap(id: string): Promise<void> {
  await deleteItem(COLLECTION, id);
}

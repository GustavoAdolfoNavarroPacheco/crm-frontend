// Store respaldado por Firestore (colección 'tech_leap_tareas') — colección propia, separada
// de 'tech_leap_actividades' (ver nota en tareasTechLeapData.ts). Suscripción simple (no
// filtrada como historial/actividades): las tareas son el contenido central de su propia
// página (Kanban), así que siempre se necesita la lista completa, no un recorte por entidad.
import { addItem, updateItem, deleteItem } from '@/services/firebaseService';
import {
  TareaTechLeap,
  EstadoTareaTechLeap,
  EntidadTareaTechLeap,
  PrioridadTareaTechLeap,
} from './tareasTechLeapData';
import { useColeccionFirestore } from '@/hooks/useColeccionFirestore';

const COLLECTION = 'tech_leap_tareas';

/** `enabled` (default true) permite NO suscribirse — usado por NotificationContext.tsx, que
 * corre para cualquier usuario autenticado: sin esto, alguien sin el rol 'tech-leap' abriría
 * igual un listener que firestore.rules le niega, llenando la consola de errores de permisos. */
/** Igual que `useTareasTechLeap`, pero también devuelve `cargando` (hasta la primera respuesta) para mostrar un esqueleto. */
export function useTareasTechLeapConEstado(enabled = true) {
  return useColeccionFirestore<TareaTechLeap>(COLLECTION, 'createdAt', enabled);
}

export function useTareasTechLeap(enabled = true): TareaTechLeap[] {
  return useTareasTechLeapConEstado(enabled).datos;
}

export async function crearTareaTechLeap(data: {
  titulo: string;
  descripcion?: string;
  entidadTipo: EntidadTareaTechLeap;
  entidadId?: string;
  entidadNombre?: string;
  prioridad: PrioridadTareaTechLeap;
  responsable: string;
  creadoPor: string;
  fechaVencimiento: string;
}): Promise<string> {
  const ref = await addItem(COLLECTION, { ...data, estado: 'Pendiente' as EstadoTareaTechLeap });
  return ref.id;
}

export async function actualizarTareaTechLeap(id: string, updates: Partial<TareaTechLeap>): Promise<void> {
  await updateItem(COLLECTION, id, { ...updates, updatedAt: new Date().toISOString() });
}

export async function cambiarEstadoTareaTechLeap(id: string, estado: EstadoTareaTechLeap): Promise<void> {
  await updateItem(COLLECTION, id, {
    estado,
    fechaCompletada: estado === 'Completada' ? new Date().toISOString() : undefined,
    updatedAt: new Date().toISOString(),
  });
}

export async function eliminarTareaTechLeap(id: string): Promise<void> {
  await deleteItem(COLLECTION, id);
}

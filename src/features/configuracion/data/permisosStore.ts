// Store respaldado por Firestore (colección 'ia_academy_permisos_solicitudes') — mismo
// patrón que src/features/ia-academy/data/formacionesStore.ts.
import { updateItem } from '@/services/firebaseService';
import { useColeccionFirestore } from '@/hooks/useColeccionFirestore';
import { SolicitudPermiso } from './permisosData';

const COLLECTION = 'ia_academy_permisos_solicitudes';

/** Solicitudes con su estado de carga (para mostrar un esqueleto mientras llegan). */
export function useSolicitudesPermisoConEstado() {
  return useColeccionFirestore<SolicitudPermiso>(COLLECTION, 'createdAt');
}

export function useSolicitudesPermiso(): SolicitudPermiso[] {
  return useSolicitudesPermisoConEstado().datos;
}

export async function aprobarSolicitud(id: string) {
  await updateItem(COLLECTION, id, { estado: 'Aprobado', motivoRechazo: null });
}

export async function rechazarSolicitud(id: string, motivoRechazo: string) {
  await updateItem(COLLECTION, id, { estado: 'Rechazado', motivoRechazo });
}

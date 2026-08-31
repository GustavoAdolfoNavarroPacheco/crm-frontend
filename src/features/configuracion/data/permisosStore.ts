// Store respaldado por Firestore (colección 'ia_academy_permisos_solicitudes') — mismo
// patrón que src/features/ia-academy/data/formacionesStore.ts.
import { useEffect, useState } from 'react';
import { subscribeToCollection, updateItem } from '@/services/firebaseService';
import { SolicitudPermiso } from './permisosData';

const COLLECTION = 'ia_academy_permisos_solicitudes';

export function useSolicitudesPermiso(): SolicitudPermiso[] {
  const [solicitudes, setSolicitudes] = useState<SolicitudPermiso[]>([]);

  useEffect(() => {
    return subscribeToCollection<SolicitudPermiso>(COLLECTION, setSolicitudes, 'createdAt');
  }, []);

  return solicitudes;
}

export async function aprobarSolicitud(id: string) {
  await updateItem(COLLECTION, id, { estado: 'Aprobado', motivoRechazo: null });
}

export async function rechazarSolicitud(id: string, motivoRechazo: string) {
  await updateItem(COLLECTION, id, { estado: 'Rechazado', motivoRechazo });
}

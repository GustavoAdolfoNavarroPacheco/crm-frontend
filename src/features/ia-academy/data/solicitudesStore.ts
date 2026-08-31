// Store respaldado por Firestore para Solicitudes de Contacto y la Masterclass — mismo
// patrón que formacionesStore.ts.
import { useEffect, useState } from 'react';
import { subscribeToCollection, updateItem, setItem } from '@/services/firebaseService';
import { SolicitudContacto, Masterclass, MASTERCLASS_VACIA } from './solicitudesData';

const SOLICITUDES_COLLECTION = 'ia_academy_solicitudes_contacto';
const MASTERCLASS_COLLECTION = 'ia_academy_masterclass';
const MASTERCLASS_DOC_ID = 'config';

export function useSolicitudesContacto(): SolicitudContacto[] {
  const [solicitudes, setSolicitudes] = useState<SolicitudContacto[]>([]);

  useEffect(() => {
    return subscribeToCollection<SolicitudContacto>(SOLICITUDES_COLLECTION, setSolicitudes, 'createdAt');
  }, []);

  return solicitudes;
}

export async function aprobarSolicitudContacto(id: string) {
  await updateItem(SOLICITUDES_COLLECTION, id, { estado: 'Aprobado' });
}

export async function rechazarSolicitudContacto(id: string) {
  await updateItem(SOLICITUDES_COLLECTION, id, { estado: 'Rechazado' });
}

interface MasterclassDoc extends Masterclass {
  id: string;
}

// La Masterclass es un único registro configurable (doc fijo 'config'), no una lista.
export function useMasterclass(): Masterclass {
  const [masterclass, setMasterclass] = useState<Masterclass>(MASTERCLASS_VACIA);

  useEffect(() => {
    return subscribeToCollection<MasterclassDoc>(MASTERCLASS_COLLECTION, (docs) => {
      const doc = docs.find((d) => d.id === MASTERCLASS_DOC_ID);
      setMasterclass(doc ? { nombre: doc.nombre, url: doc.url, trainer: doc.trainer } : MASTERCLASS_VACIA);
    });
  }, []);

  return masterclass;
}

export async function updateMasterclass(data: Masterclass) {
  await setItem(MASTERCLASS_COLLECTION, MASTERCLASS_DOC_ID, data);
}

import {
  collection,
  onSnapshot,
  query,
  orderBy,
  limit,
  doc,
  updateDoc,
  arrayUnion,
  writeBatch,
  Timestamp,
} from 'firebase/firestore';
import { db } from '@/firebase';
import { addItem, setItem, convertDoc } from '@/services/firebaseService';
import { Notificacion } from '@/types/notificacion';

const COLLECTION = 'notificaciones';
const MAX_NOTIFICACIONES = 200;

export const subscribeToNotificaciones = (callback: (data: Notificacion[]) => void) => {
  const q = query(collection(db, COLLECTION), orderBy('createdAt', 'desc'), limit(MAX_NOTIFICACIONES));
  return onSnapshot(q, (snapshot) => {
    callback(snapshot.docs.map((d) => convertDoc<Notificacion>(d)));
  });
};

export const crearNotificacion = async (
  data: Omit<Notificacion, 'id' | 'createdAt' | 'leidoPor'>
): Promise<string> => {
  const ref = await addItem(COLLECTION, { ...data, leidoPor: [] });
  return ref.id;
};

/** Crea (o re-confirma, vía merge) una notificación con id determinístico — usado para
 * los recordatorios de reunión/factura cercana, así dos clientes concurrentes no duplican. */
export const crearNotificacionConId = async (
  id: string,
  data: Omit<Notificacion, 'id' | 'createdAt' | 'leidoPor'>
): Promise<void> => {
  await setItem(COLLECTION, id, { ...data, leidoPor: [], createdAt: Timestamp.now() }, { merge: true });
};

/** No reutiliza updateItem: sanitizeForFirestore recorrería el sentinel arrayUnion() y lo rompería. */
export const marcarLeida = async (id: string, email: string): Promise<void> => {
  await updateDoc(doc(db, COLLECTION, id), { leidoPor: arrayUnion(email) });
};

export const marcarVariasLeidas = async (ids: string[], email: string): Promise<void> => {
  if (ids.length === 0) return;
  const batch = writeBatch(db);
  ids.forEach((id) => {
    batch.update(doc(db, COLLECTION, id), { leidoPor: arrayUnion(email) });
  });
  await batch.commit();
};

export const restaurarEntidad = async (
  coleccion: string,
  id: string,
  datosRestauracion: Record<string, unknown>,
  notifId: string
): Promise<void> => {
  const { id: _id, ...datos } = datosRestauracion;
  await setItem(coleccion, id, datos, { merge: true });
  await updateDoc(doc(db, COLLECTION, notifId), { deshecho: true });
};

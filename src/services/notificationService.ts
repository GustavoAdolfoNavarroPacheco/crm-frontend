import {
  collection,
  onSnapshot,
  query,
  orderBy,
  limit,
  doc,
  updateDoc,
  arrayUnion,
  arrayRemove,
  writeBatch,
  Timestamp,
  runTransaction,
  getDocs,
  where,
  documentId,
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

/** Crea la notificación solo si todavía no existe (comprobado en el servidor, no contra la
 * lista en memoria, que solo trae las últimas MAX_NOTIFICACIONES). Así una alerta que ya fue
 * leída nunca vuelve a aparecer como nueva aunque otro usuario la genere de nuevo. */
export const crearNotificacionSiNoExiste = async (
  id: string,
  data: Omit<Notificacion, 'id' | 'createdAt' | 'leidoPor'>
): Promise<void> => {
  const ref = doc(db, COLLECTION, id);
  await runTransaction(db, async (tx) => {
    const actual = await tx.get(ref);
    if (actual.exists()) return;
    tx.set(ref, { ...data, leidoPor: [], createdAt: Timestamp.now() });
  });
};

/** Tope de ids por consulta con `in` en Firestore. */
const MAX_IDS_POR_CONSULTA = 30;

/**
 * Crea, de entre varias alertas, solo las que todavía no existen. Primero averigua cuáles existen con UNA consulta por cada 30 ids y
 * solo para las que faltan abre la transacción de `crearNotificacionSiNoExiste`. Antes se abría una transacción (lectura + commit) por
 * cada alerta que no estuviera en la lista en memoria (que solo trae las últimas MAX_NOTIFICACIONES): con cientos de alertas ya creadas
 * por la Cloud Function diaria eran cientos de peticiones en cada cambio de datos, y esa cola atrasaba cualquier escritura real
 * (mover una oportunidad tardaba más de un minuto).
 */
export const crearNotificacionesSiNoExisten = async (
  items: { id: string; data: Omit<Notificacion, 'id' | 'createdAt' | 'leidoPor'> }[],
): Promise<void> => {
  const existentes = new Set<string>();
  for (let i = 0; i < items.length; i += MAX_IDS_POR_CONSULTA) {
    const ids = items.slice(i, i + MAX_IDS_POR_CONSULTA).map((item) => item.id);
    const snap = await getDocs(query(collection(db, COLLECTION), where(documentId(), 'in', ids)));
    snap.forEach((d) => existentes.add(d.id));
  }
  for (const { id, data } of items) {
    if (!existentes.has(id)) await crearNotificacionSiNoExiste(id, data);
  }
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

export const marcarNoLeida = async (id: string, email: string): Promise<void> => {
  await updateDoc(doc(db, COLLECTION, id), { leidoPor: arrayRemove(email) });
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

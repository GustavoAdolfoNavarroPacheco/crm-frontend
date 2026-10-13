import {
    collection, onSnapshot, addDoc, updateDoc, deleteDoc, doc, query, orderBy, Timestamp, setDoc, increment, writeBatch, getDocFromServer,
    type DocumentData, type DocumentSnapshot, type Query, type SetOptions, type UpdateData, type WithFieldValue,
} from 'firebase/firestore';
import { db } from '@/firebase';

// Helper to recursively convert Firestore Timestamps to JS Dates
export const convertFirestoreData = (data: unknown): unknown => {
    if (data === null || data === undefined) return data;
    if (data instanceof Timestamp) return data.toDate();
    if (Array.isArray(data)) return data.map(item => convertFirestoreData(item));
    if (typeof data === 'object' && !(data instanceof Date)) {
        const converted: Record<string, unknown> = {};
        for (const [key, value] of Object.entries(data)) {
            converted[key] = convertFirestoreData(value);
        }
        return converted;
    }
    return data;
};

// Helper to sanitize data for Firestore (removes undefined values)
export const sanitizeForFirestore = (data: unknown): unknown => {
    if (data === null || data === undefined) return data;
    if (data instanceof Date || data instanceof Timestamp) return data;
    if (Array.isArray(data)) return data.map(v => sanitizeForFirestore(v));
    if (typeof data === 'object') {
        const sanitized: Record<string, unknown> = {};
        for (const [key, value] of Object.entries(data)) {
            if (value !== undefined) sanitized[key] = sanitizeForFirestore(value);
        }
        return sanitized;
    }
    return data;
};

/** Datos ya saneados, con el tipo que esperan `addDoc`/`setDoc`/`batch.set` (Firestore no distingue más). */
const paraEscribir = (data: object) => sanitizeForFirestore(data) as WithFieldValue<DocumentData>;
/** Igual, con el tipo de `updateDoc`/`batch.update`. */
const paraActualizar = (data: object) => sanitizeForFirestore(data) as UpdateData<DocumentData>;

// Helper to convert Firestore types to our types
export const convertDoc = <T extends { id: string }>(doc: DocumentSnapshot): T => {
    const converted = convertFirestoreData(doc.data()) as object | undefined;
    return {
        ...converted,
        id: doc.id,
    } as T;
};

export const subscribeToCollection = <T extends { id: string }>(
    collectionName: string,
    callback: (data: T[]) => void,
    orderField?: string,
    /** Se invoca si Firestore rechaza la lectura (permisos, red). Quien espera la primera respuesta (p. ej. un esqueleto
     * de carga) la necesita para dejar de esperar; sin él, el error queda sin manejar en la consola. */
    onError?: (error: Error) => void
) => {
    const base = collection(db, collectionName);
    const q: Query<DocumentData> = orderField ? query(base, orderBy(orderField, 'desc')) : base;
    return onSnapshot(
        q,
        (snapshot) => {
            callback(snapshot.docs.map((d) => convertDoc<T>(d)));
        },
        onError,
    );
};

/** Lee un documento directamente del servidor, ignorando la caché local. Para decidir algo con datos confirmados: una
 * suscripción puede entregar primero lo que hay en caché o un documento que todavía no se confirmó. */
export const leerDocumentoDelServidor = async <T extends { id: string }>(collectionName: string, docId: string): Promise<T | null> => {
    const snap = await getDocFromServer(doc(db, collectionName, docId));
    return snap.exists() ? convertDoc<T>(snap) : null;
};

export const subscribeToDoc = <T extends { id: string }>(
    collectionName: string,
    docId: string,
    callback: (data: T | null) => void,
    /** Se invoca si Firestore rechaza la lectura (permisos, red); sin él, el error queda sin manejar en la consola. */
    onError?: (error: Error) => void
) => {
    return onSnapshot(
        doc(db, collectionName, docId),
        (snap) => {
            callback(snap.exists() ? convertDoc<T>(snap) : null);
        },
        onError,
    );
};

export const addItem = async (collectionName: string, data: object) => {
    return await addDoc(collection(db, collectionName), paraEscribir({
        ...data,
        createdAt: Timestamp.now()
    }));
};

/** Límite de operaciones por writeBatch de Firestore. */
const MAX_OPERACIONES_BATCH = 500;

export type OperacionLote =
    | { tipo: 'crear'; coleccion: string; data: Record<string, unknown>; id?: string }
    | { tipo: 'actualizar'; coleccion: string; id: string; data: Record<string, unknown> }
    /** Escribe `data` combinándolo con el documento: si existe, solo cambian los campos enviados; si no, lo crea.
     * A diferencia de 'crear' no añade `createdAt` ni borra los campos que no se envían. */
    | { tipo: 'fusionar'; coleccion: string; id: string; data: Record<string, unknown> }
    /** Suma `cantidad` al campo numérico en el servidor (FieldValue increment), sin leer el valor antes. */
    | { tipo: 'incrementar'; coleccion: string; id: string; campo: string; cantidad: number }
    | { tipo: 'eliminar'; coleccion: string; id: string };

/**
 * Ejecuta varias escrituras (crear/actualizar/eliminar, en cualquier colección) con writeBatch:
 * dentro de cada tanda de 500 se aplican todas o ninguna — nunca queda, p. ej., un cambio
 * guardado sin su registro de historial. Quien necesite que dos operaciones vayan siempre juntas
 * debe ubicarlas consecutivas en un número par de posiciones (las tandas son de 500). Devuelve los
 * ids de los documentos creados, en el mismo orden de las operaciones 'crear'.
 */
export const escribirLote = async (operaciones: OperacionLote[]): Promise<string[]> => {
    const ids: string[] = [];
    for (let i = 0; i < operaciones.length; i += MAX_OPERACIONES_BATCH) {
        const batch = writeBatch(db);
        for (const op of operaciones.slice(i, i + MAX_OPERACIONES_BATCH)) {
            if (op.tipo === 'crear') {
                const ref = op.id ? doc(db, op.coleccion, op.id) : doc(collection(db, op.coleccion));
                batch.set(ref, paraEscribir({ ...op.data, createdAt: Timestamp.now() }));
                ids.push(ref.id);
            } else if (op.tipo === 'actualizar') {
                batch.update(doc(db, op.coleccion, op.id), paraActualizar(op.data));
            } else if (op.tipo === 'fusionar') {
                batch.set(doc(db, op.coleccion, op.id), paraEscribir(op.data), { merge: true });
            } else if (op.tipo === 'incrementar') {
                // No pasa por paraActualizar: sanitizar reconstruiría el FieldValue `increment` como un objeto vacío.
                batch.update(doc(db, op.coleccion, op.id), { [op.campo]: increment(op.cantidad) });
            } else {
                batch.delete(doc(db, op.coleccion, op.id));
            }
        }
        await batch.commit();
    }
    return ids;
};

/** Genera el id de un documento nuevo sin escribirlo — para referenciarlo desde otra operación
 * del mismo lote (p. ej. el registro de historial que apunta al agendamiento recién creado). */
export const nuevoIdDocumento = (collectionName: string): string => doc(collection(db, collectionName)).id;

export const updateItem = async (collectionName: string, id: string, data: object) => {
    return await updateDoc(doc(db, collectionName, id), paraActualizar(data));
};

export const setItem = async (collectionName: string, id: string, data: object, options: SetOptions = { merge: true }) => {
    return await setDoc(doc(db, collectionName, id), paraEscribir(data), options);
};

export const deleteItem = async (collectionName: string, id: string) => {
    return await deleteDoc(doc(db, collectionName, id));
};

/** Incremento atómico (evita condiciones de carrera entre escrituras concurrentes, p. ej.
 * varios asistentes registrándose al mismo tiempo desde /registro/:id). */
export const incrementField = async (collectionName: string, id: string, field: string, amount: number) => {
    return await updateDoc(doc(db, collectionName, id), { [field]: increment(amount) });
};

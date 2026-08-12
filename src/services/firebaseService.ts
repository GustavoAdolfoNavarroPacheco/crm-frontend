import { collection, onSnapshot, addDoc, updateDoc, deleteDoc, doc, query, orderBy, Timestamp, setDoc } from 'firebase/firestore';
import { db } from '@/firebase';

// Helper to recursively convert Firestore Timestamps to JS Dates
export const convertFirestoreData = (data: any): any => {
    if (data === null || data === undefined) return data;
    if (data instanceof Timestamp) return data.toDate();
    if (Array.isArray(data)) return data.map(item => convertFirestoreData(item));
    if (typeof data === 'object' && !(data instanceof Date)) {
        const converted: any = {};
        for (const key in data) {
            if (Object.prototype.hasOwnProperty.call(data, key)) {
                converted[key] = convertFirestoreData(data[key]);
            }
        }
        return converted;
    }
    return data;
};

// Helper to sanitize data for Firestore (removes undefined values)
export const sanitizeForFirestore = (data: any): any => {
    if (data === null || data === undefined) return data;
    if (data instanceof Date || data instanceof Timestamp) return data;
    if (Array.isArray(data)) return data.map(v => sanitizeForFirestore(v));
    if (typeof data === 'object') {
        const sanitized: any = {};
        for (const key in data) {
            if (Object.prototype.hasOwnProperty.call(data, key) && data[key] !== undefined) {
                sanitized[key] = sanitizeForFirestore(data[key]);
            }
        }
        return sanitized;
    }
    return data;
};

// Helper to convert Firestore types to our types
export const convertDoc = <T extends { id: string }>(doc: any): T => {
    const data = doc.data();
    const converted = convertFirestoreData(data);
    return {
        ...converted,
        id: doc.id,
    } as T;
};

export const subscribeToCollection = <T extends { id: string }>(
    collectionName: string,
    callback: (data: T[]) => void,
    orderField?: string
) => {
    let q = collection(db, collectionName) as any;
    if (orderField) {
        q = query(q, orderBy(orderField, 'desc'));
    }
    return onSnapshot(q, (snapshot: any) => {
        callback(snapshot.docs.map(convertDoc));
    });
};

export const addItem = async (collectionName: string, data: any) => {
    return await addDoc(collection(db, collectionName), sanitizeForFirestore({
        ...data,
        createdAt: Timestamp.now()
    }));
};

export const updateItem = async (collectionName: string, id: string, data: any) => {
    return await updateDoc(doc(db, collectionName, id), sanitizeForFirestore(data));
};

export const setItem = async (collectionName: string, id: string, data: any, options = { merge: true }) => {
    return await setDoc(doc(db, collectionName, id), sanitizeForFirestore(data), options);
};

export const deleteItem = async (collectionName: string, id: string) => {
    return await deleteDoc(doc(db, collectionName, id));
};

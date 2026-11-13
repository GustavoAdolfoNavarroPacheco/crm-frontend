import { collection, getDocs, query, where } from 'firebase/firestore';
import { db } from '@/firebase';
import { convertDoc } from '@/services/firebaseService';

/**
 * Todos los registros de una colección que pertenecen a un aliado. Lo usan el Líder (y el acceso total) al reasignar un aliado, para
 * actualizar la visibilidad de sus contactos e interacciones, y al eliminarlo, para comprobar que no deja hijos huérfanos. Está aparte de
 * las tiendas para poder sustituirlo en las pruebas.
 */
export async function leerPorAliado<T extends { id: string }>(coleccion: string, aliadoId: string): Promise<T[]> {
  const snap = await getDocs(query(collection(db, coleccion), where('aliadoId', '==', aliadoId)));
  return snap.docs.map((d) => convertDoc<T>(d));
}

/** Todos los registros de una colección que pertenecen a un proyecto (sus actividades). Lo usa el Líder al reasignar o eliminar un proyecto. */
export async function leerPorProyecto<T extends { id: string }>(coleccion: string, proyectoId: string): Promise<T[]> {
  const snap = await getDocs(query(collection(db, coleccion), where('proyectoId', '==', proyectoId)));
  return snap.docs.map((d) => convertDoc<T>(d));
}

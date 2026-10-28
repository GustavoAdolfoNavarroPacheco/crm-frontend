// ¿La empresa ya tiene un Cliente formal? «Listo para vinculación» lo exige: la pantalla lo avisa, y el store lo vuelve a comprobar aquí para que
// ninguna otra vía lo salte (G-08). Formal = un documento de `clientes` de la empresa con el RUT y la Cámara de Comercio adjuntos (G-10).
import { collection, getDocs, query, where } from 'firebase/firestore';
import { db } from '@/firebase';
import { clienteEsFormal } from '../reglas/requisitos';

export async function empresaTieneClienteFormal(empresaId: string): Promise<boolean> {
  if (!empresaId) return false;
  const snap = await getDocs(query(collection(db, 'clientes'), where('empresaId', '==', empresaId)));
  return snap.docs.some((d) => clienteEsFormal(d.data()));
}

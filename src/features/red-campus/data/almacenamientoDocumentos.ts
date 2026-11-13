import { deleteObject, getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { storage } from '@/firebase';

// Los archivos de los documentos de Red Campus. Está aparte de documentosStore para poder sustituirlo en las pruebas, como consultasRedCampus.
// Storage comprueba en cada llamada que la persona pueda subir, leer o borrar esa ruta (storage.rules, `red-campus/documentos`).

/** Sube el archivo a `ruta`. */
export async function subirArchivo(ruta: string, archivo: Blob): Promise<void> {
  await uploadBytes(ref(storage, ruta), archivo);
}

/** Borra el archivo de `ruta`. */
export async function borrarArchivo(ruta: string): Promise<void> {
  await deleteObject(ref(storage, ruta));
}

/** Dirección para abrir el archivo. Se pide al abrirlo (no se guarda): así Storage comprueba entonces que la persona sigue pudiendo leerlo. */
export function urlDeArchivo(ruta: string): Promise<string> {
  return getDownloadURL(ref(storage, ruta));
}

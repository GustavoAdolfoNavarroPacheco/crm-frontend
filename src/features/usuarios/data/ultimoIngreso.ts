// Último ingreso: la propia persona marca, con la hora del SERVIDOR, el momento en que entró al CRM. Las reglas de Firestore solo dejan
// escribir ese campo y solo en el documento de quien entra (esCambioSoloUltimoIngreso), así que nadie puede inventar ni cambiar el de otra.
// Se marca una vez por sesión del navegador: recargar la página no cuenta como un ingreso nuevo.
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { db } from '@/firebase';

const CLAVE = 'crm:ultimo-ingreso:';

/** Dónde se recuerda que esta sesión ya marcó su ingreso. */
export interface AlmacenSesion {
  getItem(clave: string): string | null;
  setItem(clave: string, valor: string): void;
  removeItem(clave: string): void;
}

const escribirUltimoIngreso = (correo: string) => updateDoc(doc(db, 'allowed_users', correo), { ultimoIngreso: serverTimestamp() });

/** El almacén de la sesión del navegador, o `null` si no está disponible (ventana privada, datos de sitio bloqueados). */
function almacenDeSesion(): AlmacenSesion | null {
  try {
    return window.sessionStorage;
  } catch {
    // Sin almacenamiento no se puede recordar la sesión: se marca el ingreso en cada carga, que es lo seguro.
    return null;
  }
}

/**
 * Marca el último ingreso de `correo` si esta sesión aún no lo hizo. Devuelve `true` si escribió. Si la escritura falla, la sesión
 * queda sin marcar para que el siguiente intento lo reintente, y el error se propaga a quien llama.
 */
export async function registrarUltimoIngreso(
  correo: string,
  escribir: (correo: string) => Promise<unknown> = escribirUltimoIngreso,
  almacen: AlmacenSesion | null = almacenDeSesion(),
): Promise<boolean> {
  const clave = CLAVE + correo.toLowerCase();
  if (almacen?.getItem(clave)) return false;
  // Se marca ANTES de escribir: la propia escritura vuelve a disparar la escucha del documento, y sin esto entraría en bucle.
  almacen?.setItem(clave, '1');
  try {
    await escribir(correo.toLowerCase());
    return true;
  } catch (error) {
    almacen?.removeItem(clave);
    throw error;
  }
}

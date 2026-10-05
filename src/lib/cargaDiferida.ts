import { lazy, type ComponentType } from 'react';

const CLAVE_RECARGA = 'cargaDiferida:recargado';

/**
 * `React.lazy` para las páginas de cada ruta. Cada despliegue publica fragmentos nuevos con otro hash y borra los
 * anteriores: una pestaña que quedó abierta desde antes de publicar falla al pedir uno que ya no existe («Failed to
 * fetch dynamically imported module») y la pantalla se queda en blanco. En ese caso se recarga la página UNA vez
 * (para traer el `index.html` nuevo); si vuelve a fallar —p. ej. sin conexión— el error se propaga y no hay bucle.
 */
export async function importarConReintento<M>(importar: () => Promise<M>): Promise<M> {
  try {
    const modulo = await importar();
    sessionStorage.removeItem(CLAVE_RECARGA);
    return modulo;
  } catch (error) {
    if (sessionStorage.getItem(CLAVE_RECARGA) !== '1') {
      sessionStorage.setItem(CLAVE_RECARGA, '1');
      window.location.reload();
      // La página se está recargando: no se resuelve para que React no pinte un error pasajero.
      return new Promise<never>(() => {});
    }
    throw error;
  }
}

export function lazyConReintento<T extends ComponentType<object>>(importar: () => Promise<{ default: T }>) {
  return lazy(() => importarConReintento(importar));
}

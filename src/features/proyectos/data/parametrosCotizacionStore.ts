import { useEffect, useState } from 'react';
import { setItem, subscribeToDoc } from '@/services/firebaseService';
import {
  PARAMETROS_COTIZACION_POR_DEFECTO,
  combinarParametrosCotizacion,
  type ParametrosCotizacion,
} from './parametrosCotizacionData';

const COLLECTION = 'parametros_cotizacion';
/** Un único documento con los parámetros vigentes. */
const DOC_ID = 'vigente';

/**
 * Parámetros del Cotizador. Mientras no haya nada guardado —o si la lectura falla, p. ej. porque aún no se
 * desplegaron las reglas de esta colección— devuelve el respaldo (los valores que tenía el código), así el
 * cotizador siempre calcula. `guardados` indica si lo que se está usando viene de Firestore.
 */
export function useParametrosCotizacion(): { parametros: ParametrosCotizacion; guardados: boolean } {
  const [estado, setEstado] = useState<{ parametros: ParametrosCotizacion; guardados: boolean }>({
    parametros: PARAMETROS_COTIZACION_POR_DEFECTO,
    guardados: false,
  });

  useEffect(() => {
    return subscribeToDoc<{ id: string } & Partial<ParametrosCotizacion>>(
      COLLECTION,
      DOC_ID,
      (doc) => setEstado(doc ? { parametros: combinarParametrosCotizacion(doc), guardados: true } : { parametros: PARAMETROS_COTIZACION_POR_DEFECTO, guardados: false }),
      (error) => {
        console.warn('No se pudieron leer los parámetros de cotización; se usan los valores por defecto:', error.message);
        setEstado({ parametros: PARAMETROS_COTIZACION_POR_DEFECTO, guardados: false });
      },
    );
  }, []);

  return estado;
}

/** Guarda (reemplazando) los parámetros vigentes. Quién y cuándo lo hizo queda en el propio documento. */
export async function guardarParametrosCotizacion(parametros: ParametrosCotizacion, usuario: string): Promise<void> {
  await setItem(COLLECTION, DOC_ID, { ...parametros, actualizadoPor: usuario, actualizadoEn: new Date().toISOString() }, { merge: false });
}

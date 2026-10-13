// Suscripción a una colección de valores sensibles de Tech Leap (G-01). Ver coleccionesSensibles.ts y valoresSensibles.ts.
import { useMemo } from 'react';
import { useColeccionFirestore } from '@/hooks/useColeccionFirestore';
import { valoresComoMapa, type ValoresPorId } from './valoresSensibles';

/**
 * Valores de una colección sensible, en vivo. Con `habilitada = false` NO se suscribe (Firestore rechazaría la lectura)
 * y devuelve `null`, que `combinarValores` interpreta como «sin permiso».
 */
export function useValoresSensibles(coleccion: string, habilitada: boolean): ValoresPorId | null {
  const { datos } = useColeccionFirestore<{ id: string } & Record<string, unknown>>(coleccion, undefined, habilitada);
  return useMemo(() => (habilitada ? valoresComoMapa(datos) : null), [habilitada, datos]);
}

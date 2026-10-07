import { useEffect, useState } from 'react';
import { subscribeToCollection } from '@/services/firebaseService';

/**
 * Suscripción en tiempo real a una colección de Firestore, con su estado de carga. `cargando` pasa a `false` con la
 * primera respuesta, y también si Firestore rechaza la lectura: así el esqueleto no gira para siempre y la página
 * muestra lo que haya (una lista vacía, igual que antes).
 *
 * `habilitada` (default true): con `false` no se suscribe (la página no necesita esa colección) y `cargando` es `false`.
 */
export function useColeccionFirestore<T extends { id: string }>(coleccion: string, orden?: string, habilitada = true) {
  const [datos, setDatos] = useState<T[]>([]);
  const [cargando, setCargando] = useState(habilitada);

  useEffect(() => {
    if (!habilitada) {
      setCargando(false);
      return;
    }
    setCargando(true);
    return subscribeToCollection<T>(
      coleccion,
      (data) => {
        setDatos(data);
        setCargando(false);
      },
      orden,
      () => setCargando(false),
    );
  }, [coleccion, orden, habilitada]);

  return { datos, cargando: habilitada && cargando };
}

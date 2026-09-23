import { useCallback, useEffect, useState } from 'react';

/** Columnas contraídas de un tablero, recordadas por navegador. `porDefecto` aplica solo
 * mientras el usuario no haya cambiado nada (o si el almacenamiento no está disponible). */
export function usePipelineColapsadas(storageKey: string, porDefecto: readonly string[]) {
  const [colapsadas, setColapsadas] = useState<Set<string>>(() => {
    try {
      const guardado = localStorage.getItem(storageKey);
      if (guardado) {
        const lista: unknown = JSON.parse(guardado);
        if (Array.isArray(lista)) return new Set(lista.filter((x): x is string => typeof x === 'string'));
      }
    } catch {
      // Sin almacenamiento (modo privado, bloqueado): se usan los valores por defecto.
    }
    return new Set(porDefecto);
  });

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify([...colapsadas]));
    } catch {
      // Ídem: la preferencia simplemente no se recuerda entre visitas.
    }
  }, [storageKey, colapsadas]);

  const alternar = useCallback((etapa: string) => {
    setColapsadas((prev) => {
      const next = new Set(prev);
      if (next.has(etapa)) next.delete(etapa);
      else next.add(etapa);
      return next;
    });
  }, []);

  return { colapsadas, alternar };
}

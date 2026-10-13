import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  alternarColumnaOculta, leerPreferenciasTabla, preferenciasPorDefecto, sonPreferenciasPorDefecto,
  type DensidadTabla, type PreferenciasTabla,
} from '@/lib/preferenciasTabla';

export interface PreferenciasTablaControl {
  densidad: DensidadTabla;
  ocultas: Set<string>;
  cambiarDensidad: (densidad: DensidadTabla) => void;
  alternarColumna: (clave: string) => void;
  restablecer: () => void;
  esPorDefecto: boolean;
}

/**
 * Densidad y columnas visibles de una tabla, recordadas por navegador. `clave` es el nombre con el que se guarda y debe ser único por
 * tabla, con la forma «<área>:tabla:<nombre>» (p. ej. `empresas:tabla:lista`). `ocultasPorDefecto` son las columnas que arrancan ocultas
 * y a las que vuelve «Restablecer vista».
 */
export function usePreferenciasTabla(clave: string, ocultasPorDefecto: string[] = []): PreferenciasTablaControl {
  const [prefs, setPrefs] = useState<PreferenciasTabla>(() => {
    try {
      return leerPreferenciasTabla(localStorage.getItem(clave), ocultasPorDefecto);
    } catch {
      return preferenciasPorDefecto(ocultasPorDefecto);
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(clave, JSON.stringify(prefs));
    } catch {
      // Sin almacenamiento: la vista simplemente no se recuerda entre visitas.
    }
  }, [clave, prefs]);

  const cambiarDensidad = useCallback((densidad: DensidadTabla) => setPrefs((p) => ({ ...p, densidad })), []);
  const alternarColumna = useCallback((c: string) => setPrefs((p) => ({ ...p, ocultas: alternarColumnaOculta(p.ocultas, c) })), []);
  // `ocultasPorDefecto` llega como literal nuevo en cada render; se compara por contenido, no por referencia.
  const defectoClave = ocultasPorDefecto.join('|');
  const restablecer = useCallback(() => setPrefs(preferenciasPorDefecto(defectoClave ? defectoClave.split('|') : [])), [defectoClave]);

  const ocultas = useMemo(() => new Set(prefs.ocultas), [prefs.ocultas]);
  return {
    densidad: prefs.densidad,
    ocultas,
    cambiarDensidad,
    alternarColumna,
    restablecer,
    esPorDefecto: sonPreferenciasPorDefecto(prefs, ocultasPorDefecto),
  };
}

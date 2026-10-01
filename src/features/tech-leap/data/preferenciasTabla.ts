// Preferencias de vista de las tablas de Tech Leap (densidad y columnas ocultas). Funciones puras
// para poder probar la lectura/escritura sin navegador; el hook que las guarda está en
// hooks/usePreferenciasTabla.ts.

export type DensidadTabla = 'comoda' | 'compacta';

export interface PreferenciasTabla {
  densidad: DensidadTabla;
  /** Claves de las columnas que la persona ocultó (la primera columna nunca se oculta). */
  ocultas: string[];
}

export function preferenciasPorDefecto(ocultasPorDefecto: string[] = []): PreferenciasTabla {
  return { densidad: 'comoda', ocultas: [...ocultasPorDefecto] };
}

/** Lee lo guardado con tolerancia total: un JSON roto o con otra forma vuelve a los valores por defecto. */
export function leerPreferenciasTabla(crudo: string | null, ocultasPorDefecto: string[] = []): PreferenciasTabla {
  const base = preferenciasPorDefecto(ocultasPorDefecto);
  if (!crudo) return base;
  try {
    const dato: unknown = JSON.parse(crudo);
    if (!dato || typeof dato !== 'object') return base;
    const { densidad, ocultas } = dato as Partial<PreferenciasTabla>;
    return {
      densidad: densidad === 'compacta' || densidad === 'comoda' ? densidad : base.densidad,
      ocultas: Array.isArray(ocultas) ? ocultas.filter((k): k is string => typeof k === 'string') : base.ocultas,
    };
  } catch {
    return base;
  }
}

export function alternarColumnaOculta(ocultas: string[], clave: string): string[] {
  return ocultas.includes(clave) ? ocultas.filter((k) => k !== clave) : [...ocultas, clave];
}

export function sonPreferenciasPorDefecto(prefs: PreferenciasTabla, ocultasPorDefecto: string[] = []): boolean {
  const a = [...prefs.ocultas].sort().join('|');
  const b = [...ocultasPorDefecto].sort().join('|');
  return prefs.densidad === 'comoda' && a === b;
}

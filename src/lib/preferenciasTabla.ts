// Preferencias de vista de las tablas (densidad y columnas ocultas): el botón «Vista» que llevan todas las tablas del CRM. Funciones puras
// para poder probar la lectura/escritura sin navegador; el hook que las guarda está en hooks/usePreferenciasTabla.ts y el menú, en
// components/shared/tabla/MenuVistaTabla.tsx.
import type { ColumnConfig } from '@/types';

export type DensidadTabla = 'comoda' | 'compacta';

export interface PreferenciasTabla {
  densidad: DensidadTabla;
  /** Claves de las columnas que la persona ocultó (la primera columna nunca se oculta). */
  ocultas: string[];
}

/** Relleno de la densidad compacta: más datos por pantalla sin llegar a las filas apretadas por defecto de ExcelTable. */
export const ESPACIADO_COMPACTO_VISTA = { celda: 'px-3 py-2', encabezado: 'h-11 px-3' };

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

/** Las columnas que se dibujan: todas menos las ocultas. La primera (la que identifica la fila) nunca se oculta. */
export function columnasVisibles<T>(columnas: ColumnConfig<T>[], ocultas: ReadonlySet<string>): ColumnConfig<T>[] {
  return columnas.filter((c, i) => i === 0 || !ocultas.has(String(c.key)));
}

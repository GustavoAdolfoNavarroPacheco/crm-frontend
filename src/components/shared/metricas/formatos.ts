/**
 * Formatos y utilidades de cálculo compartidos por todas las páginas de Métricas y Reportes —
 * antes cada página declaraba sus propios `Intl.NumberFormat` con criterios distintos (COP con
 * 0 decimales en una, compacto en otra, `toFixed` en otra).
 */

export const formatoEntero = new Intl.NumberFormat('es-CO');
export const formatoDecimal = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 1 });
export const formatoCOPCompacto = new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: 'COP',
  maximumFractionDigits: 1,
  notation: 'compact',
});
export const formatoCOP = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });

export const fmtEntero = (v: number) => formatoEntero.format(Math.round(v));
export const fmtCOP = (v: number) => formatoCOPCompacto.format(v);
export const fmtPct = (v: number) => `${formatoDecimal.format(v)}\u00a0%`;
export const fmtDias = (v: number) => `${formatoEntero.format(Math.round(v))} d`;

/** Porcentaje seguro (0 si el total es 0). */
export function pct(parte: number, todo: number): number {
  return todo > 0 ? (parte / todo) * 100 : 0;
}

/** Plural simple en español: `plural(3, 'empresa')` → "3 empresas". */
export function plural(n: number, singular: string, pluralForma = `${singular}s`): string {
  return `${formatoEntero.format(n)} ${n === 1 ? singular : pluralForma}`;
}

/** Cambio porcentual actual vs anterior; null cuando no hay base (anterior 0) para comparar. */
export function variacion(actual: number, anterior: number): number | null {
  if (anterior === 0) return actual === 0 ? 0 : null;
  return ((actual - anterior) / anterior) * 100;
}

export function mediana(valores: number[]): number {
  if (valores.length === 0) return 0;
  const orden = [...valores].sort((a, b) => a - b);
  const mitad = Math.floor(orden.length / 2);
  return orden.length % 2 ? orden[mitad] : (orden[mitad - 1] + orden[mitad]) / 2;
}

export function promedio(valores: number[]): number | null {
  return valores.length > 0 ? valores.reduce((a, v) => a + v, 0) / valores.length : null;
}

/** Cuenta ocurrencias por clave → `{ etiqueta, valor }[]` (sin ordenar). */
export function contarPor<T>(lista: T[], clave: (item: T) => string): { etiqueta: string; valor: number }[] {
  const conteo = new Map<string, number>();
  for (const item of lista) {
    const k = clave(item);
    conteo.set(k, (conteo.get(k) ?? 0) + 1);
  }
  return [...conteo].map(([etiqueta, valor]) => ({ etiqueta, valor }));
}

// ───────────────────────── Períodos ─────────────────────────

/** Rango de fechas en formato `yyyy-mm-dd`; cadena vacía = sin límite en ese extremo. */
export interface RangoFechas {
  desde: string;
  hasta: string;
}

export const RANGO_VACIO: RangoFechas = { desde: '', hasta: '' };

export function fechaISO(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** `yyyy-mm-dd` → Date local a medianoche (new Date('yyyy-mm-dd') lo interpreta en UTC). */
export function parseISOFecha(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function dentroDeRango(fecha: string | Date | undefined | null, rango: RangoFechas): boolean {
  if (!rango.desde && !rango.hasta) return true;
  if (!fecha) return false;
  const f = fecha instanceof Date ? fecha : new Date(fecha);
  if (Number.isNaN(f.getTime())) return false;
  if (rango.desde && f < parseISOFecha(rango.desde)) return false;
  if (rango.hasta) {
    const fin = parseISOFecha(rango.hasta);
    fin.setHours(23, 59, 59, 999);
    if (f > fin) return false;
  }
  return true;
}

/**
 * Ventana inmediatamente anterior y de la misma duración (p. ej. 1–30 jun → 2–31 may). Solo
 * existe con ambos extremos definidos: con un rango abierto no hay "período anterior" honesto.
 */
export function rangoAnterior(rango: RangoFechas): RangoFechas | null {
  if (!rango.desde || !rango.hasta) return null;
  const desde = parseISOFecha(rango.desde);
  const hasta = parseISOFecha(rango.hasta);
  const dias = Math.round((hasta.getTime() - desde.getTime()) / 86_400_000) + 1;
  const hastaPrev = new Date(desde);
  hastaPrev.setDate(hastaPrev.getDate() - 1);
  const desdePrev = new Date(hastaPrev);
  desdePrev.setDate(desdePrev.getDate() - (dias - 1));
  return { desde: fechaISO(desdePrev), hasta: fechaISO(hastaPrev) };
}

const formatoFechaCorta = new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'short' });
const formatoFechaLarga = new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'short', year: 'numeric' });

export function describirRango(rango: RangoFechas): string {
  const { desde, hasta } = rango;
  if (!desde && !hasta) return 'Todo el período';
  if (desde && !hasta) return `Desde ${formatoFechaLarga.format(parseISOFecha(desde))}`;
  if (!desde && hasta) return `Hasta ${formatoFechaLarga.format(parseISOFecha(hasta))}`;
  const d = parseISOFecha(desde);
  const h = parseISOFecha(hasta);
  return d.getFullYear() === h.getFullYear()
    ? `${formatoFechaCorta.format(d)} – ${formatoFechaLarga.format(h)}`
    : `${formatoFechaLarga.format(d)} – ${formatoFechaLarga.format(h)}`;
}

/**
 * Utilidades para que una tarjeta o una lista se ADAPTE al alto que realmente tiene (en vez de empujar la página y obligar
 * a hacer scroll). Son funciones puras: el alto lo mide `useAltoElemento`.
 *
 * Convención: un alto `0` significa «todavía sin medir»; en ese caso se muestra todo (nunca se oculta algo por no saber).
 */

interface ParametrosFilas {
  /** Alto disponible para la lista (px). */
  alto: number;
  total: number;
  /** Alto de cada fila (px). */
  altoFila: number;
  /** Espacio entre filas (px). */
  hueco?: number;
  /** Alto del aviso «+N más» que se reserva cuando no caben todas (px). */
  altoAviso?: number;
}

/** Cuántas filas caben. Si no caben todas, reserva sitio para el aviso «+N más» y siempre deja al menos una. */
export function filasVisibles({ alto, total, altoFila, hueco = 0, altoAviso = 0 }: ParametrosFilas): number {
  if (total <= 0) return 0;
  if (alto <= 0) return total;
  const caben = (n: number, reservado: number) => n * altoFila + Math.max(0, n - 1) * hueco + reservado <= alto;
  if (caben(total, 0)) return total;
  let n = total - 1;
  while (n > 1 && !caben(n, altoAviso + hueco)) n -= 1;
  return Math.max(1, n);
}

export type Densidad = 'amplia' | 'media' | 'compacta';

/** Nivel de detalle según el alto: por encima de `amplia` se muestra todo; por debajo de `media`, solo lo esencial. */
export function densidadPorAlto(alto: number, umbrales: { amplia: number; media: number }): Densidad {
  if (alto <= 0) return 'amplia';
  if (alto >= umbrales.amplia) return 'amplia';
  if (alto >= umbrales.media) return 'media';
  return 'compacta';
}

/** Lado de un indicador circular que cabe en `alto` px (acotado entre `min` y `max`). */
export function tamanoAnillo(alto: number, min = 56, max = 104): number {
  if (alto <= 0) return max;
  return Math.max(min, Math.min(max, Math.floor(alto)));
}

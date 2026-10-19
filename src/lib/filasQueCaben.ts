// Paginación que se adapta a la pantalla: en vez de un número fijo de filas por página, se cuentan las filas de ALTO FIJO que caben en el espacio
// disponible, para que la tabla se vea completa sin barra de desplazamiento en cualquier dispositivo. Funciones puras; el hook que mide el
// espacio vive en hooks/useFilasQueCaben.ts.

export interface MedidasDeFilas {
  /** Alto del espacio donde se dibuja la tabla (encabezado y filas), en px. Cero o menos significa «no se pudo medir». */
  alturaDisponible: number;
  /** Alto del encabezado de la tabla, en px. */
  alturaEncabezado: number;
  /** Alto de cada fila, en px (todas iguales: por eso la cuenta es exacta). */
  alturaFila: number;
  /** Mínimo de filas aunque la pantalla sea muy baja (por debajo de esto la tabla desplaza). */
  minimo?: number;
  /** Máximo de filas por página, para no dibujar cientos en una pantalla enorme. */
  maximo?: number;
  /** Filas cuando no se puede medir (primera pintura, pruebas, pestaña oculta). */
  porDefecto?: number;
}

export const FILAS_MINIMAS = 3;
export const FILAS_MAXIMAS = 100;
export const FILAS_POR_DEFECTO = 10;

/** Cuántas filas completas caben en el espacio disponible (sin contar el encabezado), entre el mínimo y el máximo. */
export function calcularFilasQueCaben({
  alturaDisponible, alturaEncabezado, alturaFila, minimo = FILAS_MINIMAS, maximo = FILAS_MAXIMAS, porDefecto = FILAS_POR_DEFECTO,
}: MedidasDeFilas): number {
  const medible = Number.isFinite(alturaDisponible) && alturaDisponible > 0 && Number.isFinite(alturaFila) && alturaFila > 0;
  if (!medible) return Math.min(maximo, Math.max(minimo, porDefecto));
  const enteras = Math.floor((alturaDisponible - Math.max(0, alturaEncabezado)) / alturaFila);
  return Math.min(maximo, Math.max(minimo, enteras));
}

export interface PaginaCalculada {
  /** Página actual (desde 1). */
  pagina: number;
  totalPaginas: number;
  /** Posición (desde 0) de la primera fila de la página. */
  desde: number;
  /** Posición (desde 0, exclusiva) de la última fila de la página. */
  hasta: number;
}

/**
 * La página que contiene la fila `primeraFila` cuando caben `filasPorPagina`. Se parte de la POSICIÓN de una fila y no de un número de página:
 * si la ventana cambia de tamaño (y con ella las filas que caben), la fila que se estaba viendo sigue en pantalla en vez de saltar a otra parte.
 */
export function paginar(total: number, filasPorPagina: number, primeraFila: number): PaginaCalculada {
  const tamano = Math.max(1, Math.floor(filasPorPagina));
  const totalPaginas = Math.max(1, Math.ceil(total / tamano));
  const ultima = Math.max(0, total - 1);
  const pagina = Math.min(totalPaginas, Math.floor(Math.min(Math.max(0, primeraFila), ultima) / tamano) + 1);
  const desde = (pagina - 1) * tamano;
  return { pagina, totalPaginas, desde, hasta: Math.min(total, desde + tamano) };
}

/** Posición de la primera fila de la página `pagina` (desde 1). */
export const primeraFilaDePagina = (pagina: number, filasPorPagina: number): number => (Math.max(1, Math.floor(pagina)) - 1) * Math.max(1, Math.floor(filasPorPagina));

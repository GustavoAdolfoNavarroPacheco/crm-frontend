import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { FILAS_POR_DEFECTO, calcularFilasQueCaben, paginar, primeraFilaDePagina, type PaginaCalculada } from '@/lib/filasQueCaben';

interface Opciones {
  /** Alto de cada fila, en px (fijo). */
  alturaFila: number;
  /** Alto del encabezado de la tabla, en px. */
  alturaEncabezado: number;
  /** Cuántas filas hay en total (después de filtrar). */
  total: number;
}

export interface PaginacionAjustada extends PaginaCalculada {
  /** Va en el contenedor que ocupa el espacio de la tabla: se mide su alto. Debe tener un alto propio (flex-1 min-h-0), no el del contenido. */
  contenedor: (nodo: HTMLDivElement | null) => void;
  /** Filas que caben por página con el espacio actual. */
  filasPorPagina: number;
  irAPagina: (pagina: number) => void;
  /** Vuelve a la primera página (al cambiar un filtro o el orden). */
  reiniciar: () => void;
}

/**
 * Pagina una tabla de filas de alto fijo según el espacio que realmente tiene: mide su contenedor con un ResizeObserver y calcula cuántas
 * filas completas caben, de modo que se vea sin barra de desplazamiento en cualquier pantalla. Cambiar la densidad (filas más bajas) o el
 * tamaño de la ventana recalcula al instante y conserva la fila que se estaba viendo.
 */
export function useFilasQueCaben({ alturaFila, alturaEncabezado, total }: Opciones): PaginacionAjustada {
  const [nodo, setNodo] = useState<HTMLDivElement | null>(null);
  const [alturaDisponible, setAlturaDisponible] = useState(0);
  const [primeraFila, setPrimeraFila] = useState(0);
  const ultimaAltura = useRef(0);

  useLayoutEffect(() => {
    if (!nodo) return undefined;
    const medir = (alto: number) => {
      // Redondeado: el alto fraccionario de un contenedor flexible oscila por décimas y provocaría recálculos sin cambio real.
      const entero = Math.floor(alto);
      if (entero === ultimaAltura.current) return;
      ultimaAltura.current = entero;
      setAlturaDisponible(entero);
    };
    medir(nodo.clientHeight);
    if (typeof ResizeObserver === 'undefined') return undefined;
    const observador = new ResizeObserver((entradas) => {
      for (const entrada of entradas) medir(entrada.contentRect.height);
    });
    observador.observe(nodo);
    return () => observador.disconnect();
  }, [nodo]);

  const filasPorPagina = useMemo(
    () => calcularFilasQueCaben({ alturaDisponible, alturaEncabezado, alturaFila, porDefecto: FILAS_POR_DEFECTO }),
    [alturaDisponible, alturaEncabezado, alturaFila],
  );
  const pagina = useMemo(() => paginar(total, filasPorPagina, primeraFila), [total, filasPorPagina, primeraFila]);

  // Si la lista se acorta o el tamaño cambia, la posición guardada se alinea con la página que realmente se muestra.
  useEffect(() => {
    if (pagina.desde !== primeraFila && primeraFila > 0) setPrimeraFila(pagina.desde);
  }, [pagina.desde, primeraFila]);

  const irAPagina = useCallback((numero: number) => setPrimeraFila(primeraFilaDePagina(numero, filasPorPagina)), [filasPorPagina]);
  const reiniciar = useCallback(() => setPrimeraFila(0), []);

  return { ...pagina, contenedor: setNodo, filasPorPagina, irAPagina, reiniciar };
}

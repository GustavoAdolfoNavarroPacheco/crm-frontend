import { useLayoutEffect, useRef, useState } from 'react';

/**
 * Alto actual (px) de un elemento, actualizado cuando cambia su tamaño. Sirve para que una tarjeta decida cuánto detalle
 * mostrar según el espacio que realmente tiene (ver `lib/ajusteAlto.ts`). Devuelve 0 hasta la primera medición.
 *
 * Úsalo sobre un elemento cuyo alto lo fije el diseño (flex-1 / celda de grid con `min-h-0`), no su contenido: si dependiera
 * del contenido, ocultar o mostrar cosas lo haría cambiar de tamaño y volver a medirse.
 */
export function useAltoElemento<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [alto, setAlto] = useState(0);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const medir = () => setAlto(Math.round(el.getBoundingClientRect().height));
    medir();
    const observador = new ResizeObserver(medir);
    observador.observe(el);
    return () => observador.disconnect();
  }, []);

  return [ref, alto] as const;
}

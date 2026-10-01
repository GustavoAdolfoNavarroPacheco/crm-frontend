import { useEffect, useRef } from 'react';
import Lenis from 'lenis';

/**
 * Scroll suave (inercia) para un contenedor con su propio `overflow-y-auto` (MainLayout,
 * el nav del sidebar, etc.) en vez de `window`/`document`, porque en este layout el scroll
 * real siempre ocurre dentro de un contenedor acotado, nunca en el body.
 * `contentRef` es opcional: Lenis mide el alto real vía `wrapper.scrollHeight` (no el de
 * `content`, que solo dispara el recálculo al cambiar de tamaño), así que si no se ata a un
 * hijo específico usa el propio wrapper — válido cuando el wrapper tiene varios hijos directos
 * (p. ej. el footer del sidebar) y no hay un único nodo que envuelva todo el contenido.
 * `allowNestedScroll` deja que las áreas con su propio scroll interno (tablas con
 * `custom-scrollbar`, el kanban de Tech Leap, diálogos) sigan funcionando con scroll
 * nativo en vez de que Lenis las capture. `eventsTarget` scoped al wrapper evita que
 * Lenis escuche wheel/touch fuera de él (diálogos y popovers de Radix se renderizan
 * en un portal fuera de este árbol, así que ya quedan excluidos).
 */
export function useSmoothScroll<W extends HTMLElement, C extends HTMLElement = W>() {
  const wrapperRef = useRef<W>(null);
  const contentRef = useRef<C>(null);
  /** Instancia viva de Lenis, para desplazamientos programáticos suaves (`lenisRef.current?.scrollTo`). */
  const lenisRef = useRef<Lenis | null>(null);

  useEffect(() => {
    const wrapper = wrapperRef.current;
    if (!wrapper) return;
    const content = contentRef.current ?? wrapper;

    const lenis = new Lenis({
      wrapper,
      content,
      eventsTarget: wrapper,
      autoRaf: true,
      allowNestedScroll: true,
    });
    lenisRef.current = lenis;

    return () => {
      lenis.destroy();
      lenisRef.current = null;
    };
  }, []);

  return { wrapperRef, contentRef, lenisRef };
}

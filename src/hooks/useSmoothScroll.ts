import { useEffect, useRef } from 'react';
import Lenis from 'lenis';

/**
 * Scroll suave (inercia) para el contenedor principal de contenido de MainLayout.
 * Se ata a `wrapperRef`/`contentRef` (el div `overflow-y-auto` y su hijo directo) en
 * vez de a `window`/`document`, porque el layout real hace scroll ahí (ver MainLayout).
 * `allowNestedScroll` deja que las áreas con su propio scroll interno (tablas con
 * `custom-scrollbar`, el kanban de Tech Leap, diálogos) sigan funcionando con scroll
 * nativo en vez de que Lenis las capture. `eventsTarget` scoped al wrapper evita que
 * Lenis escuche wheel/touch fuera de él (diálogos y popovers de Radix se renderizan
 * en un portal fuera de este árbol, así que ya quedan excluidos).
 */
export function useSmoothScroll<W extends HTMLElement, C extends HTMLElement>() {
  const wrapperRef = useRef<W>(null);
  const contentRef = useRef<C>(null);

  useEffect(() => {
    const wrapper = wrapperRef.current;
    const content = contentRef.current;
    if (!wrapper || !content) return;

    const lenis = new Lenis({
      wrapper,
      content,
      eventsTarget: wrapper,
      autoRaf: true,
      allowNestedScroll: true,
    });

    return () => {
      lenis.destroy();
    };
  }, []);

  return { wrapperRef, contentRef };
}

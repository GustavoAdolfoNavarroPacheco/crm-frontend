import { useEffect, useRef, useState } from 'react';

/** Barra de scroll horizontal "espejo": se ubica justo encima de las columnas (debajo de la
 * fila de filtros/acciones) y su `scrollLeft` se sincroniza en ambas direcciones con el
 * tablero real (moverla mueve el tablero, y viceversa — hacer scroll con la rueda o arrastrar
 * las columnas también la mueve a ella). El tablero de abajo debe ocultar su scrollbar nativa
 * (clase `scrollbar-hide`) para que esta sea la única visible: antes convivían dos barras y la
 * de aquí arriba, sin alto propio, no tenía área realmente arrastrable con el mouse (issue real
 * reportado en Tech Leap). Necesita alto explícito + una clase de scrollbar prominente (p. ej.
 * `tech-leap-kanban-scrollbar`) para que el navegador le reserve espacio y dibuje un thumb
 * agarrable, no solo colapsar a 0px. Extraído de TechLeapPipelineKanban para reutilizarse en
 * cualquier tablero Kanban con scroll horizontal (ver HubuxPipelineKanban). */
export function KanbanTopScrollbar({
  targetRef,
  scrollbarClassName = 'tech-leap-kanban-scrollbar',
}: {
  targetRef: React.RefObject<HTMLDivElement>;
  /** Clase que da el estilo prominente a la scrollbar nativa de este div espejo. */
  scrollbarClassName?: string;
}) {
  const topRef = useRef<HTMLDivElement>(null);
  const [scrollWidth, setScrollWidth] = useState(0);
  const [clientWidth, setClientWidth] = useState(0);
  const syncingRef = useRef<'top' | 'board' | null>(null);

  useEffect(() => {
    const target = targetRef.current;
    if (!target) return;
    const update = () => {
      setScrollWidth(target.scrollWidth);
      setClientWidth(target.clientWidth);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(target);
    return () => ro.disconnect();
  }, [targetRef]);

  useEffect(() => {
    const top = topRef.current;
    const target = targetRef.current;
    if (!top || !target) return;

    const onTopScroll = () => {
      if (syncingRef.current === 'board') return;
      syncingRef.current = 'top';
      target.scrollLeft = top.scrollLeft;
      requestAnimationFrame(() => { syncingRef.current = null; });
    };
    const onBoardScroll = () => {
      if (syncingRef.current === 'top') return;
      syncingRef.current = 'board';
      top.scrollLeft = target.scrollLeft;
      requestAnimationFrame(() => { syncingRef.current = null; });
    };

    top.addEventListener('scroll', onTopScroll);
    target.addEventListener('scroll', onBoardScroll);
    return () => {
      top.removeEventListener('scroll', onTopScroll);
      target.removeEventListener('scroll', onBoardScroll);
    };
    // `scrollWidth` en las dependencias (no solo `targetRef`, que nunca cambia de identidad):
    // esta barra solo se monta en el DOM cuando `scrollWidth > clientWidth` (ver el `return
    // null` más abajo). En el primer render ambos valen 0 y el componente no renderiza nada
    // — `topRef.current` es `null` en ese momento — así que sin este re-disparo, los listeners
    // quedaban enganchados a un nodo que nunca llegó a existir y la barra no reaccionaba a
    // ningún scroll ni arrastre (bug real, encontrado al probar el drag manualmente).
  }, [targetRef, scrollWidth]);

  if (scrollWidth <= clientWidth) return null;

  return (
    <div ref={topRef} className={`${scrollbarClassName} h-[18px] overflow-x-auto overflow-y-hidden mb-1 [scrollbar-gutter:stable]`}>
      <div style={{ width: scrollWidth, height: 1 }} />
    </div>
  );
}

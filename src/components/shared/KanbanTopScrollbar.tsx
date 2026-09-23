import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';

/** Barra de scroll horizontal "espejo": se ubica justo encima de las columnas (debajo de la
 * fila de filtros/acciones) y su `scrollLeft` se sincroniza en ambas direcciones con el
 * tablero real (moverla mueve el tablero, y viceversa — hacer scroll con la rueda o arrastrar
 * las columnas también la mueve a ella). El tablero de abajo debe ocultar su scrollbar nativa
 * (clase `scrollbar-hide`) para que esta sea la única visible. Necesita alto explícito + una
 * clase de scrollbar prominente (p. ej. `tech-leap-kanban-scrollbar`) para que el navegador le
 * reserve espacio y dibuje un thumb agarrable.
 *
 * Reglas que evitan que la barra y el tablero se desincronicen:
 *  - Se mide también cuando cambia el CONTENIDO del tablero (columnas que se contraen, se
 *    expanden o animan su ancho), no solo el tablero: contraer una columna no cambia el
 *    tamaño del tablero, solo su `scrollWidth`.
 *  - El recorrido de la barra es idéntico al del tablero (ancho del espaciador = recorrido del
 *    tablero + ancho visible de la barra), aunque ambos no midan exactamente lo mismo.
 *  - La sincronización compara posiciones en vez de usar banderas: asignar el mismo
 *    `scrollLeft` no dispara otro evento, así que no hay rebotes entre ambos.
 *  - Siempre montada: cuando ya no hay desborde se pliega (alto 0) en vez de desmontarse, así
 *    los listeners nunca quedan colgados de un nodo que no existe. */
export function KanbanTopScrollbar({
  targetRef,
  scrollbarClassName = 'tech-leap-kanban-scrollbar',
}: {
  targetRef: React.RefObject<HTMLDivElement>;
  /** Clase que da el estilo prominente a la scrollbar nativa de este div espejo. */
  scrollbarClassName?: string;
}) {
  const topRef = useRef<HTMLDivElement>(null);
  const [recorrido, setRecorrido] = useState(0);
  const [anchoVisible, setAnchoVisible] = useState(0);

  useEffect(() => {
    const target = targetRef.current;
    const top = topRef.current;
    if (!target || !top) return;

    const medir = () => {
      setRecorrido(Math.max(0, target.scrollWidth - target.clientWidth));
      setAnchoVisible(top.clientWidth);
    };

    const resizeObserver = new ResizeObserver(medir);
    const observarTodo = () => {
      resizeObserver.disconnect();
      resizeObserver.observe(target);
      resizeObserver.observe(top);
      for (const hijo of Array.from(target.children)) resizeObserver.observe(hijo);
      medir();
    };
    observarTodo();
    // Columnas que aparecen/desaparecen (p. ej. otra área o datos que cambian) también cuentan.
    const mutationObserver = new MutationObserver(observarTodo);
    mutationObserver.observe(target, { childList: true });

    return () => {
      resizeObserver.disconnect();
      mutationObserver.disconnect();
    };
  }, [targetRef]);

  useEffect(() => {
    const top = topRef.current;
    const target = targetRef.current;
    if (!top || !target) return;

    const desdeBarra = () => {
      if (Math.abs(target.scrollLeft - top.scrollLeft) > 1) target.scrollLeft = top.scrollLeft;
    };
    const desdeTablero = () => {
      if (Math.abs(top.scrollLeft - target.scrollLeft) > 1) top.scrollLeft = target.scrollLeft;
    };

    top.addEventListener('scroll', desdeBarra, { passive: true });
    target.addEventListener('scroll', desdeTablero, { passive: true });
    return () => {
      top.removeEventListener('scroll', desdeBarra);
      target.removeEventListener('scroll', desdeTablero);
    };
  }, [targetRef]);

  // Al cambiar el recorrido (p. ej. al contraer una columna con el tablero desplazado) el
  // navegador recorta el scrollLeft del tablero; la barra se alinea con él.
  useEffect(() => {
    const top = topRef.current;
    const target = targetRef.current;
    if (top && target && Math.abs(top.scrollLeft - target.scrollLeft) > 1) top.scrollLeft = target.scrollLeft;
  }, [recorrido, targetRef]);

  const hayDesborde = recorrido > 1;

  return (
    <div
      ref={topRef}
      aria-hidden={!hayDesborde}
      className={cn(
        scrollbarClassName,
        'overflow-x-auto overflow-y-hidden transition-[height,margin,opacity] duration-300 motion-reduce:transition-none',
        hayDesborde ? 'mb-1 h-[18px] opacity-100' : 'pointer-events-none mb-0 h-0 opacity-0',
      )}
    >
      <div style={{ width: anchoVisible + recorrido, height: 1 }} />
    </div>
  );
}

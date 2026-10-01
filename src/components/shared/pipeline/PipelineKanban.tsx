import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useDroppable } from '@dnd-kit/core';
import { FoldHorizontal, UnfoldHorizontal } from 'lucide-react';
import { KanbanTopScrollbar } from '@/components/shared/KanbanTopScrollbar';
import { cn } from '@/lib/utils';

/**
 * Piezas compartidas de los tableros de Oportunidades (IA Academy, Tech Leap, Hubux). Objetivo:
 * que el tablero quepa a lo ancho sin scroll horizontal.
 *  - Columnas fluidas: se reparten el ancho disponible (mínimo 200px) en vez de un ancho fijo.
 *  - Columnas contraíbles: cualquier columna se reduce a una franja vertical de 56px que sigue
 *    aceptando tarjetas al soltar. La preferencia se recuerda por área (localStorage).
 *  - Las etapas de cierre (Perdida, Pausada, Cancelado...) arrancan contraídas por defecto.
 *  - Al arrastrar una oportunidad sobre una columna contraída, esta se abre mientras la tarjeta
 *    siga encima y se vuelve a contraer al salir (o al soltar): la preferencia no cambia.
 *    Requiere `colisionPipeline` y `medicionPipeline` en el DndContext (ver pipelineDnd.ts).
 * Si aun así no cabe (pantallas pequeñas con muchas columnas abiertas), el tablero conserva su
 * scroll horizontal como respaldo, con la barra superior de KanbanTopScrollbar.
 */

/** Contenedor horizontal del tablero. `contain: inline-size` hace que el ancho de las columnas no
 * cuente para el ancho intrínseco de la página: las páginas de Oportunidades llevan `min-w-fit`
 * (para que la vista Lista se ensanche con tablas anchas) y, sin esto, el tablero también la
 * ensanchaba y el desborde pasaba a ser de la página entera en vez de quedarse aquí dentro,
 * con su barra de scroll superior. */
export function PipelineTablero({ children }: { children: ReactNode }) {
  const boardRef = useRef<HTMLDivElement>(null);
  return (
    <div className="min-w-0 [contain:inline-size]">
      <KanbanTopScrollbar targetRef={boardRef} />
      <div ref={boardRef} className="scrollbar-hide flex items-stretch gap-3 overflow-x-auto pb-4 pt-1">
        {children}
      </div>
    </div>
  );
}

export interface PipelineEstiloEtapa {
  bg: string;
  border: string;
  text: string;
}

interface PipelineColumnaProps {
  /** Id de la zona de soltar de dnd-kit: la etapa. */
  etapa: string;
  cantidad: number;
  /** Total de la columna ya formateado (p. ej. "$ 12.000.000"). */
  /** Total en dinero de la columna; se omite si quien mira no tiene permiso para ver valores. */
  total?: string;
  estilo: PipelineEstiloEtapa;
  colapsada: boolean;
  onAlternar: () => void;
  /** Hay una tarjeta arrastrándose en el tablero. */
  arrastrando?: boolean;
  /** La columna no acepta la tarjeta que se arrastra (reglas de transición de Hubux). */
  deshabilitada?: boolean;
  /** Alto mínimo del área de tarjetas, para que las columnas vacías sigan siendo un buen destino. */
  altoMinimo?: string;
  /** false = la columna siempre está abierta: sin botón de contraer ni franja vertical (Tech Leap resume sus etapas de cierre aparte). */
  contraible?: boolean;
  children: ReactNode;
}

export function PipelineColumna({
  etapa,
  cantidad,
  total,
  estilo,
  colapsada,
  onAlternar,
  arrastrando = false,
  deshabilitada = false,
  altoMinimo = 'min-h-[400px]',
  contraible = true,
  children,
}: PipelineColumnaProps) {
  const { setNodeRef, isOver } = useDroppable({ id: etapa, disabled: deshabilitada });
  const atenuada = deshabilitada && arrastrando;
  const contenidoRef = useRef<HTMLDivElement>(null);
  const botonContraerRef = useRef<HTMLButtonElement>(null);
  const botonExpandirRef = useRef<HTMLButtonElement>(null);
  const moverFoco = useRef(false);

  // Apertura temporal mientras se arrastra una oportunidad encima de la columna contraída. Una
  // pausa breve evita que se abra con solo cruzarla camino a otra columna; al salir (o al
  // soltar, que termina el arrastre) se cierra de inmediato. No toca la preferencia guardada.
  const [abiertaPorArrastre, setAbiertaPorArrastre] = useState(false);
  useEffect(() => {
    if (!(colapsada && arrastrando && isOver && !deshabilitada)) {
      setAbiertaPorArrastre(false);
      return;
    }
    const timer = setTimeout(() => setAbiertaPorArrastre(true), 150);
    return () => clearTimeout(timer);
  }, [colapsada, arrastrando, isOver, deshabilitada]);
  /** Estado VISUAL: contraída por preferencia y no abierta temporalmente por un arrastre. */
  const contraida = contraible && colapsada && !abiertaPorArrastre;

  // La capa que no se ve queda inerte: ni el foco con Tab ni los lectores de pantalla entran
  // en tarjetas ocultas (React 18 aún no tipa `inert`, por eso va por el DOM).
  useEffect(() => {
    const contenido = contenidoRef.current;
    const expandir = botonExpandirRef.current;
    if (contraida) contenido?.setAttribute('inert', '');
    else contenido?.removeAttribute('inert');
    if (contraida) expandir?.removeAttribute('inert');
    else expandir?.setAttribute('inert', '');
    // Quien alterna con el teclado sigue en el botón equivalente del nuevo estado.
    if (moverFoco.current) {
      moverFoco.current = false;
      (contraida ? expandir : botonContraerRef.current)?.focus({ preventScroll: true });
    }
  }, [contraida]);

  const alternar = () => {
    moverFoco.current = true;
    onAlternar();
  };

  return (
    <div
      ref={setNodeRef}
      className={cn(
        // Un solo elemento para ambos estados: se animan flex-grow/basis y los límites de ancho,
        // así la columna se estrecha hasta franja (y las vecinas se expanden) en un movimiento
        // continuo. overflow-hidden recorta el contenido mientras tanto.
        'relative flex flex-col overflow-hidden rounded-lg border shadow-sm',
        'transition-[flex-grow,flex-basis,min-width,max-width,background-color,border-color,opacity,box-shadow] duration-500 [transition-timing-function:cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none',
        contraida
          ? cn('min-w-14 max-w-14 shrink-0 grow-0 basis-14', estilo.bg, estilo.border)
          : 'min-w-[200px] max-w-[360px] grow basis-0 border-border bg-card/60',
        isOver && (contraida ? 'ring-2 ring-inset ring-primary/40' : 'ring-2 ring-primary/30'),
        atenuada && 'opacity-40',
      )}
    >
      {/* Contenido de la columna abierta. Conserva su ancho mínimo aunque el contenedor se
          estreche, para que durante la animación se recorte en vez de reacomodarse. */}
      <div
        ref={contenidoRef}
        aria-hidden={contraida}
        className={cn(
          'flex min-w-[200px] flex-1 flex-col transition-opacity motion-reduce:transition-none',
          contraida ? 'pointer-events-none opacity-0 duration-150' : 'opacity-100 delay-150 duration-300',
        )}
      >
        <div className={cn('border-b px-3 py-2.5', estilo.bg, estilo.border)}>
          <div className="flex items-center justify-between gap-1.5">
            <span className={cn('truncate text-xs font-bold', estilo.text)}>{etapa}</span>
            <div className="flex shrink-0 items-center gap-1">
              <span className="flex h-5 items-center justify-center rounded-full bg-card px-2 text-xs font-bold shadow-sm">
                {cantidad}
              </span>
              {contraible && (
                <button
                  ref={botonContraerRef}
                  type="button"
                  onClick={alternar}
                  aria-expanded
                  aria-label={`Contraer la columna ${etapa}`}
                  title={`Contraer ${etapa}`}
                  className="flex h-5 w-5 items-center justify-center rounded-md text-muted-foreground outline-none transition-colors hover:bg-foreground/[0.06] hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <FoldHorizontal className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
          {total && <p className="mt-1 truncate text-xs font-semibold text-muted-foreground">{total}</p>}
        </div>

        <div
          className={cn(
            'flex flex-1 flex-col gap-2 p-2 transition-colors',
            altoMinimo,
            isOver && !contraida && 'bg-primary/5',
          )}
        >
          {cantidad === 0 ? (
            <div className="flex flex-1 items-center justify-center rounded-md border border-dashed border-border/60 py-10 text-center text-xs text-muted-foreground/60">
              Sin oportunidades
            </div>
          ) : (
            children
          )}
        </div>
      </div>

      {contraible && (
        <>
      {/* Franja de la columna contraída: aparece cuando el ancho ya casi terminó de cerrarse. */}
          <button
            ref={botonExpandirRef}
            type="button"
            onClick={alternar}
            aria-expanded={false}
            aria-hidden={!contraida}
            aria-label={`Expandir la columna ${etapa} (${cantidad})`}
            title={`Expandir ${etapa}`}
            className={cn(
              'group absolute inset-0 flex flex-col items-center gap-3 rounded-lg px-1 py-3 outline-none',
              'transition-[opacity,background-color] motion-reduce:transition-none hover:bg-foreground/[0.04] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
              contraida ? 'opacity-100 delay-200 duration-300' : 'pointer-events-none opacity-0 duration-100',
            )}
          >
            <UnfoldHorizontal className="h-3.5 w-3.5 shrink-0 text-muted-foreground transition-colors group-hover:text-foreground" />
            <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-card px-1.5 text-xs font-bold shadow-sm">
              {cantidad}
            </span>
            <span className={cn('rotate-180 whitespace-nowrap text-xs font-bold [writing-mode:vertical-rl]', estilo.text)}>
              {etapa}
            </span>
          </button>
        </>
      )}
    </div>
  );
}

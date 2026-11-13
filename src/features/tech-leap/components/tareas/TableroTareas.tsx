import { useLayoutEffect, useRef, useState } from 'react';
import { useDraggable, useDroppable } from '@dnd-kit/core';
import { ChevronDown } from 'lucide-react';
import { EtiquetaEstado } from '../pagina/EtiquetaEstado';
import { cn } from '@/lib/utils';
import {
  TareaTechLeap,
  EstadoTareaTechLeap,
  estiloPrioridadTarea,
  ESTADO_TAREA_TECH_LEAP_STYLES,
  esTareaTechLeapVencida,
  formatVencimientoRelativo,
} from '../../data/tareasTechLeapData';

/** Tablero Kanban de Tareas: la tarjeta arrastrable y la columna (con "Mostrar todo") que la recibe. */

/** Ancho mínimo (px) de una columna del tablero para repartir sus tarjetas en dos mitades; por debajo van en una sola. */
const ANCHO_DOS_MITADES = 380;

function iniciales(email: string): string {
  const local = email.split('@')[0] || email;
  return local.slice(0, 2).toUpperCase();
}

export function TareaCard({ tarea, onClick, dragging }: { tarea: TareaTechLeap; onClick: () => void; dragging?: boolean }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: tarea.id });
  const style = transform ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` } : undefined;
  const vencida = esTareaTechLeapVencida(tarea);
  const estiloPrioridad = estiloPrioridadTarea(tarea.prioridad);

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      role="button"
      tabIndex={0}
      title={tarea.entidadNombre ? `${tarea.entidadTipo} · ${tarea.entidadNombre}` : undefined}
      onClick={onClick}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick(); } }}
      className={cn(
        'group relative cursor-pointer overflow-hidden rounded-lg border border-border bg-card py-2.5 pl-3.5 pr-2.5 transition-all hover:border-primary/40 hover:shadow-xs',
        'focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring',
        (isDragging || dragging) && 'opacity-40',
      )}
    >
      <span className={cn('absolute inset-y-0 left-0 w-1', estiloPrioridad.bar)} aria-hidden="true" />
      {/* Dos filas fijas: [título · responsable] y [prioridad · vencimiento]. Nada salta de línea. */}
      <div className="flex items-start justify-between gap-2">
        <p className="line-clamp-2 min-w-0 text-sm font-medium leading-snug text-foreground">{tarea.titulo}</p>
        <span className="mt-px flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-medium text-primary" title={tarea.responsable}>
          {iniciales(tarea.responsable)}
        </span>
      </div>

      <div className="mt-2 flex items-center justify-between gap-2 text-xs text-muted-foreground">
        <EtiquetaEstado estilo={estiloPrioridad.badge} className="h-5 shrink-0 px-1.5">{tarea.prioridad}</EtiquetaEstado>
        <span className={cn('min-w-0 truncate', vencida && 'text-destructive')} title={formatVencimientoRelativo(tarea)}>
          {formatVencimientoRelativo(tarea)}
        </span>
      </div>
    </div>
  );
}

// Media columna del masonry (par/impar) — solo apila sus tarjetas, sin decidir por sí misma
// cuántas mostrar: el corte "cabe / no cabe" es del contenedor de la fila completa en
// KanbanColumn (mide las DOS mitades juntas contra el alto disponible real), no un número fijo
// de tarjetas por mitad.
function MediaColumnaTareas({
  tareas, onSelectTarea, activeId,
}: { tareas: TareaTechLeap[]; onSelectTarea: (t: TareaTechLeap) => void; activeId: string | null }) {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-2">
      {tareas.map((t) => (
        <TareaCard key={t.id} tarea={t} onClick={() => onSelectTarea(t)} dragging={activeId === t.id} />
      ))}
    </div>
  );
}

export function KanbanColumn({
  estado, tareas, onSelectTarea, activeId, expandido, onToggleExpandido, baselineHeight,
}: {
  estado: EstadoTareaTechLeap; tareas: TareaTechLeap[]; onSelectTarea: (t: TareaTechLeap) => void; activeId: string | null;
  expandido: boolean; onToggleExpandido: () => void; baselineHeight: number | null;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: estado });
  const estilo = ESTADO_TAREA_TECH_LEAP_STYLES[estado];
  // Ancho real de la columna (lo mide el observador de más abajo): decide si las tarjetas van en dos mitades o en una sola fila.
  const [anchoColumna, setAnchoColumna] = useState(0);

  // Repartida por índice global (par/impar) — cada mitad conserva sus propias tarjetas de
  // principio a fin (ver MediaColumnaTareas). Con cuatro columnas en pantalla, una columna angosta
  // (menos de ANCHO_DOS_MITADES) no da para dos tarjetas lado a lado: ahí las tarjetas van en una sola fila vertical.
  const unaSolaColumna = anchoColumna > 0 && anchoColumna < ANCHO_DOS_MITADES;
  const columnaIzquierda = tareas.filter((_, i) => i % 2 === 0);
  const columnaDerecha = tareas.filter((_, i) => i % 2 === 1);

  // "¿Cabe todo sin necesitar 'Mostrar todo'?" se decide midiendo el alto REAL de la fila de
  // tarjetas (las dos mitades juntas, sin recortar) contra el espacio que le queda a esa fila
  // dentro de --kanban-baseline (el alto del encabezado se resta aparte, ver abajo) — nunca
  // contando tarjetas: dos tarjetas cortas pueden caber donde una sola tarjeta larga no cabría.
  // `innerRef` apunta al contenido SIN recortar (nunca lleva max-height/overflow), así que su
  // altura siempre es la altura natural completa, exista o no recorte visual aplicado por fuera.
  // `headerRef` mide el encabezado (fijo, nunca se recorta) para poder restar SU alto de
  // --kanban-baseline y comparar manzanas con manzanas.
  //
  // Se lee con `getBoundingClientRect()` (alto de caja completa, con padding) en vez de
  // `entry.contentRect` del propio ResizeObserver (que excluye el padding — con `px-3 py-2.5` en
  // el encabezado, contentRect subestimaba su alto real en esos mismos ~20px del padding, y la
  // fila de tarjetas terminaba comparándose contra un "espacio disponible" más generoso del que
  // en realidad hay). Y se lee de entrada en un `useLayoutEffect` sincrónico (no solo esperando
  // el primer callback asíncrono del observer) para tener ya un valor correcto en el primer
  // pintado, en vez de depender de cuándo decida dispararse esa primera notificación.
  const headerRef = useRef<HTMLDivElement>(null);
  const [headerHeight, setHeaderHeight] = useState(0);
  useLayoutEffect(() => {
    const el = headerRef.current;
    if (!el) return;
    const medir = () => setHeaderHeight(el.getBoundingClientRect().height);
    medir();
    const observer = new ResizeObserver(medir);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // `useTareasTechLeap()` arranca con `tareas: []` (el useState inicial del hook, antes de que
  // Firestore responda) — en ESE primer render la columna cae en la rama "Sin tareas" y el div de
  // `innerRef` ni existe todavía. El efecto de abajo, con dependencias vacías, corría UNA vez en
  // ese momento, encontraba `innerRef.current == null` y se rendía para siempre: cuando los datos
  // reales llegaban un instante después y la rama con tarjetas por fin se montaba, el efecto ya no
  // volvía a correr (sus dependencias no habían cambiado) y el observer nunca llegó a conectarse
  // (bug real, confirmado con logs: la columna se quedaba con `naturalHeight` en null para
  // siempre, así que "hayMas" nunca se activaba y las columnas jamás mostraban "Mostrar todo").
  // Con `hayTareas` en las dependencias, el efecto se vuelve a ejecutar justo cuando la rama con
  // tarjetas aparece por primera vez.
  const hayTareas = tareas.length > 0;
  const innerRef = useRef<HTMLDivElement>(null);
  const [naturalHeight, setNaturalHeight] = useState<number | null>(null);
  useLayoutEffect(() => {
    const el = innerRef.current;
    if (!el) return;
    const medir = () => {
      const caja = el.getBoundingClientRect();
      setNaturalHeight(caja.height);
      setAnchoColumna(caja.width);
    };
    medir();
    const observer = new ResizeObserver(medir);
    observer.observe(el);
    return () => observer.disconnect();
  }, [hayTareas]);

  const espacioDisponibleParaFila = baselineHeight !== null ? baselineHeight - headerHeight : null;
  // Un par de píxeles de tolerancia: evita que un empate casi exacto (redondeos de subpíxel)
  // haga parpadear el botón de "Mostrar todo" entre aparecer y desaparecer.
  const hayMas = naturalHeight !== null && espacioDisponibleParaFila !== null && naturalHeight > espacioDisponibleParaFila + 2;

  // El botón "Mostrar todo" solo existe en el DOM cuando `hayMas` ya es true (si no, no hay nada
  // que medir) — por eso este ref se mide aparte del encabezado: su alto no se conoce de
  // antemano. Se resta SOLO del alto colapsado (nunca del expandido, que ya no lo necesita): sin
  // esto, la columna colapsada terminaba unos px más alta que --kanban-baseline (el espacio que
  // ocupa el propio botón, que --kanban-baseline no había podido prever).
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [buttonHeight, setButtonHeight] = useState(0);
  useLayoutEffect(() => {
    const el = buttonRef.current;
    if (!el) return;
    const medir = () => setButtonHeight(el.getBoundingClientRect().height);
    medir();
    const observer = new ResizeObserver(medir);
    observer.observe(el);
    return () => observer.disconnect();
  }, [hayMas]);

  const alturaColapsada = espacioDisponibleParaFila !== null ? espacioDisponibleParaFila - buttonHeight : null;

  return (
    <div
      ref={setNodeRef}
      className={cn(
        'flex min-w-0 flex-col rounded-lg border border-border bg-card/60 shadow-xs transition-colors',
        // Alto mínimo INDEPENDIENTE por columna (--kanban-baseline, medido una vez con todas
        // colapsadas — ver gridRef/baselineHeight más abajo) en vez de depender de que el grid
        // las estire a todas por igual: con `align-items: stretch` (el default), al crecer una
        // columna el grid also estiraba a sus hermanas a esa misma altura mayor — se veían
        // "abrirse" aunque seguían colapsadas (bug reportado). Con un `min-height` propio, cada
        // columna llena la página cuando está colapsada, pero solo la que se expande crece más
        // allá de eso — las demás se quedan exactamente en su alto de siempre.
        'lg:min-h-(--kanban-baseline)',
        isOver && 'bg-primary/5 ring-2 ring-inset ring-primary/30',
      )}
    >
      <div ref={headerRef} className={cn('flex shrink-0 items-center justify-between gap-1.5 border-b border-border px-3 py-2.5 rounded-t-lg', estilo.header)}>
        <span className="flex items-center gap-1.5 text-xs font-medium text-foreground">
          <span className={cn('h-2 w-2 rounded-full', estilo.dot)} />
          {estado}
        </span>
        <span className="flex h-5 items-center justify-center rounded-full bg-muted px-2 text-xs font-medium text-foreground">{tareas.length}</span>
      </div>

      {tareas.length === 0 ? (
        <div className="flex flex-1 items-center justify-center rounded-md border border-dashed border-border/60 m-2 py-6 text-center text-xs text-muted-foreground/60">
          Sin tareas
        </div>
      ) : (
        <div className="flex flex-1 flex-col min-h-[120px]">
          {/* Sin recorte (`!hayMas`): la fila fluye libre y `flex-1` la deja llenar el resto de
              la columna (que a su vez llena la página, ver needsBoundedHeight en MainLayout) —
              todas las tarjetas caben, no hace falta botón. Con recorte (`hayMas`): el alto real
              se fija por `style.maxHeight` (baseline colapsada / natural expandida, ambos medidos
              — nunca un techo arbitrario) y la transición interpola entre esos dos valores reales,
              así la revelada avanza al mismo ritmo que se ve crecer el contenido en vez de
              "aparecer" de golpe. */}
          <div
            style={hayMas ? { maxHeight: (expandido ? naturalHeight : alturaColapsada) ?? undefined } : undefined}
            className={cn(
              !hayMas && 'flex-1',
              hayMas && 'overflow-hidden transition-[max-height] duration-300 ease-in-out motion-reduce:transition-none',
            )}
          >
            <div ref={innerRef} className="flex items-start gap-2 p-2">
              {unaSolaColumna ? (
                <MediaColumnaTareas tareas={tareas} onSelectTarea={onSelectTarea} activeId={activeId} />
              ) : (
                <>
                  <MediaColumnaTareas tareas={columnaIzquierda} onSelectTarea={onSelectTarea} activeId={activeId} />
                  <MediaColumnaTareas tareas={columnaDerecha} onSelectTarea={onSelectTarea} activeId={activeId} />
                </>
              )}
            </div>
          </div>

          {hayMas && (
            <button
              ref={buttonRef}
              type="button"
              onClick={onToggleExpandido}
              className="flex shrink-0 items-center justify-center gap-1.5 rounded-b-lg bg-primary py-2 text-xs font-medium text-primary-foreground transition-colors hover:bg-primary/90"
            >
              <ChevronDown className={cn('h-3.5 w-3.5 transition-transform duration-300', expandido && 'rotate-180')} />
              {expandido ? 'Mostrar menos' : `Mostrar todo (${tareas.length})`}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

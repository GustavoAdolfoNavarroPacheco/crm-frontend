import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import {
  DndContext, DragOverlay, PointerSensor, useSensor, useSensors, useDraggable, useDroppable,
  type DragEndEvent, type DragStartEvent,
} from '@dnd-kit/core';
import { Plus, Calendar, User, Link2, AlertTriangle, Kanban, Table as TableIcon, ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from '@/lib/toast';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { useHorizontalSlidingIndicator } from '@/hooks/useHorizontalSlidingIndicator';
import { useData } from '@/contexts/DataContext';
import { cn } from '@/lib/utils';
import {
  TareaTechLeap,
  EstadoTareaTechLeap,
  ESTADOS_TAREA_TECH_LEAP,
  PrioridadTareaTechLeap,
  PRIORIDADES_TAREA_TECH_LEAP,
  PRIORIDAD_TAREA_TECH_LEAP_STYLES,
  ESTADO_TAREA_TECH_LEAP_STYLES,
  esTareaTechLeapVencida,
  calcularMetricasTareasTechLeap,
  formatVencimientoRelativo,
  fechaSoloDiaALocal,
} from '../data/tareasTechLeapData';
import { useTareasTechLeap, cambiarEstadoTareaTechLeap, eliminarTareaTechLeap } from '../data/tareasTechLeapStore';
import { TareaDialog } from '../components/TareaDialog';
import { TareaDetalleDialog } from '../components/TareaDetalleDialog';
import { TareasSummaryKpis } from '../components/TareasSummaryKpis';
import { TareasTechLeapTable } from '../components/TareasTechLeapTable';
import { StickyToolbar } from '@/components/shared/StickyToolbar';

const TODOS = 'todos';
type VistaTareas = 'kanban' | 'tabla';

function iniciales(email: string): string {
  const local = email.split('@')[0] || email;
  return local.slice(0, 2).toUpperCase();
}

function TareaCard({ tarea, onClick, dragging }: { tarea: TareaTechLeap; onClick: () => void; dragging?: boolean }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: tarea.id });
  const style = transform ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` } : undefined;
  const vencida = esTareaTechLeapVencida(tarea);
  const estiloPrioridad = PRIORIDAD_TAREA_TECH_LEAP_STYLES[tarea.prioridad];

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick(); } }}
      className={cn(
        'group relative cursor-pointer overflow-hidden rounded-lg border border-border bg-card pl-3 pr-2.5 py-2.5 shadow-sm transition-all hover:border-primary/50 hover:shadow-md',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        (isDragging || dragging) && 'opacity-40',
      )}
    >
      <span className={cn('absolute inset-y-0 left-0 w-1', estiloPrioridad.bar)} aria-hidden="true" />
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-bold text-foreground line-clamp-2 leading-snug">{tarea.titulo}</p>
        <span className={cn('shrink-0 rounded-full border px-1.5 py-0.5 text-[9px] font-bold uppercase', estiloPrioridad.badge)}>{tarea.prioridad}</span>
      </div>

      {tarea.descripcion && (
        <p className="mt-1 line-clamp-1 text-[10px] text-muted-foreground">{tarea.descripcion}</p>
      )}

      {tarea.entidadNombre && (
        <div className="mt-1.5 flex items-center gap-1 truncate text-[10px] text-muted-foreground">
          <Link2 className="h-3 w-3 shrink-0" />
          <span className="truncate">{tarea.entidadTipo} · {tarea.entidadNombre}</span>
        </div>
      )}

      <div className="mt-2 flex items-center justify-between border-t border-border/60 pt-1.5 text-[10px] text-muted-foreground">
        <div className={cn('flex items-center gap-1', vencida && 'font-bold text-destructive')}>
          {vencida ? <AlertTriangle className="h-3 w-3 shrink-0" /> : <Calendar className="h-3 w-3 shrink-0" />}
          <span>{formatVencimientoRelativo(tarea)}</span>
        </div>
        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary/10 text-[9px] font-bold text-primary" title={tarea.responsable}>
          {iniciales(tarea.responsable)}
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

function KanbanColumn({
  estado, tareas, onSelectTarea, activeId, expandido, onToggleExpandido, baselineHeight,
}: {
  estado: EstadoTareaTechLeap; tareas: TareaTechLeap[]; onSelectTarea: (t: TareaTechLeap) => void; activeId: string | null;
  expandido: boolean; onToggleExpandido: () => void; baselineHeight: number | null;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: estado });
  const estilo = ESTADO_TAREA_TECH_LEAP_STYLES[estado];

  // Repartida por índice global (par/impar) — cada mitad conserva sus propias tarjetas de
  // principio a fin (ver MediaColumnaTareas).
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
    const medir = () => setNaturalHeight(el.getBoundingClientRect().height);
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
        'flex min-w-0 flex-col rounded-lg border border-border bg-card/60 shadow-sm transition-colors',
        // Alto mínimo INDEPENDIENTE por columna (--kanban-baseline, medido una vez con todas
        // colapsadas — ver gridRef/baselineHeight más abajo) en vez de depender de que el grid
        // las estire a todas por igual: con `align-items: stretch` (el default), al crecer una
        // columna el grid also estiraba a sus hermanas a esa misma altura mayor — se veían
        // "abrirse" aunque seguían colapsadas (bug reportado). Con un `min-height` propio, cada
        // columna llena la página cuando está colapsada, pero solo la que se expande crece más
        // allá de eso — las demás se quedan exactamente en su alto de siempre.
        'lg:min-h-[var(--kanban-baseline)]',
        isOver && 'bg-primary/5 ring-2 ring-inset ring-primary/30',
      )}
    >
      <div ref={headerRef} className={cn('flex shrink-0 items-center justify-between gap-1.5 border-b border-border px-3 py-2.5 rounded-t-lg', estilo.header)}>
        <span className="flex items-center gap-1.5 text-xs font-bold text-foreground">
          <span className={cn('h-2 w-2 rounded-full', estilo.dot)} />
          {estado}
        </span>
        <span className="flex h-5 items-center justify-center rounded-full bg-muted px-2 text-[10px] font-bold text-foreground">{tareas.length}</span>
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
              <MediaColumnaTareas tareas={columnaIzquierda} onSelectTarea={onSelectTarea} activeId={activeId} />
              <MediaColumnaTareas tareas={columnaDerecha} onSelectTarea={onSelectTarea} activeId={activeId} />
            </div>
          </div>

          {hayMas && (
            <button
              ref={buttonRef}
              type="button"
              onClick={onToggleExpandido}
              className="flex shrink-0 items-center justify-center gap-1.5 rounded-b-lg bg-primary py-2 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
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

export default function TareasTechLeapPage() {
  const tareas = useTareasTechLeap();
  const { allowedUsers } = useData();

  const [vista, setVista] = useState<VistaTareas>('kanban');
  const vistaSwitchRef = useRef<HTMLDivElement>(null);
  const vistaIndicator = useHorizontalSlidingIndicator(vistaSwitchRef, vista);

  const [responsableFiltro, setResponsableFiltro] = useState<string>(TODOS);
  const [prioridadFiltro, setPrioridadFiltro] = useState<'todas' | PrioridadTareaTechLeap>('todas');
  const [soloVencidas, setSoloVencidas] = useState(false);
  const [crearOpen, setCrearOpen] = useState(false);
  const [tareaEditar, setTareaEditar] = useState<TareaTechLeap | null>(null);
  const [tareaDetalle, setTareaDetalle] = useState<TareaTechLeap | null>(null);
  const [detalleOpen, setDetalleOpen] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [eliminarOpen, setEliminarOpen] = useState(false);
  const [eliminarTarget, setEliminarTarget] = useState<{ id: string; titulo: string } | null>(null);
  // Qué columnas del Kanban tienen su "Mostrar todo" expandido — independientes entre sí:
  // expandir una NO debe afectar el funcionamiento de las otras (reportado). Cada columna define
  // su propio alto vía `min-height` (--kanban-baseline, ver más abajo) y solo la(s) expandida(s)
  // crecen más allá de eso, así que pueden convivir varias abiertas a la vez sin pisarse.
  const [columnasExpandidas, setColumnasExpandidas] = useState<Set<EstadoTareaTechLeap>>(new Set());
  const hayColumnaExpandida = columnasExpandidas.size > 0;
  const toggleColumnaExpandida = (estado: EstadoTareaTechLeap) => {
    setColumnasExpandidas((prev) => {
      const next = new Set(prev);
      if (next.has(estado)) next.delete(estado); else next.add(estado);
      return next;
    });
  };

  // Alto de las 3 columnas cuando TODAS están colapsadas ("llenar la página hasta abajo", ver
  // needsBoundedHeight en MainLayout) — se aplica como `min-height` INDEPENDIENTE a cada columna
  // (ver KanbanColumn) en vez de usar `align-items: stretch` del grid: stretch iguala la altura
  // de las 3 columnas a la de la más alta, así que al expandir una, el grid también "inflaba" a
  // sus hermanas colapsadas — se veían abrirse aunque decían "Mostrar todo" (bug reportado).
  //
  // Se mide por POSICIÓN (dónde está el grid respecto al contenedor con scroll de MainLayout),
  // nunca por el alto renderizado del propio grid: ese alto depende de cuánto midan las columnas
  // SIN recortar todavía — antes de que --kanban-baseline exista (la primerísima medición) o
  // durante una animación, cualquier columna con mucho contenido inflaría el grid entero, y como
  // ese valor se reparte de vuelta como `min-height` a las 3 columnas, el "piso" de UNA columna
  // terminaba dependiendo del contenido de OTRA (reportado: "el borde de cada columna debe ser
  // independiente, no debe ser afectado por otros").
  //
  // OJO: la posición no puede leerse con `grid.getBoundingClientRect().top` a secas — ese valor
  // es relativo al VIEWPORT actual, así que cambia con el scroll (bug real encontrado: al
  // colapsar una columna que había quedado con la página desplazada hacia abajo, el recálculo de
  // los 320ms después leía el grid ya con ese scroll pendiente, y el resultado se inflaba muy por
  // encima del espacio real — 1178px en vez de 666px — hasta el punto de esconder el botón
  // "Mostrar todo" que sí hacía falta). Restando el propio `scrollTop` del contenedor con scroll
  // (`.overflow-y-auto` de MainLayout) se obtiene la posición del grid relativa al CONTENIDO de
  // ese contenedor, no al viewport — un valor estable sin importar cuánto se haya scrolleado.
  const gridRef = useRef<HTMLDivElement>(null);
  const [baselineHeight, setBaselineHeight] = useState<number | null>(null);
  const medicionCongeladaRef = useRef(false);
  if (hayColumnaExpandida) medicionCongeladaRef.current = true;

  const recomputeBaseline = useCallback(() => {
    if (medicionCongeladaRef.current) return;
    const grid = gridRef.current;
    const scrollContainer = grid?.closest<HTMLElement>('.overflow-y-auto');
    if (!grid || !scrollContainer) return;
    const gridRect = grid.getBoundingClientRect();
    const containerRect = scrollContainer.getBoundingClientRect();
    const gridTopEnElContenido = gridRect.top - containerRect.top + scrollContainer.scrollTop;
    // 16px: el padding inferior del contenedor de página en MainLayout (p-2 md:p-4) — sin
    // restarlo, la columna terminaría pegada al borde exacto del contenedor, sin ese respiro.
    setBaselineHeight(Math.max(scrollContainer.clientHeight - gridTopEnElContenido - 16, 0));
  }, []);

  useEffect(() => {
    if (hayColumnaExpandida) return;
    const timeout = setTimeout(() => {
      medicionCongeladaRef.current = false;
      recomputeBaseline();
    }, 320);
    return () => clearTimeout(timeout);
  }, [hayColumnaExpandida, recomputeBaseline]);

  useEffect(() => {
    recomputeBaseline();
    window.addEventListener('resize', recomputeBaseline);
    return () => window.removeEventListener('resize', recomputeBaseline);
  }, [recomputeBaseline]);

  const asignables = useMemo(
    () => allowedUsers.filter((u) => u.roles.includes('tech-leap') || u.roles.some((r) => ['dev', 'ceo', 'coordinador-operaciones'].includes(r))),
    [allowedUsers],
  );

  const metricas = useMemo(() => calcularMetricasTareasTechLeap(tareas), [tareas]);

  const tareasFiltradas = useMemo(() => tareas.filter((t) => {
    if (responsableFiltro !== TODOS && t.responsable !== responsableFiltro) return false;
    if (prioridadFiltro !== 'todas' && t.prioridad !== prioridadFiltro) return false;
    if (soloVencidas && !esTareaTechLeapVencida(t)) return false;
    return true;
  }), [tareas, responsableFiltro, prioridadFiltro, soloVencidas]);

  // Más urgente arriba: orden ascendente por fecha de vencimiento pone las vencidas (fecha ya
  // pasada) antes que las futuras, sin necesitar una comparación aparte por columna/tabla. Usado
  // por la vista de Lista y por las búsquedas de drag-and-drop; el tablero Kanban usa su propio
  // orden por columna (ver `tareasKanbanPorEstado`).
  const tareasOrdenadas = useMemo(
    () => [...tareasFiltradas].sort((a, b) => fechaSoloDiaALocal(a.fechaVencimiento).getTime() - fechaSoloDiaALocal(b.fechaVencimiento).getTime()),
    [tareasFiltradas],
  );

  // Orden propio por columna del tablero Kanban: Pendiente/En progreso ascendente por
  // vencimiento (igual que arriba, la más vencida primero); Completada, en cambio, por
  // `fechaCompletada` descendente — la tarea recién marcada como completada sube a la posición
  // 1 y las demás bajan, en vez de ordenarse por cuándo vencían.
  const tareasKanbanPorEstado = useMemo(() => {
    const grupos: Record<EstadoTareaTechLeap, TareaTechLeap[]> = { Pendiente: [], 'En progreso': [], Completada: [] };
    tareasFiltradas.forEach((t) => grupos[t.estado].push(t));
    const porVencimientoAsc = (a: TareaTechLeap, b: TareaTechLeap) =>
      fechaSoloDiaALocal(a.fechaVencimiento).getTime() - fechaSoloDiaALocal(b.fechaVencimiento).getTime();
    grupos.Pendiente.sort(porVencimientoAsc);
    grupos['En progreso'].sort(porVencimientoAsc);
    grupos.Completada.sort((a, b) => new Date(b.fechaCompletada || 0).getTime() - new Date(a.fechaCompletada || 0).getTime());
    return grupos;
  }, [tareasFiltradas]);

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }));
  const activeTarea = activeId ? tareasOrdenadas.find((t) => t.id === activeId) ?? null : null;

  const handleDragStart = (event: DragStartEvent) => setActiveId(String(event.active.id));
  const handleDragEnd = (event: DragEndEvent) => {
    setActiveId(null);
    const { active, over } = event;
    if (!over) return;
    const tarea = tareasOrdenadas.find((t) => t.id === active.id);
    const nuevoEstado = over.id as EstadoTareaTechLeap;
    if (tarea && tarea.estado !== nuevoEstado) {
      cambiarEstadoTareaTechLeap(tarea.id, nuevoEstado).catch((err) => console.error('Error al mover la tarea:', err));
    }
  };

  const handleEliminarTarea = (id: string, titulo: string) => {
    setEliminarTarget({ id, titulo });
    setEliminarOpen(true);
  };

  // La vista de Lista usa el ConfirmDialog integrado en ExcelTable (mismo patrón que Empresas),
  // así que este handler borra directo en vez de abrir el ConfirmDialog propio de la página de
  // arriba — evita pedir doble confirmación. El diálogo de detalle sigue usando
  // `handleEliminarTarea` (vía `handleEliminarDesdeDetalle`), que sí necesita su propio
  // ConfirmDialog porque no tiene uno propio.
  const handleEliminarTareaDesdeTabla = async (id: string, titulo: string) => {
    try {
      await eliminarTareaTechLeap(id);
      toast.success(`Tarea "${titulo}" eliminada`);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('Error al eliminar la tarea', { description: message });
    }
  };

  // Click en una tarjeta/fila abre la ficha de solo lectura, no el formulario de edición
  // directamente — evita cambios accidentales solo por querer ver el detalle. "Editar" y
  // "Eliminar" dentro de esa ficha cierran la vista y disparan los flujos ya existentes.
  const handleAbrirDetalle = (tarea: TareaTechLeap) => {
    setTareaDetalle(tarea);
    setDetalleOpen(true);
  };

  const handleEditarDesdeDetalle = (tarea: TareaTechLeap) => {
    setDetalleOpen(false);
    setTareaEditar(tarea);
  };

  const handleEliminarDesdeDetalle = (tarea: TareaTechLeap) => {
    setDetalleOpen(false);
    handleEliminarTarea(tarea.id, tarea.titulo);
  };

  const confirmEliminarTarea = async () => {
    if (!eliminarTarget) return;
    try {
      await eliminarTareaTechLeap(eliminarTarget.id);
      toast.success('Tarea eliminada');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('Error al eliminar la tarea', { description: message });
      throw err;
    }
  };

  const filtrosActivos = responsableFiltro !== TODOS || prioridadFiltro !== 'todas' || soloVencidas;

  return (
    // lg:flex-1 (no lg:min-h-full ni lg:h-full): MainLayout vuelve flex-col a su contenedor de
    // contenido en esta ruta (needsBoundedHeight), pero ese contenedor solo tiene min-height, no
    // height — un hijo con alto en % (h-full) o min-height:100% no puede referenciar un ancestro
    // cuyo propio alto viene de min-height (no cuenta como "definido"), así que se quedaba en su
    // alto de contenido con un hueco vacío debajo (bug reportado, mismo caso que el Dashboard de
    // IA Academy). `flex-1` sí crece correctamente para llenar ese sobrante, y sigue permitiendo
    // crecer MÁS ALLÁ cuando una columna del Kanban se expande (ver KanbanColumn) — flex-grow no
    // recorta el contenido a su porción "justa", así que la página baja con ella y el scroll
    // suave del layout se encarga de ahí.
    <div className="flex flex-col gap-4 lg:flex-1 lg:min-h-0 min-w-fit">
      {/* El título "Tareas" ya no se repite aquí: lo muestra la barra superior (TopNavbar). */}
      <TareasSummaryKpis metricas={metricas} />

      <StickyToolbar>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div ref={vistaSwitchRef} className="relative flex shrink-0 items-center gap-1 rounded-lg border border-border bg-card p-1 shadow-sm">
            <span
              aria-hidden="true"
              className="absolute top-1 bottom-1 rounded-md bg-primary transition-[left,width] duration-300 ease-out"
              style={{ left: vistaIndicator.style.left, width: vistaIndicator.style.width, opacity: vistaIndicator.style.opacity }}
            />
            <button type="button" ref={(el) => vistaIndicator.registerItem('kanban', el)} onClick={() => setVista('kanban')} className={cn('relative z-10 flex h-7 items-center gap-1.5 rounded-md px-3 text-xs font-semibold transition-colors', vista === 'kanban' ? 'text-primary-foreground' : 'text-muted-foreground hover:text-foreground')}>
              <Kanban className="h-3.5 w-3.5" />
              Tablero
            </button>
            <button type="button" ref={(el) => vistaIndicator.registerItem('tabla', el)} onClick={() => setVista('tabla')} className={cn('relative z-10 flex h-7 items-center gap-1.5 rounded-md px-3 text-xs font-semibold transition-colors', vista === 'tabla' ? 'text-primary-foreground' : 'text-muted-foreground hover:text-foreground')}>
              <TableIcon className="h-3.5 w-3.5" />
              Lista ({tareasOrdenadas.length})
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 flex-1 justify-end">
            {filtrosActivos && (
              <Button variant="ghost" size="sm" className="h-9 text-xs" onClick={() => { setResponsableFiltro(TODOS); setPrioridadFiltro('todas'); setSoloVencidas(false); }}>
                Limpiar filtros
              </Button>
            )}
            <Select value={responsableFiltro} onValueChange={setResponsableFiltro}>
              <SelectTrigger className="h-9 w-[190px] text-xs bg-card border-border shadow-sm">
                <SelectValue placeholder="Responsable" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={TODOS} className="text-xs">Todos los responsables</SelectItem>
                {asignables.map((u) => <SelectItem key={u.id} value={u.email} className="text-xs">{u.nombre || u.email}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={prioridadFiltro} onValueChange={(v) => setPrioridadFiltro(v as 'todas' | PrioridadTareaTechLeap)}>
              <SelectTrigger className="h-9 w-[160px] text-xs bg-card border-border shadow-sm">
                <SelectValue placeholder="Prioridad" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todas" className="text-xs">Toda prioridad</SelectItem>
                {PRIORIDADES_TAREA_TECH_LEAP.map((p) => <SelectItem key={p} value={p} className="text-xs">{p}</SelectItem>)}
              </SelectContent>
            </Select>
            <Button
              type="button"
              variant={soloVencidas ? 'default' : 'outline'}
              size="sm"
              className="h-9 gap-1.5 text-xs shadow-sm"
              onClick={() => setSoloVencidas((v) => !v)}
            >
              <AlertTriangle className="h-3.5 w-3.5" /> Solo vencidas
            </Button>
            <Button type="button" size="sm" className="h-9 gap-1.5 text-xs shadow-sm" onClick={() => setCrearOpen(true)}>
              <Plus className="h-4 w-4" /> Nueva Tarea
            </Button>
          </div>
        </div>
      </StickyToolbar>

      {vista === 'kanban' ? (
        <DndContext sensors={sensors} onDragStart={handleDragStart} onDragEnd={handleDragEnd} onDragCancel={() => setActiveId(null)}>
          {/* grid en vez de flex+overflow-x-auto: las 3 columnas se achican para caber siempre
              en el ancho disponible (sin scroll horizontal) en vez de forzarlo con un
              min-width fijo por columna. Dentro de cada columna, las tarjetas van de a 2 por
              fila (KanbanColumn ahora es un grid-cols-2) para no desperdiciar alto vertical.
              lg:flex-1: la fila del tablero llena el alto restante de la página
              (needsBoundedHeight en MainLayout, solo activo en esta ruta). lg:items-start
              apaga el `align-items: stretch` por defecto del grid — cada columna define su
              propio alto vía `min-height` (ver --kanban-baseline y KanbanColumn) en vez de que
              el grid las iguale todas a la más alta. */}
          <div
            ref={gridRef}
            className="grid grid-cols-1 md:grid-cols-3 gap-3 lg:flex-1 lg:items-start"
            style={baselineHeight ? ({ '--kanban-baseline': `${baselineHeight}px` } as CSSProperties) : undefined}
          >
            {ESTADOS_TAREA_TECH_LEAP.map((estado) => (
              <KanbanColumn
                key={estado}
                estado={estado}
                tareas={tareasKanbanPorEstado[estado]}
                onSelectTarea={handleAbrirDetalle}
                activeId={activeId}
                expandido={columnasExpandidas.has(estado)}
                onToggleExpandido={() => toggleColumnaExpandida(estado)}
                baselineHeight={baselineHeight}
              />
            ))}
          </div>

          <DragOverlay>
            {activeTarea && (
              <div className="w-[260px] rounded-lg border border-primary/50 bg-card p-3 shadow-lg">
                <p className="text-xs font-bold text-foreground line-clamp-2 leading-snug">{activeTarea.titulo}</p>
                <div className="mt-2 flex items-center gap-1.5 text-[10px] text-muted-foreground">
                  <User className="h-3 w-3 shrink-0" />
                  {activeTarea.responsable}
                </div>
              </div>
            )}
          </DragOverlay>
        </DndContext>
      ) : (
        <TareasTechLeapTable tareas={tareasOrdenadas} onSelectTarea={handleAbrirDetalle} onEliminarTarea={handleEliminarTareaDesdeTabla} />
      )}

      <TareaDetalleDialog
        open={detalleOpen}
        onOpenChange={(o) => { setDetalleOpen(o); if (!o) setTareaDetalle(null); }}
        tarea={tareaDetalle}
        onEditar={handleEditarDesdeDetalle}
        onEliminar={handleEliminarDesdeDetalle}
      />

      <TareaDialog open={crearOpen} onOpenChange={setCrearOpen} />
      <TareaDialog open={!!tareaEditar} onOpenChange={(o) => { if (!o) setTareaEditar(null); }} tarea={tareaEditar} />

      <ConfirmDialog
        open={eliminarOpen}
        onOpenChange={(open) => { if (!open) setEliminarOpen(false); }}
        title="Eliminar tarea"
        description={`¿Estás seguro de eliminar la tarea "${eliminarTarget?.titulo}"? Esta acción no se puede deshacer.`}
        confirmLabel="Eliminar"
        onConfirm={confirmEliminarTarea}
      />
    </div>
  );
}

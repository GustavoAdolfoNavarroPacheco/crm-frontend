import { useMemo, useRef, useState } from 'react';
import {
  DndContext, DragOverlay, PointerSensor, useSensor, useSensors, useDraggable, useDroppable,
  type DragEndEvent, type DragStartEvent,
} from '@dnd-kit/core';
import { Plus, Calendar, User, Link2, AlertTriangle, Kanban, Table as TableIcon, ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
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

// Tarjetas visibles por columna antes de necesitar el botón "Mostrar todo" — 3 filas del
// masonry de 2 columnas de abajo. Un número fijo (no medido por altura real disponible)
// mantiene el corte predecible sin depender de ResizeObserver.
const TAREAS_VISIBLES_POR_COLUMNA = 6;

// Masonry manual de 2 columnas (par/impar): cada mitad es su propio flex-col que apila con la
// altura real de sus tarjetas. El contenedor de las dos mitades es un `flex` (fila) en vez de
// un `grid` — con `items-start` en un flex row, cada hijo se dimensiona por su propio contenido
// en el eje cruzado (vertical) sin ambigüedad, así una mitad más corta que la otra nunca queda
// con relleno en blanco ni fuerza a sus tarjetas a estirarse. Se reutiliza tanto para las
// tarjetas siempre visibles como para el bloque adicional que revela "Mostrar todo".
function TareasMasonry({ tareas, onSelectTarea, activeId }: { tareas: TareaTechLeap[]; onSelectTarea: (t: TareaTechLeap) => void; activeId: string | null }) {
  const columnaIzquierda = tareas.filter((_, i) => i % 2 === 0);
  const columnaDerecha = tareas.filter((_, i) => i % 2 === 1);
  return (
    <div className="flex items-start gap-2 p-2">
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        {columnaIzquierda.map((t) => (
          <TareaCard key={t.id} tarea={t} onClick={() => onSelectTarea(t)} dragging={activeId === t.id} />
        ))}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        {columnaDerecha.map((t) => (
          <TareaCard key={t.id} tarea={t} onClick={() => onSelectTarea(t)} dragging={activeId === t.id} />
        ))}
      </div>
    </div>
  );
}

function KanbanColumn({
  estado, tareas, onSelectTarea, activeId, expandido, onToggleExpandido,
}: {
  estado: EstadoTareaTechLeap; tareas: TareaTechLeap[]; onSelectTarea: (t: TareaTechLeap) => void; activeId: string | null;
  expandido: boolean; onToggleExpandido: () => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: estado });
  const estilo = ESTADO_TAREA_TECH_LEAP_STYLES[estado];

  const hayMas = tareas.length > TAREAS_VISIBLES_POR_COLUMNA;
  const tareasVisibles = hayMas ? tareas.slice(0, TAREAS_VISIBLES_POR_COLUMNA) : tareas;
  const tareasRestantes = hayMas ? tareas.slice(TAREAS_VISIBLES_POR_COLUMNA) : [];

  return (
    <div
      ref={setNodeRef}
      className={cn(
        'flex min-w-0 flex-col rounded-lg border border-border bg-card/60 shadow-sm transition-colors',
        // lg:min-h-0 SOLO mientras está colapsada: es lo que permite que la fila del grid la
        // estire para llenar el alto de la página (ver needsBoundedHeight en MainLayout) cuando
        // su contenido es más chico que ese alto. Si se deja puesto también al expandir, le
        // quita a esta columna su aporte de tamaño natural al cálculo de alto de la fila del
        // grid (así funciona `min-height: 0` en CSS Grid/Flexbox) y el grid la vuelve a
        // encoger al alto "lleno" de sus hermanas — recortando las tarjetas reveladas en vez
        // de crecer para mostrarlas. Al quitarlo, esta columna vuelve a su alto natural
        // (mayor) y arrastra a la fila completa con ella, empujando el resto de la página
        // hacia abajo — el scroll suave del layout se encarga de ahí en más.
        !expandido && 'lg:min-h-0',
        isOver && 'bg-primary/5 ring-2 ring-inset ring-primary/30',
      )}
    >
      <div className="flex shrink-0 items-center justify-between gap-1.5 border-b border-border px-3 py-2.5 rounded-t-lg">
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
        <div className={cn('flex flex-1 flex-col min-h-[120px]', !expandido && 'lg:min-h-0')}>
          {/* flex-1: las tarjetas siempre visibles ocupan el espacio disponible de la columna
              (que a su vez llena el alto de la página, ver needsBoundedHeight en MainLayout),
              así el botón de abajo queda pegado al borde inferior real en vez de justo debajo
              de la última tarjeta. */}
          <div className="flex-1">
            <TareasMasonry tareas={tareasVisibles} onSelectTarea={onSelectTarea} activeId={activeId} />
          </div>

          {hayMas && (
            <>
              {/* Transición por max-height (con un tope generoso, nunca alcanzado por una
                  columna real) en vez del truco grid-template-rows 0fr/1fr de los desplegables
                  del sidebar (ver AppSidebar.tsx): ese truco depende de que el contenedor mida
                  su alto real vía la unidad `fr`, y cuando el ancestro de esta columna TAMBIÉN
                  cambia su propio `min-height` en el mismo render (para poder crecer y llenar
                  la página, ver más abajo), el navegador no recalcula bien esa `fr` — queda
                  "congelado" en 0px. `max-height` evita el problema por completo: es un alto
                  fijo normal, sin ambigüedad de recálculo. */}
              <div
                className="overflow-hidden transition-[max-height] duration-300 ease-out"
                style={{ maxHeight: expandido ? 2000 : 0 }}
              >
                <TareasMasonry tareas={tareasRestantes} onSelectTarea={onSelectTarea} activeId={activeId} />
              </div>

              <button
                type="button"
                onClick={onToggleExpandido}
                className="flex shrink-0 items-center justify-center gap-1.5 rounded-b-lg bg-primary py-2 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
              >
                <ChevronDown className={cn('h-3.5 w-3.5 transition-transform duration-300', expandido && 'rotate-180')} />
                {expandido ? 'Mostrar menos' : `Mostrar todo (${tareas.length})`}
              </button>
            </>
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
  // Qué columna del Kanban tiene su "Mostrar todo" expandido — como máximo UNA a la vez
  // (desplegar una cierra cualquier otra ya abierta): con dos columnas expandidas a alturas
  // naturales distintas compitiendo por estirar la misma fila del grid, el resultado se veía
  // roto (una de las dos terminaba con el botón fuera de lugar). Vive aquí (no dentro de
  // KanbanColumn) porque el ancestro común (el grid de 3 columnas y la raíz de la página, ver
  // más abajo) necesita saber si HAY alguna expandida para poder soltar su propio `lg:min-h-0`:
  // con `min-height: 0` puesto, un contenedor no aporta el alto de su contenido al cálculo de
  // alto de su padre (así es como CSS permite que flex/grid lo encojan) — así que si se deja
  // puesto en el grid o en la raíz mientras una columna crece, ese crecimiento se recorta en
  // vez de empujar la página hacia abajo.
  const [columnaExpandida, setColumnaExpandida] = useState<EstadoTareaTechLeap | null>(null);
  const hayColumnaExpandida = columnaExpandida !== null;
  const toggleColumnaExpandida = (estado: EstadoTareaTechLeap) => {
    setColumnaExpandida((prev) => (prev === estado ? null : estado));
  };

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
    // lg:min-h-full (no lg:h-full): un alto fijo (`height`) nunca crece más allá de su valor
    // aunque el contenido lo necesite — el contenido excedente simplemente queda recortado o se
    // desborda sin que la página lo cuente para su scroll. Un alto mínimo (`min-height`) en
    // cambio garantiza el "llenar la página" cuando el contenido es más chico, pero SÍ permite
    // crecer más allá cuando una columna del Kanban se expande (ver KanbanColumn), dejando que
    // el resto de la página baje con ella y el scroll suave del layout se encargue de ahí.
    <div className="flex flex-col gap-4 lg:min-h-full">
      {/* El título "Tareas" ya no se repite aquí: lo muestra la barra superior (TopNavbar). */}
      <TareasSummaryKpis metricas={metricas} />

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

      {vista === 'kanban' ? (
        <DndContext sensors={sensors} onDragStart={handleDragStart} onDragEnd={handleDragEnd} onDragCancel={() => setActiveId(null)}>
          {/* grid en vez de flex+overflow-x-auto: las 3 columnas se achican para caber siempre
              en el ancho disponible (sin scroll horizontal) en vez de forzarlo con un
              min-width fijo por columna. Dentro de cada columna, las tarjetas van de a 2 por
              fila (KanbanColumn ahora es un grid-cols-2) para no desperdiciar alto vertical.
              lg:flex-1 lg:min-h-0: la fila del tablero llena el alto restante de la página
              (needsBoundedHeight en MainLayout, solo activo en esta ruta) — así cada columna
              tiene contra qué "llenar" y el botón "Mostrar todo" de KanbanColumn queda pegado
              abajo en vez de justo debajo de la última tarjeta visible. */}
          <div className={cn('grid grid-cols-1 md:grid-cols-3 gap-3 lg:flex-1', !hayColumnaExpandida && 'lg:min-h-0')}>
            {ESTADOS_TAREA_TECH_LEAP.map((estado) => (
              <KanbanColumn
                key={estado}
                estado={estado}
                tareas={tareasKanbanPorEstado[estado]}
                onSelectTarea={handleAbrirDetalle}
                activeId={activeId}
                expandido={columnaExpandida === estado}
                onToggleExpandido={() => toggleColumnaExpandida(estado)}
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

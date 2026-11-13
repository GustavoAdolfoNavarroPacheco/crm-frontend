import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import {
  DndContext, DragOverlay, PointerSensor, useSensor, useSensors,
  type DragEndEvent, type DragStartEvent,
} from '@dnd-kit/core';
import { Plus, User, AlertTriangle, Kanban, Table as TableIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from '@/lib/toast';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import {
  TareaTechLeap,
  EstadoTareaTechLeap,
  ESTADOS_TAREA_TECH_LEAP,
  PrioridadTareaTechLeap,
  PRIORIDADES_TAREA_TECH_LEAP,
  esTareaTechLeapVencida,
  calcularMetricasTareasTechLeap,
  fechaSoloDiaALocal,
} from '../data/tareasTechLeapData';
import { useTareasTechLeapConEstado, cambiarEstadoTareaTechLeap, eliminarTareaTechLeap } from '../data/tareasTechLeapStore';
import { TareaDialog } from '../components/TareaDialog';
import { TareaDetalleDialog } from '../components/TareaDetalleDialog';
import { TareasSummaryKpis } from '../components/TareasSummaryKpis';
import { KanbanColumn } from '../components/tareas/TableroTareas';
import { TareasTechLeapTable } from '../components/TareasTechLeapTable';
import { columnasTareasTechLeap } from '../components/columnasTareasTechLeap';
import { TechLeapPagina } from '../components/pagina/TechLeapPagina';
import { MenuVistaTabla } from '@/components/shared/tabla/MenuVistaTabla';
import { usePreferenciasTabla } from '@/hooks/usePreferenciasTabla';
import { CampoFiltroTechLeap, ConmutadorVistaTechLeap, FiltroTechLeap, FiltrosDesplegableTechLeap } from '../components/pagina/ControlesTechLeap';
import { Switch } from '@/components/ui/switch';
import { useUsuariosAsignablesTechLeap } from '../hooks/useUsuariosAsignablesTechLeap';
import { EsqueletoKanban } from '@/components/shared/esqueleto/Esqueletos';

const TODOS = 'todos';
type VistaTareas = 'kanban' | 'tabla';

export default function TareasTechLeapPage() {
  const { datos: tareas, cargando: cargandoTareas } = useTareasTechLeapConEstado();

  const [vista, setVista] = useState<VistaTareas>('kanban');

  const preferencias = usePreferenciasTabla('tech-leap:tabla:tareas');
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

  // Alto de las 4 columnas cuando TODAS están colapsadas ("llenar la página hasta abajo", ver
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
    // 18px: 16 del padding inferior del contenedor de página en MainLayout (p-2 md:p-4) — sin
    // restarlos, la columna terminaría pegada al borde exacto del contenedor — más 2 de los bordes
    // de la columna; con 16 el contenido medía 2 px más que la ventana y aparecía un scroll de página.
    setBaselineHeight(Math.max(scrollContainer.clientHeight - gridTopEnElContenido - 18, 0));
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
    // Las cifras de arriba entran con una animación de ~0,9 s que las desplaza unos píxeles: medir
    // antes de que termine deja el tablero 2 px más alto de lo debido (aparece un scroll de página).
    const medicionFinal = window.setTimeout(recomputeBaseline, 1100);
    window.addEventListener('resize', recomputeBaseline);
    return () => {
      window.clearTimeout(medicionFinal);
      window.removeEventListener('resize', recomputeBaseline);
    };
  }, [recomputeBaseline]);

  const asignables = useUsuariosAsignablesTechLeap();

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
    const grupos: Record<EstadoTareaTechLeap, TareaTechLeap[]> = { Pendiente: [], 'En progreso': [], Pausada: [], Completada: [] };
    // Una tarea con un estado que no es uno de los cuatro (dato antiguo o importado) va a Pendiente: así se ve y se puede corregir, en vez de romper el tablero.
    tareasFiltradas.forEach((t) => (grupos[t.estado] ?? grupos.Pendiente).push(t));
    const porVencimientoAsc = (a: TareaTechLeap, b: TareaTechLeap) =>
      fechaSoloDiaALocal(a.fechaVencimiento).getTime() - fechaSoloDiaALocal(b.fechaVencimiento).getTime();
    grupos.Pendiente.sort(porVencimientoAsc);
    grupos['En progreso'].sort(porVencimientoAsc);
    grupos.Pausada.sort(porVencimientoAsc);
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
      cambiarEstadoTareaTechLeap(tarea.id, nuevoEstado).catch((err) => {
        console.error('Error al mover la tarea:', err);
        toast.error('No se pudo mover la tarea', { description: err instanceof Error ? err.message : 'Error desconocido' });
      });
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


  return (
    <TechLeapPagina
      cargando={cargandoTareas}
      esqueletoContenido={<EsqueletoKanban columnas={4} />}
      variante="acotada"
      resumen={<TareasSummaryKpis metricas={metricas} />}
      filtros={(
        <>
          <ConmutadorVistaTechLeap
            valor={vista}
            onChange={setVista}
            opciones={[
              { clave: 'kanban', etiqueta: 'Tablero', icono: Kanban },
              { clave: 'tabla', etiqueta: 'Lista', icono: TableIcon },
            ]}
          />
          <FiltrosDesplegableTechLeap
            activos={(responsableFiltro !== TODOS ? 1 : 0) + (prioridadFiltro !== 'todas' ? 1 : 0) + (soloVencidas ? 1 : 0)}
            onLimpiar={() => { setResponsableFiltro(TODOS); setPrioridadFiltro('todas'); setSoloVencidas(false); }}
          >
            <CampoFiltroTechLeap etiqueta="Responsable">
              <FiltroTechLeap
                valor={responsableFiltro}
                onChange={setResponsableFiltro}
                valorTodos={TODOS}
                todos="Todos los responsables"
                etiqueta="Filtrar por responsable"
                opciones={asignables.map((u) => ({ value: u.email, label: u.nombre || u.email }))}
                ancho="w-full"
              />
            </CampoFiltroTechLeap>
            <CampoFiltroTechLeap etiqueta="Prioridad">
              <FiltroTechLeap
                valor={prioridadFiltro}
                onChange={setPrioridadFiltro}
                valorTodos="todas"
                todos="Toda prioridad"
                etiqueta="Filtrar por prioridad"
                opciones={PRIORIDADES_TAREA_TECH_LEAP.map((p) => ({ value: p, label: p }))}
                ancho="w-full"
              />
            </CampoFiltroTechLeap>
            <label className="flex cursor-pointer items-center justify-between gap-3 text-sm text-foreground">
              <span className="flex items-center gap-2"><AlertTriangle className="h-4 w-4 text-muted-foreground" aria-hidden="true" />Solo vencidas</span>
              <Switch checked={soloVencidas} onCheckedChange={setSoloVencidas} aria-label="Mostrar solo las tareas vencidas" />
            </label>
          </FiltrosDesplegableTechLeap>
        </>
      )}
      acciones={(
        <>
          {vista === 'tabla' && <MenuVistaTabla columnas={columnasTareasTechLeap()} preferencias={preferencias} />}
          <Button type="button" className="h-10 gap-1.5 text-sm shadow-xs" onClick={() => setCrearOpen(true)}>
            <Plus className="h-4 w-4" /> Nueva Tarea
          </Button>
        </>
      )}
      extras={(
        <>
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
        </>
      )}
    >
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
            className="grid grid-cols-1 md:grid-cols-4 gap-3 lg:flex-1 lg:items-start"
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
                <p className="text-sm font-semibold text-foreground line-clamp-2 leading-snug">{activeTarea.titulo}</p>
                <div className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
                  <User className="h-3 w-3 shrink-0" />
                  {activeTarea.responsable}
                </div>
              </div>
            )}
          </DragOverlay>
        </DndContext>
      ) : (
        <TareasTechLeapTable tareas={tareasOrdenadas} onSelectTarea={handleAbrirDetalle} onEliminarTarea={handleEliminarTareaDesdeTabla} preferencias={preferencias} />
      )}
    </TechLeapPagina>
  );
}

import { useEffect, useRef, useState } from 'react';
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useSensor,
  useSensors,
  useDraggable,
  useDroppable,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import { Building2, Calendar, CheckCircle2, User, DollarSign, MoveRight, Briefcase, Trash2 } from 'lucide-react';
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator } from '@/components/ui/dropdown-menu';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import {
  OportunidadTechLeap,
  EtapaOportunidadTechLeap,
  ETAPAS_OPORTUNIDAD_TECH_LEAP,
  ETAPA_TECH_LEAP_COLOR,
  ETAPA_TECH_LEAP_COLOR_FALLBACK,
  formatMonedaCop,
} from '../data/oportunidadesData';
import { cn } from '@/lib/utils';

interface TechLeapPipelineKanbanProps {
  oportunidades: OportunidadTechLeap[];
  onSelectOportunidad: (oportunidad: OportunidadTechLeap) => void;
  onCambiarEtapa: (id: string, nuevaEtapa: EtapaOportunidadTechLeap) => void;
  /** Restringido a Comercial/Líderes/acceso total (§4.3) — si es false, el valor estimado se
   * muestra oculto en vez del monto real en cada tarjeta. */
  puedeVerValores: boolean;
  /** Restringido a Líderes/acceso total (§4.4, puedeEliminarTechLeap) — mismo criterio que ya
   * usa la vista de Tabla (TechLeapOportunidadesTable). Si es false, la tarjeta no muestra la
   * opción "Eliminar" en absoluto (no solo deshabilitada). */
  puedeEliminar: boolean;
  onEliminarOportunidad: (id: string, nombre: string) => void;
}

function KanbanColumn({ etapa, children }: { etapa: EtapaOportunidadTechLeap; children: React.ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id: etapa });
  return (
    <div
      ref={setNodeRef}
      className={cn(
        'flex flex-1 flex-col gap-2 p-2 min-h-[400px] rounded-b-lg transition-colors',
        isOver && 'bg-primary/5 ring-2 ring-inset ring-primary/30',
      )}
    >
      {children}
    </div>
  );
}

function OportunidadCard({
  op,
  onSelectOportunidad,
  onCambiarEtapa,
  puedeVerValores,
  puedeEliminar,
  onRequestDelete,
  dragging,
}: {
  op: OportunidadTechLeap;
  onSelectOportunidad: (oportunidad: OportunidadTechLeap) => void;
  onCambiarEtapa: (id: string, nuevaEtapa: EtapaOportunidadTechLeap) => void;
  puedeVerValores: boolean;
  puedeEliminar: boolean;
  onRequestDelete: (op: OportunidadTechLeap) => void;
  dragging?: boolean;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: op.id });
  const checklistCompletados = op.checklist?.filter((c) => c.completada).length || 0;
  const checklistTotal = op.checklist?.length || 0;

  const style = transform ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` } : undefined;

  return (
    <div
      ref={setNodeRef}
      style={style}
      role="button"
      tabIndex={0}
      onClick={() => onSelectOportunidad(op)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelectOportunidad(op);
        }
      }}
      className={cn(
        'group cursor-pointer rounded-lg border border-border bg-card p-3 shadow-sm transition-all hover:border-primary/50 hover:shadow-md',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        (isDragging || dragging) && 'opacity-40',
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-bold text-foreground line-clamp-2 leading-snug group-hover:text-primary transition-colors">
          {op.nombre}
        </p>
        <div className="flex shrink-0 items-center gap-1">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                aria-label={`Mover "${op.nombre}" a otra etapa`}
                title="Mover a otra etapa"
                onClick={(e) => e.stopPropagation()}
                onKeyDown={(e) => e.stopPropagation()}
                className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-muted-foreground opacity-0 transition-opacity hover:bg-accent hover:text-foreground focus-visible:opacity-100 group-hover:opacity-100"
              >
                <MoveRight className="h-3 w-3" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
              {ETAPAS_OPORTUNIDAD_TECH_LEAP.filter((e) => e !== op.etapa).map((e) => (
                <DropdownMenuItem key={e} onSelect={() => onCambiarEtapa(op.id, e)}>
                  Mover a {e}
                </DropdownMenuItem>
              ))}
              {puedeEliminar && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onSelect={() => onRequestDelete(op)}
                    className="text-destructive focus:text-destructive focus:bg-destructive/10"
                  >
                    <Trash2 className="mr-2 h-4 w-4" />
                    Eliminar
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
          <button
            type="button"
            aria-label={`Arrastrar "${op.nombre}"`}
            title="Arrastrar para mover de etapa"
            onClick={(e) => e.stopPropagation()}
            className="flex h-5 w-5 shrink-0 cursor-grab items-center justify-center rounded-md text-muted-foreground opacity-0 transition-opacity hover:bg-accent hover:text-foreground group-hover:opacity-100 active:cursor-grabbing"
            {...attributes}
            {...listeners}
          >
            <svg viewBox="0 0 16 16" className="h-3 w-3 fill-current">
              <circle cx="5" cy="4" r="1.3" /><circle cx="11" cy="4" r="1.3" />
              <circle cx="5" cy="8" r="1.3" /><circle cx="11" cy="8" r="1.3" />
              <circle cx="5" cy="12" r="1.3" /><circle cx="11" cy="12" r="1.3" />
            </svg>
          </button>
        </div>
      </div>

      <div className="mt-2 flex flex-col gap-1 text-[11px] text-muted-foreground">
        <div className="flex items-center gap-1.5 truncate">
          <Building2 className="h-3 w-3 shrink-0 text-muted-foreground" />
          <span className="truncate font-medium text-foreground">{op.empresaNombre}</span>
        </div>
        <div className="flex items-center gap-1.5 truncate">
          <User className="h-3 w-3 shrink-0 text-muted-foreground" />
          <span className="truncate">{op.contactoNombre}</span>
        </div>
        <div className="flex items-center gap-1.5 truncate">
          <Briefcase className="h-3 w-3 shrink-0 text-muted-foreground" />
          <span className="truncate">{op.modalidad}</span>
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between border-t border-border/60 pt-2 text-xs">
        <span className="font-bold text-foreground">{puedeVerValores ? formatMonedaCop(op.valorEstimado) : '•••••'}</span>
        {!!op.cantidadPerfilesEstimada && (
          <span className="text-[10px] font-semibold text-muted-foreground">{op.cantidadPerfilesEstimada} perfil(es)</span>
        )}
      </div>

      <div className="mt-2 flex items-center justify-between text-[10px] text-muted-foreground">
        <div className="flex items-center gap-1">
          <Calendar className="h-3 w-3 shrink-0" />
          <span>{op.fechaEstimadaCierre || 'Sin fecha'}</span>
        </div>
        {checklistTotal > 0 && (
          <div className="flex items-center gap-1 font-medium">
            <CheckCircle2 className={cn('h-3 w-3', checklistCompletados === checklistTotal ? 'text-emerald-500' : 'text-muted-foreground')} />
            <span>{checklistCompletados}/{checklistTotal}</span>
          </div>
        )}
      </div>
    </div>
  );
}

/** Barra de scroll horizontal "espejo": se ubica justo encima de las columnas (debajo de la
 * fila de filtros/acciones) y su `scrollLeft` se sincroniza en ambas direcciones con el
 * tablero real (moverla mueve el tablero, y viceversa — hacer scroll con la rueda o arrastrar
 * las columnas también la mueve a ella). El tablero de abajo oculta su scrollbar nativa
 * (`scrollbar-hide`, ver más abajo) para que esta sea la única visible: antes convivían dos
 * barras y la de aquí arriba, sin alto propio, no tenía área realmente arrastrable con el
 * mouse (issue real reportado). Necesita alto explícito + la clase `custom-scrollbar` para que
 * el navegador le reserve espacio y dibuje un thumb agarrable, no solo colapsar a 0px. */
function TopScrollSync({ targetRef }: { targetRef: React.RefObject<HTMLDivElement> }) {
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
    <div ref={topRef} className="tech-leap-kanban-scrollbar h-[18px] overflow-x-auto overflow-y-hidden mb-1 [scrollbar-gutter:stable]">
      <div style={{ width: scrollWidth, height: 1 }} />
    </div>
  );
}

export function TechLeapPipelineKanban({ oportunidades, onSelectOportunidad, onCambiarEtapa, puedeVerValores, puedeEliminar, onEliminarOportunidad }: TechLeapPipelineKanbanProps) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<OportunidadTechLeap | null>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }));

  const activeOportunidad = activeId ? oportunidades.find((o) => o.id === activeId) ?? null : null;

  const handleDragStart = (event: DragStartEvent) => setActiveId(String(event.active.id));

  const handleDragEnd = (event: DragEndEvent) => {
    setActiveId(null);
    const { active, over } = event;
    if (!over) return;
    const op = oportunidades.find((o) => o.id === active.id);
    const nuevaEtapa = over.id as EtapaOportunidadTechLeap;
    if (op && op.etapa !== nuevaEtapa) onCambiarEtapa(op.id, nuevaEtapa);
  };

  return (
    <>
    <DndContext sensors={sensors} onDragStart={handleDragStart} onDragEnd={handleDragEnd} onDragCancel={() => setActiveId(null)}>
      <TopScrollSync targetRef={boardRef} />
      <div ref={boardRef} className="scrollbar-hide flex gap-3 overflow-x-auto pb-4 pt-1 [scrollbar-gutter:stable]">
        {ETAPAS_OPORTUNIDAD_TECH_LEAP.map((etapa) => {
          const opsEtapa = oportunidades.filter((o) => o.etapa === etapa);
          const totalDinero = opsEtapa.reduce((acc, o) => acc + (o.valorEstimado || 0), 0);
          const estilo = ETAPA_TECH_LEAP_COLOR[etapa] ?? ETAPA_TECH_LEAP_COLOR_FALLBACK;

          return (
            <div key={etapa} className="flex min-w-[280px] max-w-[300px] flex-1 flex-col rounded-lg border border-border bg-card/60 shadow-sm">
              <div className={cn('border-b px-3 py-2.5 rounded-t-lg', estilo.bg, estilo.border)}>
                <div className="flex items-center justify-between gap-1.5">
                  <span className={cn('text-xs font-bold truncate', estilo.text)}>{etapa}</span>
                  <span className="flex h-5 items-center justify-center rounded-full bg-card px-2 text-[10px] font-bold shadow-sm">
                    {opsEtapa.length}
                  </span>
                </div>
                <p className="mt-1 text-[11px] font-semibold text-muted-foreground">{formatMonedaCop(totalDinero)}</p>
              </div>

              <KanbanColumn etapa={etapa}>
                {opsEtapa.length === 0 ? (
                  <div className="flex flex-1 items-center justify-center rounded-md border border-dashed border-border/60 py-10 text-center text-xs text-muted-foreground/60">
                    Sin oportunidades
                  </div>
                ) : (
                  opsEtapa.map((op) => (
                    <OportunidadCard
                      key={op.id}
                      op={op}
                      onSelectOportunidad={onSelectOportunidad}
                      onCambiarEtapa={onCambiarEtapa}
                      puedeVerValores={puedeVerValores}
                      puedeEliminar={puedeEliminar}
                      onRequestDelete={setPendingDelete}
                      dragging={activeId === op.id}
                    />
                  ))
                )}
              </KanbanColumn>
            </div>
          );
        })}
      </div>

      <DragOverlay>
        {activeOportunidad && (
          <div className="w-[260px] rounded-lg border border-primary/50 bg-card p-3 shadow-lg">
            <p className="text-xs font-bold text-foreground line-clamp-2 leading-snug">{activeOportunidad.nombre}</p>
            <div className="mt-2 flex items-center gap-1.5 truncate text-[11px] text-muted-foreground">
              <Building2 className="h-3 w-3 shrink-0" />
              <span className="truncate font-medium text-foreground">{activeOportunidad.empresaNombre}</span>
            </div>
            <div className="mt-2 flex items-center gap-1.5 text-xs font-bold text-foreground">
              <DollarSign className="h-3 w-3 shrink-0 text-primary" />
              {puedeVerValores ? formatMonedaCop(activeOportunidad.valorEstimado) : '•••••'}
            </div>
          </div>
        )}
      </DragOverlay>
    </DndContext>
    <ConfirmDialog
      open={!!pendingDelete}
      onOpenChange={(open) => !open && setPendingDelete(null)}
      title="Eliminar oportunidad"
      description={`¿Estás seguro de eliminar la oportunidad "${pendingDelete?.nombre}"? Esta acción no se puede deshacer.`}
      onConfirm={() => {
        if (pendingDelete) onEliminarOportunidad(pendingDelete.id, pendingDelete.nombre);
      }}
    />
    </>
  );
}

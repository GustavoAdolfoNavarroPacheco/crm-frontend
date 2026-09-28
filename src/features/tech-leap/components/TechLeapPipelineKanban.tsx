import { useState } from 'react';
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useSensor,
  useSensors,
  useDraggable,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import { Building2, Calendar, CheckCircle2, DollarSign, MoveRight, Trash2 } from 'lucide-react';
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator } from '@/components/ui/dropdown-menu';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { PipelineColumna, PipelineTablero } from '@/components/shared/pipeline/PipelineKanban';
import { usePipelineColapsadas } from '@/components/shared/pipeline/usePipelineColapsadas';
import { colisionPipeline, medicionPipeline } from '@/components/shared/pipeline/pipelineDnd';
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

/** Salidas del pipeline: arrancan contraídas como franjas (ver PipelineKanban). */
const ETAPAS_COLAPSADAS_POR_DEFECTO: EtapaOportunidadTechLeap[] = ['Perdida', 'Pausada'];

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

      <div className="mt-1.5 flex items-center gap-1.5 text-[11px]" title={`${op.empresaNombre} · ${op.contactoNombre}`}>
        <Building2 className="h-3 w-3 shrink-0 text-muted-foreground" />
        <span className="truncate font-medium text-foreground">{op.empresaNombre}</span>
      </div>

      <div className="mt-2 flex items-center justify-between gap-2 border-t border-border/60 pt-2 text-xs">
        <span className="truncate font-bold text-foreground">{puedeVerValores ? formatMonedaCop(op.valorEstimado) : '•••••'}</span>
        {!!op.cantidadPerfilesEstimada && (
          <span className="shrink-0 text-[10px] font-semibold text-muted-foreground">{op.cantidadPerfilesEstimada} perfil(es)</span>
        )}
      </div>

      <div className="mt-1.5 flex items-center justify-between gap-2 text-[10px] text-muted-foreground">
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

export function TechLeapPipelineKanban({ oportunidades, onSelectOportunidad, onCambiarEtapa, puedeVerValores, puedeEliminar, onEliminarOportunidad }: TechLeapPipelineKanbanProps) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<OportunidadTechLeap | null>(null);
  const { colapsadas, alternar } = usePipelineColapsadas('tech-leap:pipeline-colapsadas', ETAPAS_COLAPSADAS_POR_DEFECTO);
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
    <DndContext
      sensors={sensors}
      collisionDetection={colisionPipeline}
      measuring={medicionPipeline}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onDragCancel={() => setActiveId(null)}
    >
      <PipelineTablero>
        {ETAPAS_OPORTUNIDAD_TECH_LEAP.map((etapa) => {
          const opsEtapa = oportunidades.filter((o) => o.etapa === etapa);
          const totalDinero = opsEtapa.reduce((acc, o) => acc + (o.valorEstimado || 0), 0);

          return (
            <PipelineColumna
              key={etapa}
              etapa={etapa}
              cantidad={opsEtapa.length}
              total={puedeVerValores ? formatMonedaCop(totalDinero) : undefined}
              estilo={ETAPA_TECH_LEAP_COLOR[etapa] ?? ETAPA_TECH_LEAP_COLOR_FALLBACK}
              colapsada={colapsadas.has(etapa)}
              onAlternar={() => alternar(etapa)}
              arrastrando={!!activeOportunidad}
            >
              {opsEtapa.map((op) => (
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
              ))}
            </PipelineColumna>
          );
        })}
      </PipelineTablero>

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

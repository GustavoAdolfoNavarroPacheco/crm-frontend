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
import { Building2, Calendar, MoveRight, DoorOpen } from 'lucide-react';
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from '@/components/ui/dropdown-menu';
import { PipelineColumna, PipelineTablero } from '@/components/shared/pipeline/PipelineKanban';
import { usePipelineColapsadas } from '@/components/shared/pipeline/usePipelineColapsadas';
import { colisionPipeline, medicionPipeline } from '@/components/shared/pipeline/pipelineDnd';
import {
  OportunidadHubux,
  EtapaOportunidadHubux,
  ETAPAS_OPORTUNIDAD_HUBUX,
  ETAPA_HUBUX_COLOR,
  ETAPA_HUBUX_COLOR_FALLBACK,
  etapasDestinoValidasHubux,
  formatMonedaCop,
  transicionEtapaValidaHubux,
} from '../data/oportunidadesHubuxData';
import { cn } from '@/lib/utils';

interface HubuxPipelineKanbanProps {
  oportunidades: OportunidadHubux[];
  onSelectOportunidad: (oportunidad: OportunidadHubux) => void;
  onCambiarEtapa: (id: string, nuevaEtapa: EtapaOportunidadHubux) => void;
}

/** Desenlaces fuera del flujo principal: arrancan contraídos como franjas (ver PipelineKanban). */
const ETAPAS_COLAPSADAS_POR_DEFECTO: EtapaOportunidadHubux[] = ['Perdido', 'Cancelado'];

function OportunidadCard({
  op,
  onSelectOportunidad,
  onCambiarEtapa,
  dragging,
}: {
  op: OportunidadHubux;
  onSelectOportunidad: (oportunidad: OportunidadHubux) => void;
  onCambiarEtapa: (id: string, nuevaEtapa: EtapaOportunidadHubux) => void;
  dragging?: boolean;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: op.id });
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
        'group cursor-pointer rounded-lg border border-border bg-card p-3 shadow-xs transition-all hover:border-primary/50 hover:shadow-md',
        'focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring',
        (isDragging || dragging) && 'opacity-40',
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-bold text-foreground line-clamp-2 leading-snug group-hover:text-primary transition-colors">
          {op.cliente}
        </p>
        <div className="flex shrink-0 items-center gap-1">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                aria-label={`Mover "${op.cliente}" a otra etapa`}
                title="Mover a otra etapa"
                onClick={(e) => e.stopPropagation()}
                onKeyDown={(e) => e.stopPropagation()}
                className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-muted-foreground opacity-0 transition-opacity hover:bg-accent hover:text-foreground focus-visible:opacity-100 group-hover:opacity-100"
              >
                <MoveRight className="h-3 w-3" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
              {etapasDestinoValidasHubux(op.etapa).map((e) => (
                <DropdownMenuItem key={e} onSelect={() => onCambiarEtapa(op.id, e)}>
                  Mover a {e}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          <button
            type="button"
            aria-label={`Arrastrar "${op.cliente}"`}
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

      <div
        className="mt-1.5 flex items-center gap-1.5 text-[11px] text-muted-foreground"
        title={op.contacto ? `${op.tipoEspacio} · ${op.contacto}` : op.tipoEspacio}
      >
        <DoorOpen className="h-3 w-3 shrink-0" />
        <span className="truncate font-medium text-foreground">{op.tipoEspacio}</span>
      </div>

      <div className="mt-2 flex items-center justify-between gap-2 border-t border-border/60 pt-2 text-xs">
        <span className="truncate font-bold text-foreground">{formatMonedaCop(op.valor)}</span>
      </div>

      <div className="mt-1.5 flex items-center gap-1 text-[10px] text-muted-foreground">
        <Calendar className="h-3 w-3 shrink-0" />
        <span>{op.fechaEvento || 'Sin fecha'}</span>
      </div>
    </div>
  );
}

export function HubuxPipelineKanban({ oportunidades, onSelectOportunidad, onCambiarEtapa }: HubuxPipelineKanbanProps) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const { colapsadas, alternar } = usePipelineColapsadas('hubux:pipeline-colapsadas', ETAPAS_COLAPSADAS_POR_DEFECTO);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }));

  const activeOportunidad = activeId ? oportunidades.find((o) => o.id === activeId) ?? null : null;

  const handleDragStart = (event: DragStartEvent) => setActiveId(String(event.active.id));

  const handleDragEnd = (event: DragEndEvent) => {
    setActiveId(null);
    const { active, over } = event;
    if (!over) return;
    const op = oportunidades.find((o) => o.id === active.id);
    const nuevaEtapa = over.id as EtapaOportunidadHubux;
    if (op && op.etapa !== nuevaEtapa) onCambiarEtapa(op.id, nuevaEtapa);
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={colisionPipeline}
      measuring={medicionPipeline}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onDragCancel={() => setActiveId(null)}
    >
      <PipelineTablero>
        {ETAPAS_OPORTUNIDAD_HUBUX.map((etapa) => {
          const opsEtapa = oportunidades.filter((o) => o.etapa === etapa);
          const totalDinero = opsEtapa.reduce((acc, o) => acc + (o.valor || 0), 0);

          return (
            <PipelineColumna
              key={etapa}
              etapa={etapa}
              cantidad={opsEtapa.length}
              total={formatMonedaCop(totalDinero)}
              estilo={ETAPA_HUBUX_COLOR[etapa] ?? ETAPA_HUBUX_COLOR_FALLBACK}
              colapsada={colapsadas.has(etapa)}
              onAlternar={() => alternar(etapa)}
              arrastrando={!!activeOportunidad}
              // Solo las transiciones válidas aceptan la tarjeta (ver transicionEtapaValidaHubux):
              // dnd-kit ignora la columna al soltar y se atenúa mientras se arrastra.
              deshabilitada={!!activeOportunidad && !transicionEtapaValidaHubux(activeOportunidad.etapa, etapa)}
              altoMinimo="min-h-[300px]"
            >
              {opsEtapa.map((op) => (
                <OportunidadCard key={op.id} op={op} onSelectOportunidad={onSelectOportunidad} onCambiarEtapa={onCambiarEtapa} dragging={activeId === op.id} />
              ))}
            </PipelineColumna>
          );
        })}
      </PipelineTablero>

      <DragOverlay>
        {activeOportunidad && (
          <div className="w-[230px] rounded-lg border border-primary/50 bg-card p-3 shadow-lg">
            <p className="text-xs font-bold text-foreground line-clamp-2 leading-snug">{activeOportunidad.cliente}</p>
            <div className="mt-2 flex items-center gap-1.5 truncate text-[11px] text-muted-foreground">
              <Building2 className="h-3 w-3 shrink-0" />
              <span className="truncate">{activeOportunidad.tipoEspacio}</span>
            </div>
          </div>
        )}
      </DragOverlay>
    </DndContext>
  );
}

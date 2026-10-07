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
import {
  Building2,
  Calendar,
  CheckCircle2,
  DollarSign,
  GraduationCap,
  MoveRight,
} from 'lucide-react';
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from '@/components/ui/dropdown-menu';
import { PipelineColumna, PipelineTablero } from '@/components/shared/pipeline/PipelineKanban';
import { usePipelineColapsadas } from '@/components/shared/pipeline/usePipelineColapsadas';
import { colisionPipeline, medicionPipeline } from '@/components/shared/pipeline/pipelineDnd';
import {
  OportunidadCrm,
  EtapaOportunidad,
  ETAPAS_OPORTUNIDAD,
  ETAPA_COLOR,
  ETAPA_COLOR_FALLBACK,
  PROBABILIDAD_CONFIG,
  formatMonedaCop,
} from '../../data/crmOportunidadesData';
import { cn } from '@/lib/utils';

interface CrmPipelineKanbanProps {
  oportunidades: OportunidadCrm[];
  onSelectOportunidad: (oportunidad: OportunidadCrm) => void;
  onCambiarEtapa: (id: string, nuevaEtapa: EtapaOportunidad) => void;
}

/** Salida del pipeline: arranca contraída como franja (ver PipelineKanban). */
const ETAPAS_COLAPSADAS_POR_DEFECTO: EtapaOportunidad[] = ['Perdida'];

function OportunidadCard({
  op,
  onSelectOportunidad,
  onCambiarEtapa,
  dragging,
}: {
  op: OportunidadCrm;
  onSelectOportunidad: (oportunidad: OportunidadCrm) => void;
  onCambiarEtapa: (id: string, nuevaEtapa: EtapaOportunidad) => void;
  dragging?: boolean;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: op.id });
  const checklistCompletados = op.checklist?.filter((c) => c.completada).length || 0;
  const checklistTotal = op.checklist?.length || 0;
  const probConfig = PROBABILIDAD_CONFIG[op.probabilidad] || PROBABILIDAD_CONFIG.Media;

  const style = transform
    ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` }
    : undefined;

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
          {op.nombre}
        </p>
        <div className="flex shrink-0 items-center gap-1">
          {op.convertidaAFormacion && (
            <span
              title="Convertida a formación activa"
              className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
            >
              <GraduationCap className="h-3 w-3" />
            </span>
          )}
          {/* Alternativa accesible por teclado al arrastrar-y-soltar: mover de etapa sin drag. */}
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
              {ETAPAS_OPORTUNIDAD.filter((e) => e !== op.etapa).map((e) => (
                <DropdownMenuItem key={e} onSelect={() => onCambiarEtapa(op.id, e)}>
                  Mover a {e}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          {/* Handle de arrastre: separado del clic de la tarjeta (que abre el detalle). */}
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
              <circle cx="5" cy="4" r="1.3" />
              <circle cx="11" cy="4" r="1.3" />
              <circle cx="5" cy="8" r="1.3" />
              <circle cx="11" cy="8" r="1.3" />
              <circle cx="5" cy="12" r="1.3" />
              <circle cx="11" cy="12" r="1.3" />
            </svg>
          </button>
        </div>
      </div>

      {/* Empresa (el contacto queda en el tooltip y en el detalle) */}
      <div className="mt-1.5 flex items-center gap-1.5 text-[11px]" title={`${op.empresa} · ${op.contactoNombre}`}>
        <Building2 className="h-3 w-3 shrink-0 text-muted-foreground" />
        <span className="truncate font-medium text-foreground">{op.empresa}</span>
      </div>

      {/* Monto y Probabilidad */}
      <div className="mt-2 flex items-center justify-between gap-2 border-t border-border/60 pt-2 text-xs">
        <span className="truncate font-bold text-foreground">{formatMonedaCop(op.valorEstimado)}</span>
        <span className={cn('shrink-0 text-[10px] font-semibold', probConfig.color)}>{probConfig.porcentaje}% prob.</span>
      </div>

      {/* Footer: Fecha y Checklist */}
      <div className="mt-1.5 flex items-center justify-between gap-2 text-[10px] text-muted-foreground">
        <div className="flex items-center gap-1">
          <Calendar className="h-3 w-3 shrink-0" />
          <span>{op.fechaEstimadaCierre || 'Sin fecha'}</span>
        </div>
        {checklistTotal > 0 && (
          <div className="flex items-center gap-1 font-medium">
            <CheckCircle2
              className={cn('h-3 w-3', checklistCompletados === checklistTotal ? 'text-emerald-500' : 'text-muted-foreground')}
            />
            <span>
              {checklistCompletados}/{checklistTotal}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

export function CrmPipelineKanban({ oportunidades, onSelectOportunidad, onCambiarEtapa }: CrmPipelineKanbanProps) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const { colapsadas, alternar } = usePipelineColapsadas('ia-academy:pipeline-colapsadas', ETAPAS_COLAPSADAS_POR_DEFECTO);
  const sensors = useSensors(
    useSensor(PointerSensor, {
      // Evita que un simple clic (para abrir el detalle) se interprete como el inicio de un drag.
      activationConstraint: { distance: 8 },
    }),
  );

  const activeOportunidad = activeId ? oportunidades.find((o) => o.id === activeId) ?? null : null;

  const handleDragStart = (event: DragStartEvent) => {
    setActiveId(String(event.active.id));
  };

  const handleDragEnd = (event: DragEndEvent) => {
    setActiveId(null);
    const { active, over } = event;
    if (!over) return;
    const op = oportunidades.find((o) => o.id === active.id);
    const nuevaEtapa = over.id as EtapaOportunidad;
    if (op && op.etapa !== nuevaEtapa) {
      onCambiarEtapa(op.id, nuevaEtapa);
    }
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
      {/* Mismo tablero que Tech Leap y Hubux: columnas fluidas y contraíbles; la barra de scroll
          (solo si aún desborda) va arriba, pegada a la barra de herramientas. */}
      <PipelineTablero>
        {ETAPAS_OPORTUNIDAD.map((etapa) => {
          const opsEtapa = oportunidades.filter((o) => o.etapa === etapa);
          const totalDinero = opsEtapa.reduce((acc, o) => acc + (o.valorEstimado || 0), 0);

          return (
            <PipelineColumna
              key={etapa}
              etapa={etapa}
              cantidad={opsEtapa.length}
              total={formatMonedaCop(totalDinero)}
              estilo={ETAPA_COLOR[etapa] ?? ETAPA_COLOR_FALLBACK}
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
              <span className="truncate font-medium text-foreground">{activeOportunidad.empresa}</span>
            </div>
            <div className="mt-2 flex items-center gap-1.5 text-xs font-bold text-foreground">
              <DollarSign className="h-3 w-3 shrink-0 text-primary" />
              {formatMonedaCop(activeOportunidad.valorEstimado)}
            </div>
          </div>
        )}
      </DragOverlay>
    </DndContext>
  );
}

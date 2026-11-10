import { useState } from 'react';
import { DndContext, DragOverlay, PointerSensor, useDraggable, useSensor, useSensors, type DragEndEvent, type DragStartEvent } from '@dnd-kit/core';
import { Building2, MoveRight, UserRound } from 'lucide-react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { PipelineColumna, PipelineTablero } from '@/components/shared/pipeline/PipelineKanban';
import { usePipelineColapsadas } from '@/components/shared/pipeline/usePipelineColapsadas';
import { colisionPipeline, medicionPipeline } from '@/components/shared/pipeline/pipelineDnd';
import { cn } from '@/lib/utils';
import { ESTILO_CIERRE_RED_CAMPUS, ESTILO_ETAPA_RED_CAMPUS } from '../data/estilosRedCampus';
import type { OportunidadRedCampus } from '../data/redCampusData';
import { ETAPAS_RED_CAMPUS, esEtapaRedCampus, type EtapaRedCampus } from '../reglas/etapas';

interface RedCampusPipelineKanbanProps {
  oportunidades: OportunidadRedCampus[];
  onSelectOportunidad: (oportunidad: OportunidadRedCampus) => void;
  /** Se pide confirmar el cambio (con su motivo) en un diálogo: el tablero no escribe nada por sí solo. */
  onCambiarEtapa: (oportunidad: OportunidadRedCampus, nuevaEtapa: EtapaRedCampus) => void;
  /** false = el tablero es solo de consulta (la función no mueve oportunidades). */
  puedeMover: boolean;
  nombreDe: (correo: string) => string;
}

/** «Finalizado» y las etapas de la cola de trabajo arrancan abiertas; solo se contrae lo que se ve poco. */
const COLAPSADAS_POR_DEFECTO: EtapaRedCampus[] = ['Finalizado'];

function Tarjeta({ op, puedeMover, nombreDe, alSeleccionar, alCambiar, arrastrando }: {
  op: OportunidadRedCampus;
  puedeMover: boolean;
  nombreDe: (correo: string) => string;
  alSeleccionar: (o: OportunidadRedCampus) => void;
  alCambiar: (o: OportunidadRedCampus, etapa: EtapaRedCampus) => void;
  arrastrando?: boolean;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: op.id, disabled: !puedeMover });
  const style = transform ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` } : undefined;
  const inactiva = op.estadoCierre !== 'Activa';

  return (
    <div
      ref={setNodeRef}
      style={style}
      role="button"
      tabIndex={0}
      onClick={() => alSeleccionar(op)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          alSeleccionar(op);
        }
      }}
      className={cn(
        'group cursor-pointer rounded-lg border border-border bg-card p-3 shadow-xs transition-all hover:border-primary/50 hover:shadow-md',
        'focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring',
        inactiva && 'opacity-80',
        (isDragging || arrastrando) && 'opacity-40',
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="line-clamp-2 text-xs font-bold leading-snug text-foreground transition-colors group-hover:text-primary">{op.nombre}</p>
        {puedeMover && (
          <div className="flex shrink-0 items-center gap-1">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label={`Mover «${op.nombre}» a otra etapa`}
                  title="Mover a otra etapa"
                  onClick={(e) => e.stopPropagation()}
                  onKeyDown={(e) => e.stopPropagation()}
                  className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-muted-foreground opacity-0 transition-opacity hover:bg-accent hover:text-foreground focus-visible:opacity-100 group-hover:opacity-100"
                >
                  <MoveRight className="h-3 w-3" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
                {ETAPAS_RED_CAMPUS.filter((e) => e !== op.etapa).map((e) => (
                  <DropdownMenuItem key={e} onSelect={() => alCambiar(op, e)}>Mover a {e}</DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
            <button
              type="button"
              aria-label={`Arrastrar «${op.nombre}»`}
              title="Arrastrar para mover de etapa"
              onClick={(e) => e.stopPropagation()}
              className="flex h-5 w-5 shrink-0 cursor-grab items-center justify-center rounded-md text-muted-foreground opacity-0 transition-opacity hover:bg-accent hover:text-foreground group-hover:opacity-100 active:cursor-grabbing"
              {...attributes}
              {...listeners}
            >
              <svg viewBox="0 0 16 16" className="h-3 w-3 fill-current" aria-hidden="true">
                <circle cx="5" cy="4" r="1.3" /><circle cx="11" cy="4" r="1.3" />
                <circle cx="5" cy="8" r="1.3" /><circle cx="11" cy="8" r="1.3" />
                <circle cx="5" cy="12" r="1.3" /><circle cx="11" cy="12" r="1.3" />
              </svg>
            </button>
          </div>
        )}
      </div>
      <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-muted-foreground" title={op.aliadoNombre}>
        <Building2 className="h-3 w-3 shrink-0" aria-hidden="true" />
        <span className="truncate font-medium text-foreground">{op.aliadoNombre}</span>
      </div>
      <div className="mt-1 flex items-center gap-1.5 text-[11px] text-muted-foreground" title={nombreDe(op.responsable)}>
        <UserRound className="h-3 w-3 shrink-0" aria-hidden="true" />
        <span className="truncate">{nombreDe(op.responsable)}</span>
      </div>
      {inactiva && (
        <span className={cn('mt-2 inline-flex rounded-md border px-1.5 py-0.5 text-[10px] font-semibold', ESTILO_CIERRE_RED_CAMPUS[op.estadoCierre])}>{op.estadoCierre}</span>
      )}
    </div>
  );
}

export function RedCampusPipelineKanban({ oportunidades, onSelectOportunidad, onCambiarEtapa, puedeMover, nombreDe }: RedCampusPipelineKanbanProps) {
  const [activaId, setActivaId] = useState<string | null>(null);
  const { colapsadas, alternar } = usePipelineColapsadas('red-campus:pipeline-colapsadas', COLAPSADAS_POR_DEFECTO);
  const sensores = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }));
  const activa = activaId ? oportunidades.find((o) => o.id === activaId) ?? null : null;

  const alSoltar = (evento: DragEndEvent) => {
    setActivaId(null);
    const { active, over } = evento;
    if (!over) return;
    const op = oportunidades.find((o) => o.id === active.id);
    const etapa = over.id;
    if (op && esEtapaRedCampus(etapa) && op.etapa !== etapa) onCambiarEtapa(op, etapa);
  };

  return (
    <DndContext
      sensors={sensores}
      collisionDetection={colisionPipeline}
      measuring={medicionPipeline}
      onDragStart={(e: DragStartEvent) => setActivaId(String(e.active.id))}
      onDragEnd={alSoltar}
      onDragCancel={() => setActivaId(null)}
    >
      <PipelineTablero>
        {ETAPAS_RED_CAMPUS.map((etapa) => {
          const delaEtapa = oportunidades.filter((o) => o.etapa === etapa);
          return (
            <PipelineColumna
              key={etapa}
              etapa={etapa}
              cantidad={delaEtapa.length}
              estilo={ESTILO_ETAPA_RED_CAMPUS[etapa]}
              colapsada={colapsadas.has(etapa)}
              onAlternar={() => alternar(etapa)}
              arrastrando={!!activa}
              altoMinimo="min-h-[300px]"
            >
              {delaEtapa.map((op) => (
                <Tarjeta key={op.id} op={op} puedeMover={puedeMover} nombreDe={nombreDe} alSeleccionar={onSelectOportunidad} alCambiar={onCambiarEtapa} arrastrando={activaId === op.id} />
              ))}
            </PipelineColumna>
          );
        })}
      </PipelineTablero>
      <DragOverlay>
        {activa && (
          <div className="w-[230px] rounded-lg border border-primary/50 bg-card p-3 shadow-lg">
            <p className="line-clamp-2 text-xs font-bold leading-snug text-foreground">{activa.nombre}</p>
            <div className="mt-2 flex items-center gap-1.5 truncate text-[11px] text-muted-foreground">
              <Building2 className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span className="truncate">{activa.aliadoNombre}</span>
            </div>
          </div>
        )}
      </DragOverlay>
    </DndContext>
  );
}

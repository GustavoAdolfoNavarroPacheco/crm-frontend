import { useState } from 'react';
import { DndContext, DragOverlay, PointerSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent, type DragStartEvent } from '@dnd-kit/core';
import { Clock, MoveRight } from 'lucide-react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { colisionPipeline, medicionPipeline } from '@/components/shared/pipeline/pipelineDnd';
import { cn } from '@/lib/utils';
import { Persona } from './comunes/Persona';
import { ESTILO_CIERRE_RED_CAMPUS, ESTILO_ETAPA_RED_CAMPUS } from '../data/estilosRedCampus';
import type { OportunidadRedCampus } from '../data/redCampusData';
import { DIAS_SIN_SEGUIMIENTO_RED_CAMPUS, FASES_RED_CAMPUS, esEtapaRedCampus, type EtapaRedCampus } from '../reglas/etapas';

interface RedCampusPipelineKanbanProps {
  oportunidades: OportunidadRedCampus[];
  onSelectOportunidad: (oportunidad: OportunidadRedCampus) => void;
  /** Se pide confirmar el cambio (con su motivo) en un diálogo: el tablero no escribe nada por sí solo. */
  onCambiarEtapa: (oportunidad: OportunidadRedCampus, nuevaEtapa: EtapaRedCampus) => void;
  /** false = el tablero es solo de consulta (la función no mueve oportunidades). */
  puedeMover: boolean;
  nombreDe: (correo: string) => string;
  /** Días desde el último contacto de la oportunidad; null si nunca hubo uno. Con él cada tarjeta avisa cuándo lleva tiempo sin gestión. */
  diasSinContacto: (oportunidad: OportunidadRedCampus) => number | null;
}

function Tarjeta({ op, puedeMover, nombreDe, dias, alSeleccionar, alCambiar, arrastrando }: {
  op: OportunidadRedCampus;
  puedeMover: boolean;
  nombreDe: (correo: string) => string;
  dias: number | null;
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
        <p className="line-clamp-2 text-sm font-semibold leading-snug text-foreground transition-colors group-hover:text-primary">{op.nombre}</p>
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
                {FASES_RED_CAMPUS.map((fase, i) => {
                  const destinos = fase.etapas.filter((e) => e !== op.etapa);
                  if (destinos.length === 0) return null;
                  return (
                    <div key={fase.nombre}>
                      {i > 0 && <DropdownMenuSeparator />}
                      <DropdownMenuLabel className="text-xs text-muted-foreground">{fase.nombre}</DropdownMenuLabel>
                      {destinos.map((e) => <DropdownMenuItem key={e} onSelect={() => alCambiar(op, e)}>Mover a {e}</DropdownMenuItem>)}
                    </div>
                  );
                })}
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
      <p className="mt-1 truncate text-xs text-muted-foreground" title={op.aliadoNombre}>{op.aliadoNombre}</p>
      <div className="mt-3 flex items-center justify-between gap-2 border-t border-border/70 pt-2.5">
        <Persona nombre={nombreDe(op.responsable)} className="text-xs text-muted-foreground" />
        {!inactiva && (
          <span
            className={cn('flex shrink-0 items-center gap-1 text-xs tabular-nums', dias === null || dias >= DIAS_SIN_SEGUIMIENTO_RED_CAMPUS ? 'font-medium text-amber-700 dark:text-amber-300' : 'text-muted-foreground')}
            title={dias === null ? 'Sin contacto registrado' : dias === 0 ? 'Contacto hoy' : `Último contacto hace ${dias} ${dias === 1 ? 'día' : 'días'}`}
          >
            <Clock className="h-3 w-3" aria-hidden="true" />
            {dias === null ? 'Sin contacto' : dias === 0 ? 'Hoy' : `${dias} d`}
          </span>
        )}
      </div>
      {inactiva && (
        <span className={cn('mt-2.5 inline-flex rounded-md border px-2 py-0.5 text-xs font-medium', ESTILO_CIERRE_RED_CAMPUS[op.estadoCierre])}>{op.estadoCierre}</span>
      )}
    </div>
  );
}

/** Una etapa dentro de su fase: cabecera con su nombre y cuántas hay, y sus tarjetas. También es una zona donde soltar, así las 12 etapas siguen siendo destino. */
function SeccionEtapa({ etapa, oportunidades, arrastrando, children }: { etapa: EtapaRedCampus; oportunidades: OportunidadRedCampus[]; arrastrando: boolean; children: React.ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id: etapa });
  const estilo = ESTILO_ETAPA_RED_CAMPUS[etapa];
  const vacia = oportunidades.length === 0;
  return (
    <section ref={setNodeRef} aria-label={etapa} className={cn('flex flex-col gap-2 rounded-lg transition-colors', isOver && 'bg-primary/5 ring-2 ring-primary/30')}>
      <header className={cn('flex items-center justify-between gap-2 rounded-md border px-2.5 py-1.5', estilo.border, estilo.bg)}>
        <h4 className={cn('truncate text-xs font-semibold', estilo.text)}>{etapa}</h4>
        <span className={cn('shrink-0 text-xs font-medium tabular-nums', estilo.text)}>{oportunidades.length}</span>
      </header>
      {vacia ? (
        // Una etapa vacía ocupa una sola línea (y siempre la misma, para que el arrastre no mueva nada): no abre un hueco en blanco.
        <p className={cn('rounded-md border border-dashed px-2.5 py-1.5 text-center text-xs', arrastrando ? 'border-primary/40 text-primary' : 'border-border/60 text-muted-foreground/60')}>
          {arrastrando ? 'Soltar aquí' : 'Sin oportunidades'}
        </p>
      ) : children}
    </section>
  );
}

/**
 * El tablero en 4 fases (Relación, Propuesta, Acuerdo y Ejecución) en vez de 12 columnas: cabe en pantalla sin desplazarse en horizontal, las columnas
 * se estiran a la misma altura —y llegan al fondo de la pantalla, sin dejar un vacío debajo— y cada etapa se ve como una sección dentro de su fase. Se puede arrastrar una tarjeta a cualquier etapa (o usar su menú).
 */
export function RedCampusPipelineKanban({ oportunidades, onSelectOportunidad, onCambiarEtapa, puedeMover, nombreDe, diasSinContacto }: RedCampusPipelineKanbanProps) {
  const [activaId, setActivaId] = useState<string | null>(null);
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
      <div className="grid grid-cols-1 items-stretch gap-4 md:grid-cols-2 xl:grid-cols-4">
        {FASES_RED_CAMPUS.map((fase) => {
          const deLaFase = oportunidades.filter((o) => fase.etapas.includes(o.etapa));
          return (
            <section key={fase.nombre} aria-label={`Fase ${fase.nombre}`} className="flex min-w-0 flex-col gap-3 rounded-xl border border-border bg-card/60 p-3 shadow-xs lg:min-h-[calc(100dvh-11.5rem)]">
              <header className="flex items-center justify-between gap-2 px-1">
                <h3 className="text-sm font-semibold text-foreground">{fase.nombre}</h3>
                <span className="rounded-md bg-muted px-1.5 py-0.5 text-xs font-medium tabular-nums text-muted-foreground">{deLaFase.length}</span>
              </header>
              {fase.etapas.map((etapa) => {
                const deLaEtapa = oportunidades.filter((o) => o.etapa === etapa);
                return (
                  <SeccionEtapa key={etapa} etapa={etapa} oportunidades={deLaEtapa} arrastrando={!!activa}>
                    <div className="flex flex-col gap-2">
                      {deLaEtapa.map((op) => (
                        <Tarjeta key={op.id} op={op} puedeMover={puedeMover} nombreDe={nombreDe} dias={diasSinContacto(op)} alSeleccionar={onSelectOportunidad} alCambiar={onCambiarEtapa} arrastrando={activaId === op.id} />
                      ))}
                    </div>
                  </SeccionEtapa>
                );
              })}
            </section>
          );
        })}
      </div>
      <DragOverlay>
        {activa && (
          <div className="w-[230px] rounded-lg border border-primary/50 bg-card p-3 shadow-lg">
            <p className="line-clamp-2 text-sm font-semibold leading-snug text-foreground">{activa.nombre}</p>
            <p className="mt-1 truncate text-xs text-muted-foreground">{activa.aliadoNombre}</p>
          </div>
        )}
      </DragOverlay>
    </DndContext>
  );
}

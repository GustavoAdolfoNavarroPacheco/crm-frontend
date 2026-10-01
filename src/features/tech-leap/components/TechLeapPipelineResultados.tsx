import { useState, type ReactNode } from 'react';
import { useDroppable } from '@dnd-kit/core';
import { CheckCircle2, ChevronDown, PauseCircle, X, XCircle, type LucideIcon } from 'lucide-react';
import { fmtPct, pct } from '@/components/shared/metricas/formatos';
import { cn } from '@/lib/utils';
import {
  ETAPA_TECH_LEAP_COLOR,
  ETAPA_TECH_LEAP_COLOR_FALLBACK,
  ETAPAS_RESULTADO_TECH_LEAP,
  formatMonedaCop,
  type EtapaOportunidadTechLeap,
  type OportunidadTechLeap,
} from '../data/oportunidadesData';

const ICONO: Record<string, LucideIcon> = { Ganada: CheckCircle2, Perdida: XCircle, Pausada: PauseCircle };

interface TechLeapPipelineResultadosProps {
  oportunidades: OportunidadTechLeap[];
  puedeVerValores: boolean;
  /** Hay una tarjeta arrastrándose: los resultados se vuelven destinos de soltar bien visibles. */
  arrastrando: boolean;
  renderTarjeta: (oportunidad: OportunidadTechLeap) => ReactNode;
}

function BloqueResultado({
  etapa, cantidad, porcentaje, total, abierto, arrastrando, onAlternar,
}: {
  etapa: EtapaOportunidadTechLeap;
  cantidad: number;
  porcentaje: number;
  total?: string;
  abierto: boolean;
  arrastrando: boolean;
  onAlternar: () => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: etapa });
  const estilo = ETAPA_TECH_LEAP_COLOR[etapa] ?? ETAPA_TECH_LEAP_COLOR_FALLBACK;
  const Icono = ICONO[etapa] ?? CheckCircle2;

  return (
    <div
      ref={setNodeRef}
      className={cn(
        'rounded-xl border bg-card shadow-sm transition-[box-shadow,border-color,background-color] duration-200',
        abierto ? estilo.border : 'border-border',
        arrastrando && 'border-dashed',
        isOver && 'ring-2 ring-primary/50',
        isOver ? estilo.bg : undefined,
      )}
    >
      <button
        type="button"
        onClick={onAlternar}
        aria-expanded={abierto}
        aria-controls="panel-resultados-pipeline"
        className="group flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left outline-none transition-colors hover:bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-lg', estilo.bg, estilo.text)}>
          <Icono className="h-5 w-5" aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-foreground">{etapa}</span>
          <span className="block truncate text-xs text-muted-foreground">
            {isOver ? `Suelta para mover a «${etapa}»` : `${fmtPct(porcentaje)} de los cierres${total ? ` · ${total}` : ''}`}
          </span>
        </span>
        <span className="text-2xl font-semibold tabular-nums text-foreground">{cantidad}</span>
        <ChevronDown className={cn('h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-300', abierto && 'rotate-180')} aria-hidden="true" />
      </button>
    </div>
  );
}

/** Resumen de Ganada / Perdida / Pausada sobre el tablero: conteo, peso relativo y valor; al abrir
 * uno se listan sus oportunidades. Cada bloque también acepta tarjetas arrastradas. */
export function TechLeapPipelineResultados({ oportunidades, puedeVerValores, arrastrando, renderTarjeta }: TechLeapPipelineResultadosProps) {
  const [abierta, setAbierta] = useState<EtapaOportunidadTechLeap | null>(null);

  const grupos = ETAPAS_RESULTADO_TECH_LEAP.map((etapa) => {
    const lista = oportunidades.filter((o) => o.etapa === etapa);
    return { etapa, lista, total: lista.reduce((suma, o) => suma + (o.valorEstimado || 0), 0) };
  });
  const totalCierres = grupos.reduce((suma, g) => suma + g.lista.length, 0);
  const grupoAbierto = grupos.find((g) => g.etapa === abierta);
  const estiloAbierto = abierta ? (ETAPA_TECH_LEAP_COLOR[abierta] ?? ETAPA_TECH_LEAP_COLOR_FALLBACK) : null;

  return (
    <section aria-label="Resultados de las oportunidades" className="flex flex-col gap-3">
      <div className="grid gap-3 md:grid-cols-3">
        {grupos.map((g) => (
          <BloqueResultado
            key={g.etapa}
            etapa={g.etapa}
            cantidad={g.lista.length}
            porcentaje={pct(g.lista.length, totalCierres)}
            total={puedeVerValores ? formatMonedaCop(g.total) : undefined}
            abierto={abierta === g.etapa}
            arrastrando={arrastrando}
            onAlternar={() => setAbierta((actual) => (actual === g.etapa ? null : g.etapa))}
          />
        ))}
      </div>

      {grupoAbierto && estiloAbierto && (
        <div
          id="panel-resultados-pipeline"
          className={cn('overflow-hidden rounded-xl border bg-card shadow-sm animate-in fade-in-0 slide-in-from-top-1 duration-300 motion-reduce:animate-none', estiloAbierto.border)}
        >
          <div className={cn('flex items-center justify-between gap-2 border-b px-4 py-2.5', estiloAbierto.bg, estiloAbierto.border)}>
            <h3 className={cn('text-sm font-semibold', estiloAbierto.text)}>
              {grupoAbierto.etapa} · {grupoAbierto.lista.length} {grupoAbierto.lista.length === 1 ? 'oportunidad' : 'oportunidades'}
            </h3>
            <button
              type="button"
              onClick={() => setAbierta(null)}
              aria-label={`Cerrar el listado de ${grupoAbierto.etapa}`}
              className="flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground outline-none transition-colors hover:bg-foreground/[0.06] hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          {grupoAbierto.lista.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-muted-foreground">No hay oportunidades en «{grupoAbierto.etapa}» con los filtros actuales.</p>
          ) : (
            <div className="grid max-h-[440px] gap-2 overflow-y-auto p-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {grupoAbierto.lista.map((o) => <div key={o.id}>{renderTarjeta(o)}</div>)}
            </div>
          )}
        </div>
      )}
    </section>
  );
}

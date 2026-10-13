import { useState } from 'react';
import { useDroppable } from '@dnd-kit/core';
import { CheckCircle2, ChevronDown, PauseCircle, X, XCircle, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  ETAPA_TECH_LEAP_COLOR,
  ETAPA_TECH_LEAP_COLOR_FALLBACK,
  ETAPAS_RESULTADO_TECH_LEAP,
  formatMonedaCop,
  type EtapaOportunidadTechLeap,
  type OportunidadTechLeap,
} from '../data/oportunidadesData';
import { MenuAccionesOportunidad } from './MenuAccionesOportunidad';

/** Encabezado de la tabla: fondo sólido (para que las filas no se transparenten al desplazar) con un velo gris suave y línea inferior. */
const ENCABEZADO = 'border-b border-r border-border bg-card px-3 py-2 font-medium shadow-[inset_0_0_0_999px_hsl(var(--muted)/0.45)] first:px-4';

const ICONO: Record<string, LucideIcon> = { Ganada: CheckCircle2, Perdida: XCircle, Pausada: PauseCircle };

interface TechLeapPipelineResultadosProps {
  oportunidades: OportunidadTechLeap[];
  puedeVerValores: boolean;
  /** Hay una tarjeta arrastrándose: los resultados se vuelven destinos de soltar bien visibles. */
  arrastrando: boolean;
  puedeEliminar: boolean;
  onSelectOportunidad: (oportunidad: OportunidadTechLeap) => void;
  onCambiarEtapa: (id: string, nuevaEtapa: EtapaOportunidadTechLeap) => void;
  onSolicitarEliminar: (oportunidad: OportunidadTechLeap) => void;
}

function BloqueResultado({
  etapa, cantidad, abierto, arrastrando, onAlternar,
}: {
  etapa: EtapaOportunidadTechLeap;
  cantidad: number;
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
        'rounded-xl border bg-card shadow-xs transition-[box-shadow,border-color,background-color] duration-200',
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
        className="group flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2 text-left outline-hidden transition-colors hover:bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-lg', estilo.bg, estilo.text)}>
          <Icono className="h-4 w-4" aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">
          {isOver ? `Suelta para mover a «${etapa}»` : etapa}
        </span>
        <span className="text-base font-medium tabular-nums text-foreground">{cantidad}</span>
        <ChevronDown className={cn('h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-300 motion-reduce:transition-none', abierto && 'rotate-180')} aria-hidden="true" />
      </button>
    </div>
  );
}

/** Ganada / Perdida / Pausada sobre el tablero: solo conteo; al abrir uno se despliega, con una
 * animación suave, la tabla de sus oportunidades. Cada bloque también acepta tarjetas arrastradas. */
export function TechLeapPipelineResultados({
  oportunidades, puedeVerValores, arrastrando, puedeEliminar, onSelectOportunidad, onCambiarEtapa, onSolicitarEliminar,
}: TechLeapPipelineResultadosProps) {
  const [abierta, setAbierta] = useState<EtapaOportunidadTechLeap | null>(null);
  // Se recuerda la última abierta para que el panel conserve su contenido mientras se pliega.
  const [mostrada, setMostrada] = useState<EtapaOportunidadTechLeap | null>(null);

  const alternar = (etapa: EtapaOportunidadTechLeap) => {
    const siguiente = abierta === etapa ? null : etapa;
    setAbierta(siguiente);
    if (siguiente) setMostrada(siguiente);
  };

  const grupos = ETAPAS_RESULTADO_TECH_LEAP.map((etapa) => ({ etapa, lista: oportunidades.filter((o) => o.etapa === etapa) }));
  const grupoMostrado = grupos.find((g) => g.etapa === mostrada);
  const estiloMostrado = mostrada ? (ETAPA_TECH_LEAP_COLOR[mostrada] ?? ETAPA_TECH_LEAP_COLOR_FALLBACK) : null;

  return (
    <section aria-label="Resultados de las oportunidades" className="flex flex-col">
      <div className="grid gap-3 md:grid-cols-3">
        {grupos.map((g) => (
          <BloqueResultado
            key={g.etapa}
            etapa={g.etapa}
            cantidad={g.lista.length}
            abierto={abierta === g.etapa}
            arrastrando={arrastrando}
            onAlternar={() => alternar(g.etapa)}
          />
        ))}
      </div>

      {/* Despliegue: la fila de la cuadrícula pasa de 0fr a 1fr, así la altura se anima sin medirla. */}
      <div
        id="panel-resultados-pipeline"
        aria-hidden={!abierta}
        className={cn(
          'grid transition-[grid-template-rows,opacity,margin,visibility] duration-300 ease-out motion-reduce:transition-none',
          abierta ? 'mt-3 grid-rows-[1fr] opacity-100' : 'invisible mt-0 grid-rows-[0fr] opacity-0',
        )}
      >
        <div className="min-h-0 overflow-hidden">
          {grupoMostrado && estiloMostrado && (
            <div key={grupoMostrado.etapa} className={cn('overflow-hidden rounded-xl border bg-card shadow-xs', estiloMostrado.border)}>
              <div className={cn('flex items-center justify-between gap-2 border-b px-4 py-2', estiloMostrado.bg, estiloMostrado.border)}>
                <h3 className={cn('text-sm font-medium', estiloMostrado.text)}>
                  {grupoMostrado.etapa} · {grupoMostrado.lista.length} {grupoMostrado.lista.length === 1 ? 'oportunidad' : 'oportunidades'}
                </h3>
                <button
                  type="button"
                  onClick={() => setAbierta(null)}
                  aria-label={`Cerrar el listado de ${grupoMostrado.etapa}`}
                  className="flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground outline-hidden transition-colors hover:bg-foreground/6 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              {grupoMostrado.lista.length === 0 ? (
                <p className="px-4 py-6 text-center text-sm text-muted-foreground">No hay oportunidades en «{grupoMostrado.etapa}» con los filtros actuales.</p>
              ) : (
                <div className="max-h-[320px] overflow-auto">
                  <table className="w-full min-w-[640px] border-collapse text-sm">
                    <thead className="sticky top-0 z-10 text-left text-xs font-medium tracking-wide text-muted-foreground">
                      <tr className="h-9">
                        <th scope="col" className={ENCABEZADO}>Oportunidad</th>
                        <th scope="col" className={ENCABEZADO}>Empresa</th>
                        {puedeVerValores && <th scope="col" className={cn(ENCABEZADO, 'text-right')}>Valor</th>}
                        <th scope="col" className={cn(ENCABEZADO, 'text-right')}>Perfiles</th>
                        <th scope="col" className={ENCABEZADO}>Cierre estimado</th>
                        <th scope="col" className={cn(ENCABEZADO, 'w-10 border-r-0')}><span className="sr-only">Acciones</span></th>
                      </tr>
                    </thead>
                    <tbody>
                      {grupoMostrado.lista.map((o) => (
                        <tr
                          key={o.id}
                          tabIndex={0}
                          onClick={() => onSelectOportunidad(o)}
                          onKeyDown={(e) => { if (e.key === 'Enter') onSelectOportunidad(o); }}
                          className="cursor-pointer border-b border-border/70 outline-hidden transition-colors last:border-b-0 hover:bg-muted/40 focus-visible:bg-muted/40"
                        >
                          <td className="max-w-[320px] truncate border-r border-border/70 px-4 py-2 text-foreground">{o.nombre}</td>
                          <td className="max-w-[200px] truncate border-r border-border/70 px-3 py-2 text-muted-foreground">{o.empresaNombre}</td>
                          {puedeVerValores && <td className="whitespace-nowrap border-r border-border/70 px-3 py-2 text-right tabular-nums text-foreground">{o.valorEstimado === undefined ? '—' : formatMonedaCop(o.valorEstimado)}</td>}
                          <td className="border-r border-border/70 px-3 py-2 text-right tabular-nums text-muted-foreground">{o.cantidadPerfilesEstimada || '—'}</td>
                          <td className="whitespace-nowrap border-r border-border/70 px-3 py-2 tabular-nums text-muted-foreground">{o.fechaEstimadaCierre || '—'}</td>
                          <td className="px-2 py-1 text-right">
                            <MenuAccionesOportunidad oportunidad={o} puedeEliminar={puedeEliminar} onCambiarEtapa={onCambiarEtapa} onSolicitarEliminar={onSolicitarEliminar} visible />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

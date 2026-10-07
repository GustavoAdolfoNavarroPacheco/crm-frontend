import { useState } from 'react';
import { DollarSign, Users, Star } from 'lucide-react';
import { DashboardCard } from './DashboardCard';
import { PerformanceHubDialog } from './PerformanceHubDialog';
import { useDashboardMetrics, getFormacionAvance } from '../data/dashboardMetrics';
import { useAltoElemento } from '@/hooks/useAltoElemento';
import { filasVisibles } from '@/lib/ajusteAlto';

const currencyFormatter = new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: 'COP',
  maximumFractionDigits: 0,
});

/** Medidas de la lista de avance (px): fila = nombre + barra; hueco entre filas; aviso «+N más». */
const ALTO_FILA = 28;
const HUECO_FILA = 12;
const ALTO_AVISO = 16;

export function PerformanceHub({ className }: { className?: string }) {
  const [open, setOpen] = useState(false);
  const { performanceSummary: PERFORMANCE_SUMMARY, formacionesActivas: FORMACIONES_ACTIVAS } = useDashboardMetrics();
  const { avancePromedio, activos, sesionesRealizadas, sesionesTotales, ingresos, clientes, promedio } = PERFORMANCE_SUMMARY;
  // La lista ocupa lo que queda entre el resumen y el pie: se muestran las formaciones que caben y el resto va en «+N más».
  const [refLista, altoLista] = useAltoElemento<HTMLDivElement>();
  const visibles = filasVisibles({ alto: altoLista, total: FORMACIONES_ACTIVAS.length, altoFila: ALTO_FILA, hueco: HUECO_FILA, altoAviso: ALTO_AVISO });
  const ocultas = FORMACIONES_ACTIVAS.length - visibles;

  return (
    <>
      <DashboardCard
        label="Performance Hub"
        title="Avance de formaciones e ingresos"
        className={className}
        contentClassName="flex flex-col gap-3"
        onClick={() => setOpen(true)}
      >
        <div className="shrink-0">
          <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
            Progreso de formaciones activas
          </p>

          <div className="mt-2 flex items-start justify-between gap-3">
            <div>
              <p className="text-2xl font-bold leading-none text-foreground md:text-[26px]">{avancePromedio}%</p>
              <p className="mt-1 text-[11px] text-muted-foreground">avance promedio</p>
            </div>
            <div className="shrink-0 text-right">
              <p className="text-xs font-semibold text-foreground">{activos} activas</p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                {sesionesRealizadas}/{sesionesTotales} sesiones
              </p>
            </div>
          </div>
        </div>

        <div ref={refLista} className="min-h-0 flex-1 overflow-hidden">
          <div className="flex flex-col" style={{ gap: HUECO_FILA }}>
            {FORMACIONES_ACTIVAS.slice(0, visibles).map((f) => {
              const avance = Math.round(getFormacionAvance(f));
              return (
                <div key={f.nombre}>
                  <div className="flex items-center justify-between gap-3">
                    <span className="truncate text-xs text-foreground">{f.nombre}</span>
                    <span className="shrink-0 text-xs font-semibold text-muted-foreground">{avance}%</span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                    <div className="h-full rounded-full bg-primary" style={{ width: `${avance}%` }} />
                  </div>
                </div>
              );
            })}
            {ocultas > 0 && <p className="text-[11px] text-muted-foreground">+{ocultas} {ocultas === 1 ? 'formación más' : 'formaciones más'}</p>}
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-x-5 gap-y-1 border-t pt-2.5">
          <div className="flex items-center gap-1.5">
            <DollarSign className="h-3.5 w-3.5 shrink-0 text-primary" />
            <span className="text-xs font-semibold text-foreground">{currencyFormatter.format(ingresos)}</span>
          </div>
          <div className="flex items-center gap-1.5 text-muted-foreground">
            <Users className="h-3.5 w-3.5 shrink-0" />
            <span className="text-xs">{clientes} clientes</span>
          </div>
          <div className="flex items-center gap-1.5 text-muted-foreground">
            <Star className="h-3.5 w-3.5 shrink-0" />
            <span className="text-xs">{promedio} promedio</span>
          </div>
        </div>
      </DashboardCard>

      <PerformanceHubDialog open={open} onOpenChange={setOpen} />
    </>
  );
}

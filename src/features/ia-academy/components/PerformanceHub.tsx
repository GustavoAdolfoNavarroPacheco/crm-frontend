import { useState } from 'react';
import { DollarSign, Users, Star } from 'lucide-react';
import { DashboardCard } from './DashboardCard';
import { PerformanceHubDialog } from './PerformanceHubDialog';
import { useDashboardMetrics, getFormacionAvance } from '../data/dashboardMetrics';

const currencyFormatter = new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: 'COP',
  maximumFractionDigits: 0,
});

export function PerformanceHub({ className }: { className?: string }) {
  const [open, setOpen] = useState(false);
  const { performanceSummary: PERFORMANCE_SUMMARY, formacionesActivas: FORMACIONES_ACTIVAS } = useDashboardMetrics();
  const { avancePromedio, activos, sesionesRealizadas, sesionesTotales, ingresos, clientes, promedio } = PERFORMANCE_SUMMARY;

  return (
    <>
      <DashboardCard
        label="Performance Hub"
        title="Avance de formaciones, ingresos y satisfaccion."
        className={className}
        contentClassName="flex flex-col justify-between gap-4"
        onClick={() => setOpen(true)}
      >
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
            Progreso de formaciones activas
          </p>

          <div className="mt-2 flex items-start justify-between gap-3">
            <div>
              <p className="text-2xl md:text-[26px] font-bold leading-none text-foreground">{avancePromedio}%</p>
              <p className="text-[11px] mt-1 text-muted-foreground">avance promedio</p>
            </div>
            <div className="text-right shrink-0">
              <p className="text-xs font-semibold text-foreground">{activos} activas</p>
              <p className="text-[11px] mt-0.5 text-muted-foreground">
                {sesionesRealizadas}/{sesionesTotales} sesiones
              </p>
            </div>
          </div>

          <div className="mt-4 flex flex-col gap-3">
            {FORMACIONES_ACTIVAS.map((f) => {
              const avance = Math.round(getFormacionAvance(f));
              return (
                <div key={f.nombre}>
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs truncate text-foreground">{f.nombre}</span>
                    <span className="text-xs font-semibold shrink-0 text-muted-foreground">{avance}%</span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full rounded-full overflow-hidden bg-muted">
                    <div className="h-full rounded-full bg-primary" style={{ width: `${avance}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 border-t">
          <div className="flex items-center gap-1.5 pt-3">
            <DollarSign className="h-3.5 w-3.5 shrink-0 text-primary" />
            <span className="text-xs font-semibold text-foreground">{currencyFormatter.format(ingresos)}</span>
          </div>
          <div className="flex items-center gap-1.5 pt-3 text-muted-foreground">
            <Users className="h-3.5 w-3.5 shrink-0" />
            <span className="text-xs">{clientes} clientes</span>
          </div>
          <div className="flex items-center gap-1.5 pt-3 text-muted-foreground">
            <Star className="h-3.5 w-3.5 shrink-0" />
            <span className="text-xs">{promedio} promedio</span>
          </div>
        </div>
      </DashboardCard>

      <PerformanceHubDialog open={open} onOpenChange={setOpen} />
    </>
  );
}

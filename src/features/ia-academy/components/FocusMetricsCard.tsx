import { useState } from 'react';
import { DashboardCard } from './DashboardCard';
import { FocusMetricsDialog } from './FocusMetricsDialog';
import { useDashboardMetrics } from '../data/dashboardMetrics';

export function FocusMetricsCard({ className }: { className?: string }) {
  const [open, setOpen] = useState(false);
  const { focusMetrics: FOCUS_METRICS } = useDashboardMetrics();

  return (
    <>
      <DashboardCard
        label="En Foco"
        title="Métricas clave"
        className={className}
        contentClassName="flex flex-col justify-between gap-3"
        onClick={() => setOpen(true)}
      >
        {FOCUS_METRICS.map((metric) => (
          <div key={metric.key}>
            <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{metric.label}</p>
            <div className="mt-1 flex items-baseline justify-between gap-2">
              <span className="text-sm font-bold truncate text-foreground">{metric.nombre}</span>
              <span className="text-sm font-bold shrink-0 text-foreground">{metric.valor}</span>
            </div>
            <p className="text-[11px] mt-0.5 text-muted-foreground">{metric.detalle}</p>
            <div className="mt-1.5 h-1.5 w-full rounded-full overflow-hidden bg-muted">
              <div className="h-full rounded-full bg-primary" style={{ width: `${metric.progreso}%` }} />
            </div>
          </div>
        ))}
      </DashboardCard>

      <FocusMetricsDialog open={open} onOpenChange={setOpen} />
    </>
  );
}

import { useState } from 'react';
import { DashboardCard } from './DashboardCard';
import { FocusMetricsDialog } from './FocusMetricsDialog';
import { useDashboardMetrics } from '../data/dashboardMetrics';
import { useAltoElemento } from '@/hooks/useAltoElemento';
import { cn } from '@/lib/utils';

/** Alto mínimo por métrica para que quepa también la línea de detalle; por debajo solo se muestra lo esencial. */
const ALTO_METRICA_CON_DETALLE = 66;

export function FocusMetricsCard({ className }: { className?: string }) {
  const [open, setOpen] = useState(false);
  const { focusMetrics: FOCUS_METRICS } = useDashboardMetrics();
  const [refContenido, alto] = useAltoElemento<HTMLDivElement>();
  // El contenido se reparte en partes iguales: cada métrica recibe su porción del alto disponible.
  const altoPorMetrica = FOCUS_METRICS.length > 0 ? alto / FOCUS_METRICS.length : 0;
  const conDetalle = alto <= 0 || altoPorMetrica >= ALTO_METRICA_CON_DETALLE;

  return (
    <>
      <DashboardCard
        label="En Foco"
        title="Métricas clave"
        className={className}
        contentClassName="flex flex-col justify-between gap-2 overflow-hidden"
        contenidoRef={refContenido}
        onClick={() => setOpen(true)}
      >
        {FOCUS_METRICS.map((metric) => (
          <div key={metric.key} className="min-h-0">
            <p className="truncate text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{metric.label}</p>
            <div className={cn('flex items-baseline justify-between gap-2', conDetalle ? 'mt-1' : 'mt-0.5')}>
              <span className="truncate text-sm font-bold text-foreground">{metric.nombre}</span>
              <span className="shrink-0 text-sm font-bold text-foreground">{metric.valor}</span>
            </div>
            {conDetalle && <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{metric.detalle}</p>}
            <div className={cn('h-1.5 w-full overflow-hidden rounded-full bg-muted', conDetalle ? 'mt-1.5' : 'mt-1')}>
              <div className="h-full rounded-full bg-primary" style={{ width: `${metric.progreso}%` }} />
            </div>
          </div>
        ))}
      </DashboardCard>

      <FocusMetricsDialog open={open} onOpenChange={setOpen} />
    </>
  );
}

import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { useDashboardMetrics } from '../data/dashboardMetrics';

interface FocusMetricsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Detalle de las 3 métricas de "En Foco" (modalidad top, tipo de plan, gratuitas) — antes este
 * diálogo mostraba solo la distribución de "Tipo de plan" sin importar en cuál de las 3 tarjetas
 * hiciera clic el usuario, dejando "Modalidad top" y "Gratuitas" sin ningún detalle. */
export function FocusMetricsDialog({ open, onOpenChange }: FocusMetricsDialogProps) {
  const { focusMetrics: FOCUS_METRICS, planesDistribucion: PLANES_DISTRIBUCION } = useDashboardMetrics();
  const totalPlanes = PLANES_DISTRIBUCION.reduce((acc, p) => acc + p.formaciones, 0);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Métricas en foco</DialogTitle>
          <DialogDescription>Detalle de las métricas destacadas del período seleccionado.</DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4">
          {FOCUS_METRICS.map((metric) => (
            <div key={metric.key}>
              <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{metric.label}</p>
              <div className="mt-1 flex items-baseline justify-between gap-3">
                <span className="text-sm font-semibold text-foreground">{metric.nombre}</span>
                <span className="text-sm font-semibold text-foreground shrink-0">{metric.valor}</span>
              </div>
              <p className="text-xs mt-0.5 text-muted-foreground">{metric.detalle}</p>
              <div className="mt-2 h-1.5 w-full rounded-full overflow-hidden bg-muted">
                <div className="h-full rounded-full bg-primary" style={{ width: `${metric.progreso}%` }} />
              </div>
            </div>
          ))}

          <div className="border-t pt-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              Distribución por plan
            </p>
            <div className="mt-2 flex flex-col gap-3">
              {PLANES_DISTRIBUCION.map((plan) => {
                const porcentaje = totalPlanes > 0 ? (plan.formaciones / totalPlanes) * 100 : 0;
                return (
                  <div key={plan.nombre}>
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="text-sm font-semibold text-foreground">{plan.nombre}</span>
                      <span className="text-sm font-semibold text-foreground shrink-0">{plan.formaciones} formaciones</span>
                    </div>
                    <div className="mt-2 h-1.5 w-full rounded-full overflow-hidden bg-muted">
                      <div className="h-full rounded-full bg-primary" style={{ width: `${porcentaje}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

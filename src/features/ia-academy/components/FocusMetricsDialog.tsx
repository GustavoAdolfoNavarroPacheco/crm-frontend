import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { useDashboardMetrics } from '../data/dashboardMetrics';

interface FocusMetricsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Detalle de "Tipo de plan": cuántas formaciones tiene cada plan. */
export function FocusMetricsDialog({ open, onOpenChange }: FocusMetricsDialogProps) {
  const { planesDistribucion: PLANES_DISTRIBUCION } = useDashboardMetrics();
  const total = PLANES_DISTRIBUCION.reduce((acc, p) => acc + p.formaciones, 0);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Tipo de plan</DialogTitle>
          <DialogDescription>Distribución por plan según la cantidad de formaciones.</DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4">
          {PLANES_DISTRIBUCION.map((plan) => {
            const porcentaje = total > 0 ? (plan.formaciones / total) * 100 : 0;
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
      </DialogContent>
    </Dialog>
  );
}

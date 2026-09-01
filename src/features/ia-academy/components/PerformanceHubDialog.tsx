import { ChevronDown, DollarSign, Users, Star } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { useDashboardMetrics, getFormacionAvance } from '../data/dashboardMetrics';

interface PerformanceHubDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const currencyFormatter = new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: 'COP',
  maximumFractionDigits: 0,
});

/**
 * Detalle de "Performance Hub": resumen general (formaciones activas, avance
 * promedio, sesiones completadas, ingresos, clientes y promedio — las mismas 6
 * cifras que ya se ven en la tarjeta, para que el diálogo no omita nada de lo
 * que el usuario vio al hacer clic) y el avance individual de cada formación,
 * con su próxima sesión — la lista se desplaza cuando hay más formaciones de
 * las que caben en el panel visible.
 */
export function PerformanceHubDialog({ open, onOpenChange }: PerformanceHubDialogProps) {
  const { performanceSummary: PERFORMANCE_SUMMARY, formacionesActivas: FORMACIONES_ACTIVAS } = useDashboardMetrics();
  const { activos, avancePromedio, sesionesRealizadas, sesionesTotales, ingresos, clientes, promedio } =
    PERFORMANCE_SUMMARY;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Progreso de formaciones activas</DialogTitle>
          <DialogDescription>
            Avance de sesiones completadas sobre el total de cada formación activa.
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-3 gap-3 rounded-lg border bg-muted/30 p-3">
          <div className="text-center">
            <p className="text-lg font-bold text-foreground">{activos}</p>
            <p className="text-[10px] text-muted-foreground mt-0.5 leading-tight">Formaciones activas</p>
          </div>
          <div className="text-center border-x">
            <p className="text-lg font-bold text-foreground">{avancePromedio}%</p>
            <p className="text-[10px] text-muted-foreground mt-0.5 leading-tight">Avance promedio</p>
          </div>
          <div className="text-center">
            <p className="text-lg font-bold text-foreground">
              {sesionesRealizadas}/{sesionesTotales}
            </p>
            <p className="text-[10px] text-muted-foreground mt-0.5 leading-tight">Sesiones completadas</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-lg border bg-muted/30 p-3">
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

        <div className="relative">
          <div className="custom-scrollbar flex flex-col gap-4 max-h-[220px] overflow-y-auto pr-2">
            {FORMACIONES_ACTIVAS.map((f) => {
              const avance = getFormacionAvance(f);
              return (
                <div key={f.nombre}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-foreground truncate">{f.nombre}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">Próxima sesión: {f.proximaSesion}</p>
                    </div>
                    <span className="text-sm font-semibold text-foreground shrink-0">{avance.toFixed(1)}%</span>
                  </div>
                  <div className="mt-2 h-1.5 w-full rounded-full overflow-hidden bg-muted">
                    <div className="h-full rounded-full bg-primary" style={{ width: `${avance}%` }} />
                  </div>
                  <p className="mt-1.5 text-xs text-muted-foreground">
                    {f.sesionesCompletadas} de {f.sesionesTotales} sesiones completadas
                  </p>
                </div>
              );
            })}
          </div>
          <ChevronDown className="absolute -bottom-1 right-0 h-4 w-4 text-muted-foreground/60 pointer-events-none" />
        </div>
      </DialogContent>
    </Dialog>
  );
}

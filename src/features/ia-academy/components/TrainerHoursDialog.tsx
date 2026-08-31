import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { useDashboardMetrics } from '../data/dashboardMetrics';

interface TrainerHoursDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * Detalle de "Horas por Trainer": quiénes atienden más estudiantes y cómo se
 * reparte la carga horaria entre los formadores, ampliando lo que la tarjeta
 * (solo el donut + leyenda) no alcanza a mostrar.
 */
export function TrainerHoursDialog({ open, onOpenChange }: TrainerHoursDialogProps) {
  const { trainersHoras: TRAINERS_HORAS } = useDashboardMetrics();
  const porEstudiantes = [...TRAINERS_HORAS].sort((a, b) => b.estudiantes - a.estudiantes);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Horas por trainer</DialogTitle>
          <DialogDescription>Top formadores con mayor carga horaria.</DialogDescription>
        </DialogHeader>

        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Estudiantes atendidos</p>
          <div className="mt-2 flex flex-col gap-2">
            {porEstudiantes.map((t) => (
              <div key={t.nombre} className="flex items-center justify-between gap-3 text-sm">
                <span className="truncate text-foreground">{t.nombre}</span>
                <span className="shrink-0 text-muted-foreground">{t.estudiantes} estudiantes</span>
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-4 border-t pt-4">
          {TRAINERS_HORAS.map((t) => (
            <div key={t.nombre}>
              <div className="flex items-baseline justify-between gap-3">
                <span className="truncate text-sm font-semibold text-foreground">{t.nombre}</span>
                <span className="shrink-0 text-sm font-semibold text-foreground">{t.horas}h</span>
              </div>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                <div className="h-full rounded-full" style={{ width: `${t.porcentaje}%`, backgroundColor: t.color }} />
              </div>
              <p className="mt-1.5 text-xs text-muted-foreground">{t.porcentaje}% de la carga horaria</p>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}

import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { INGRESOS_DETALLE } from '../data/mockData';

interface RevenueDetailDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const currencyFormatter = new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: 'COP',
  maximumFractionDigits: 0,
});

/**
 * Detalle de "Ingresos": desglosa el monto y el % del total que representa
 * cada categoría (individual/empresa), y el costo por participante de cada una.
 */
export function RevenueDetailDialog({ open, onOpenChange }: RevenueDetailDialogProps) {
  const { individual, empresa } = INGRESOS_DETALLE;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Detalle de ingresos</DialogTitle>
          <DialogDescription>Comparativo entre ingresos individuales y corporativos.</DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-lg border p-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Individual</p>
            <p className="mt-1.5 text-xl font-bold text-foreground">{currencyFormatter.format(individual.monto)}</p>
            <p className="mt-1 text-xs text-muted-foreground">{individual.porcentaje.toFixed(1)}% del total</p>
          </div>
          <div className="rounded-lg border p-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Empresa</p>
            <p className="mt-1.5 text-xl font-bold text-foreground">{currencyFormatter.format(empresa.monto)}</p>
            <p className="mt-1 text-xs text-muted-foreground">{empresa.porcentaje.toFixed(1)}% del total</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 border-t pt-4">
          <div>
            <p className="text-xs text-muted-foreground">Costo por participante individual</p>
            <p className="mt-1 text-base font-semibold text-foreground">
              {currencyFormatter.format(individual.costoPorParticipante)}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">{individual.participantes} participantes</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Costo por participante empresa</p>
            <p className="mt-1 text-base font-semibold text-foreground">
              {currencyFormatter.format(empresa.costoPorParticipante)}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">{empresa.participantes} participantes</p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

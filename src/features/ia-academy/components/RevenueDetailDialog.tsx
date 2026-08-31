import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { useDashboardMetrics } from '../data/dashboardMetrics';

interface RevenueDetailDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const currencyFormatter = new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: 'COP',
  maximumFractionDigits: 0,
});

/** Un monto en $0 se lee como un vacío en el layout junto a cifras grandes — se atenúa como "—" en vez de "$0". */
function Monto({ value }: { value: number }) {
  const isZero = value === 0;
  return (
    <p className={cn('mt-1.5 text-lg font-bold', isZero ? 'text-muted-foreground/50' : 'text-foreground')}>
      {isZero ? '—' : currencyFormatter.format(value)}
    </p>
  );
}

/** Mismo tratamiento de tarjeta (borde + fondo) para los 4 bloques, sin importar si son montos o costos por participante. */
function StatCard({ eyebrow, label, children }: { eyebrow?: string; label?: string; children: React.ReactNode }) {
  return (
    <div className="rounded-lg border p-3">
      {eyebrow && <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{eyebrow}</p>}
      {label && <p className="text-xs text-muted-foreground">{label}</p>}
      {children}
    </div>
  );
}

/**
 * Detalle de "Ingresos": desglosa el monto y el % del total que representa
 * cada categoría (individual/empresa), y el costo por participante de cada una.
 */
export function RevenueDetailDialog({ open, onOpenChange }: RevenueDetailDialogProps) {
  const { ingresosDetalle: INGRESOS_DETALLE } = useDashboardMetrics();
  const { individual, empresa } = INGRESOS_DETALLE;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Detalle de ingresos</DialogTitle>
          <DialogDescription>Comparativo entre ingresos individuales y corporativos.</DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-2 gap-3">
          <StatCard eyebrow="Individual">
            <Monto value={individual.monto} />
            <p className="mt-1 text-xs text-muted-foreground">{individual.porcentaje.toFixed(1)}% del total</p>
          </StatCard>
          <StatCard eyebrow="Empresa">
            <Monto value={empresa.monto} />
            <p className="mt-1 text-xs text-muted-foreground">{empresa.porcentaje.toFixed(1)}% del total</p>
          </StatCard>

          <StatCard label="Costo por participante individual">
            <Monto value={individual.costoPorParticipante} />
            <p className="mt-1 text-xs text-muted-foreground">{individual.participantes} participantes</p>
          </StatCard>
          <StatCard label="Costo por participante empresa">
            <Monto value={empresa.costoPorParticipante} />
            <p className="mt-1 text-xs text-muted-foreground">{empresa.participantes} participantes</p>
          </StatCard>
        </div>
      </DialogContent>
    </Dialog>
  );
}

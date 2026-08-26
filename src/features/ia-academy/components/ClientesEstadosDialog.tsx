import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import {
  CLIENTES_ESTADOS,
  getClientesTotal,
  getEstadoPorcentaje,
  getConversion,
  getFinalizacion,
  getPerdida,
} from '../data/mockData';

interface ClientesEstadosDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const formadosCantidad = CLIENTES_ESTADOS.find((e) => e.key === 'formados')?.cantidad ?? 0;

const KPIS = [
  { key: 'conversion', label: 'Conversión', valor: getConversion(), detalle: `${formadosCantidad} formados de ${getClientesTotal()} clientes` },
  { key: 'finalizacion', label: 'Finalización', valor: getFinalizacion(), detalle: 'Sobre clientes que ya avanzaron más allá de interesado' },
  { key: 'perdida', label: 'Pérdida', valor: getPerdida(), detalle: 'Retirados + desertó sobre clientes accionables' },
];

/**
 * Detalle de "Resumen": snapshot actual de clientes por estado (no un embudo
 * histórico), más los 3 indicadores derivados de esa misma distribución.
 */
export function ClientesEstadosDialog({ open, onOpenChange }: ClientesEstadosDialogProps) {
  const total = getClientesTotal();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Estados de clientes</DialogTitle>
          <DialogDescription>Snapshot actual de clientes creados en el período seleccionado.</DialogDescription>
        </DialogHeader>

        <div className="rounded-lg border bg-muted/30 p-3">
          <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Cómo leer esta métrica</p>
          <p className="mt-1.5 text-xs text-muted-foreground leading-relaxed">
            Muestra el estado actual de los clientes registrados en el período seleccionado. No representa un paso
            histórico entre etapas, sino una distribución actual por estado.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-3">
          {KPIS.map((kpi) => (
            <div key={kpi.key} className="rounded-lg border p-3">
              <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{kpi.label}</p>
              <p className="mt-1.5 text-xl font-bold text-foreground">{kpi.valor.toFixed(1)}%</p>
              <p className="mt-1 text-[11px] text-muted-foreground leading-snug">{kpi.detalle}</p>
            </div>
          ))}
        </div>

        <div>
          <p className="text-sm font-semibold text-foreground">Distribución por estado</p>
          <p className="text-xs text-muted-foreground mt-0.5">Base analizada: {total} clientes</p>

          <div className="mt-3 grid grid-cols-2 gap-3">
            {CLIENTES_ESTADOS.map((estado) => {
              const porcentaje = getEstadoPorcentaje(estado);
              return (
                <div key={estado.key} className="rounded-lg border p-3">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-sm font-semibold text-foreground truncate">{estado.nombre}</span>
                    <span className="text-sm font-semibold text-foreground shrink-0">{estado.cantidad}</span>
                  </div>
                  <p className="text-[11px] text-muted-foreground mt-0.5">{porcentaje.toFixed(1)}% del total</p>
                  <div className="mt-2 h-1.5 w-full rounded-full overflow-hidden bg-muted">
                    <div className="h-full rounded-full" style={{ width: `${porcentaje}%`, backgroundColor: estado.color }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

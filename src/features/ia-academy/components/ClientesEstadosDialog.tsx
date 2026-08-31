import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { useDashboardMetrics } from '../data/dashboardMetrics';

interface ClientesEstadosDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * Detalle de "Resumen": snapshot actual de estudiantes por estado (no un embudo
 * histórico), más los 3 indicadores derivados de esa misma distribución.
 */
export function ClientesEstadosDialog({ open, onOpenChange }: ClientesEstadosDialogProps) {
  const { clientesEstados: CLIENTES_ESTADOS, totalEstudiantes: total, conversion, finalizacion, perdida } = useDashboardMetrics();
  const formadosCantidad = CLIENTES_ESTADOS.find((e) => e.key === 'formado')?.cantidad ?? 0;

  const KPIS = [
    { key: 'conversion', label: 'Conversión', valor: conversion, detalle: `${formadosCantidad} formados de ${total} estudiantes` },
    { key: 'finalizacion', label: 'Finalización', valor: finalizacion, detalle: 'Sobre estudiantes que ya avanzaron más allá de "Sin iniciar"' },
    { key: 'perdida', label: 'Pérdida', valor: perdida, detalle: 'Retirados sobre estudiantes accionables' },
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Estados de estudiantes</DialogTitle>
          <DialogDescription>Snapshot actual de estudiantes registrados.</DialogDescription>
        </DialogHeader>

        <div className="rounded-lg border bg-muted/30 p-3">
          <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Cómo leer esta métrica</p>
          <p className="mt-1.5 text-xs text-muted-foreground leading-relaxed">
            Muestra el estado actual de los estudiantes registrados. No representa un paso histórico entre etapas,
            sino una distribución actual por estado.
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
          <p className="text-xs text-muted-foreground mt-0.5">Base analizada: {total} estudiantes</p>

          <div className="mt-3 grid grid-cols-2 gap-3">
            {CLIENTES_ESTADOS.map((estado) => {
              const porcentaje = total > 0 ? (estado.cantidad / total) * 100 : 0;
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

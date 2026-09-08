import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Calendar, Link2, Pencil, Trash2, User, UserCog, AlertTriangle, CheckCircle2 } from 'lucide-react';
import {
  TareaTechLeap,
  PRIORIDAD_TAREA_TECH_LEAP_STYLES,
  ESTADO_TAREA_TECH_LEAP_STYLES,
  esTareaTechLeapVencida,
  formatVencimientoRelativo,
  fechaSoloDiaALocal,
} from '../data/tareasTechLeapData';
import { cn } from '@/lib/utils';

interface TareaDetalleDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tarea: TareaTechLeap | null;
  onEditar: (tarea: TareaTechLeap) => void;
  onEliminar: (tarea: TareaTechLeap) => void;
}

/** Ficha de solo lectura de una Tarea — se abre al hacer click en la tarjeta (tablero) o en la
 * fila (lista); antes ese click abría directamente el formulario de edición, lo que llevaba a
 * cambios accidentales solo por querer ver el detalle. Editar/Eliminar quedan como acciones
 * explícitas en el pie, delegadas al padre: éste cierra esta ficha y abre `TareaDialog` en modo
 * edición, o dispara el flujo de confirmación de borrado ya existente. */
export function TareaDetalleDialog({ open, onOpenChange, tarea, onEditar, onEliminar }: TareaDetalleDialogProps) {
  if (!tarea) return null;

  const estiloPrioridad = PRIORIDAD_TAREA_TECH_LEAP_STYLES[tarea.prioridad];
  const estiloEstado = ESTADO_TAREA_TECH_LEAP_STYLES[tarea.estado];
  const vencida = esTareaTechLeapVencida(tarea);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex flex-wrap items-center gap-2">
            <span className={cn('inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold', estiloEstado.badge)}>
              <span className={cn('h-1.5 w-1.5 rounded-full', estiloEstado.dot)} />
              {tarea.estado}
            </span>
            <span className={cn('inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold', estiloPrioridad.badge)}>
              {tarea.prioridad}
            </span>
          </div>
          <DialogTitle className="text-lg font-bold text-foreground mt-1">{tarea.titulo}</DialogTitle>
        </DialogHeader>

        <div className="flex flex-col gap-3 text-xs">
          {tarea.descripcion && (
            <p className="rounded-lg border border-border bg-card p-3 text-foreground shadow-sm">{tarea.descripcion}</p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex items-center gap-2 rounded-lg border border-border bg-card p-3 shadow-sm">
              <UserCog className="h-4 w-4 shrink-0 text-primary" />
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Asignada a</p>
                <p className="truncate font-medium text-foreground">{tarea.responsable}</p>
              </div>
            </div>

            <div className="flex items-center gap-2 rounded-lg border border-border bg-card p-3 shadow-sm">
              {vencida ? <AlertTriangle className="h-4 w-4 shrink-0 text-destructive" /> : <Calendar className="h-4 w-4 shrink-0 text-primary" />}
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Vencimiento</p>
                <p className={cn('truncate font-medium', vencida ? 'text-destructive' : 'text-foreground')}>
                  {formatVencimientoRelativo(tarea)} · {fechaSoloDiaALocal(tarea.fechaVencimiento).toLocaleDateString('es-CO')}
                </p>
              </div>
            </div>

            {tarea.entidadNombre && (
              <div className="flex items-center gap-2 rounded-lg border border-border bg-card p-3 shadow-sm">
                <Link2 className="h-4 w-4 shrink-0 text-primary" />
                <div className="min-w-0">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Relacionada con</p>
                  <p className="truncate font-medium text-foreground">{tarea.entidadTipo} · {tarea.entidadNombre}</p>
                </div>
              </div>
            )}

            <div className="flex items-center gap-2 rounded-lg border border-border bg-card p-3 shadow-sm">
              <User className="h-4 w-4 shrink-0 text-primary" />
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Creada por</p>
                <p className="truncate font-medium text-foreground">{tarea.creadoPor}</p>
              </div>
            </div>

            {tarea.fechaCompletada && (
              <div className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-3 shadow-sm">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <div className="min-w-0">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Completada el</p>
                  <p className="truncate font-medium text-foreground">{new Date(tarea.fechaCompletada).toLocaleString('es-CO')}</p>
                </div>
              </div>
            )}
          </div>
        </div>

        <DialogFooter className="mt-2 gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)}>Cerrar</Button>
          <Button type="button" variant="outline" size="sm" className="gap-1.5 text-destructive hover:text-destructive" onClick={() => onEliminar(tarea)}>
            <Trash2 className="h-3.5 w-3.5" /> Eliminar
          </Button>
          <Button type="button" size="sm" className="gap-1.5" onClick={() => onEditar(tarea)}>
            <Pencil className="h-3.5 w-3.5" /> Editar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

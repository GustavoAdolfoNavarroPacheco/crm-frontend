import type { ReactNode } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Calendar, Link2, Pencil, Trash2, User, UserCog, AlertTriangle, CheckCircle2, Clock, AlignLeft } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useData } from '@/contexts/DataContext';
import {
  TareaTechLeap,
  PRIORIDAD_TAREA_TECH_LEAP_STYLES,
  ESTADO_TAREA_TECH_LEAP_STYLES,
  esTareaTechLeapVencida,
  formatVencimientoRelativo,
  fechaSoloDiaALocal,
} from '../data/tareasTechLeapData';
import { cn } from '@/lib/utils';
import { EtiquetaEstado } from './pagina/EtiquetaEstado';

interface TareaDetalleDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tarea: TareaTechLeap | null;
  onEditar: (tarea: TareaTechLeap) => void;
  onEliminar: (tarea: TareaTechLeap) => void;
}

const formatoFechaLarga = new Intl.DateTimeFormat('es-CO', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const formatoFechaHora = new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });

function fechaHora(valor: Date | string | undefined): string | null {
  if (!valor) return null;
  const fecha = valor instanceof Date ? valor : new Date(valor);
  return Number.isNaN(fecha.getTime()) ? null : formatoFechaHora.format(fecha);
}

/** Fila de la ficha: etiqueta a la izquierda y valor completo (sin truncar) a la derecha. */
function Fila({ icon: Icon, label, children, tono }: { icon: LucideIcon; label: string; children: ReactNode; tono?: 'alerta' | 'exito' }) {
  return (
    <div className="grid grid-cols-1 gap-1 px-4 py-3 sm:grid-cols-[150px_1fr] sm:gap-4">
      <dt className="flex items-center gap-2 text-xs text-muted-foreground">
        <Icon
          className={cn(
            'h-3.5 w-3.5 shrink-0',
            tono === 'alerta' ? 'text-destructive/70' : tono === 'exito' ? 'text-emerald-600/80 dark:text-emerald-400' : 'text-primary/70',
          )}
          aria-hidden="true"
        />
        {label}
      </dt>
      <dd className="min-w-0 wrap-break-word text-sm text-foreground">{children}</dd>
    </div>
  );
}

/** Persona con su nombre (si está registrado en Usuarios) y el correo debajo, completos. */
function Persona({ email, nombre }: { email: string; nombre?: string }) {
  return (
    <span className="flex min-w-0 flex-col">
      <span>{nombre || email}</span>
      {nombre && <span className="break-all text-xs text-muted-foreground">{email}</span>}
    </span>
  );
}

/** Ficha de solo lectura de una Tarea — se abre al hacer click en la tarjeta (tablero) o en la
 * fila (lista); antes ese click abría directamente el formulario de edición, lo que llevaba a
 * cambios accidentales solo por querer ver el detalle. Editar/Eliminar quedan como acciones
 * explícitas en el pie, delegadas al padre: éste cierra esta ficha y abre `TareaDialog` en modo
 * edición, o dispara el flujo de confirmación de borrado ya existente. Todos los valores se
 * muestran completos (con salto de línea), nunca truncados. */
export function TareaDetalleDialog({ open, onOpenChange, tarea, onEditar, onEliminar }: TareaDetalleDialogProps) {
  const { allowedUsers } = useData();
  if (!tarea) return null;

  const nombreDe = (email: string) => allowedUsers.find((u) => u.email.toLowerCase() === email.toLowerCase())?.nombre?.trim() || undefined;
  const estiloPrioridad = PRIORIDAD_TAREA_TECH_LEAP_STYLES[tarea.prioridad];
  const estiloEstado = ESTADO_TAREA_TECH_LEAP_STYLES[tarea.estado];
  const vencida = esTareaTechLeapVencida(tarea);
  const creada = fechaHora(tarea.createdAt);
  const actualizada = fechaHora(tarea.updatedAt);
  const completada = fechaHora(tarea.fechaCompletada);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90vh] max-w-xl flex-col gap-0 overflow-hidden p-0 [&>button.absolute]:top-[18px]">
        <DialogHeader className="shrink-0 space-y-0 border-b border-border px-6 pb-3.5 pt-4 pr-14 text-left">
          {/* Una sola fila: el título ocupa el ancho disponible y las etiquetas van a su derecha, en el eje de la X. */}
          <div className="flex items-start gap-4">
            <DialogTitle className="min-w-0 flex-1 wrap-break-word text-base font-medium leading-5 text-foreground">{tarea.titulo}</DialogTitle>
            <div className="-mt-0.5 flex shrink-0 items-center gap-2">
              <EtiquetaEstado estilo={estiloEstado.badge}>{tarea.estado}</EtiquetaEstado>
              <EtiquetaEstado estilo={estiloPrioridad.badge}>Prioridad {tarea.prioridad.toLowerCase()}</EtiquetaEstado>
            </div>
          </div>
          <DialogDescription className="sr-only">Detalle de la tarea</DialogDescription>
        </DialogHeader>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-6 py-5">
          <section className="space-y-2">
            <h3 className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
              <AlignLeft className="h-3.5 w-3.5 text-primary/70" aria-hidden="true" />
              Descripción
            </h3>
            {tarea.descripcion?.trim() ? (
              <p className="whitespace-pre-wrap wrap-break-word rounded-lg border border-border bg-muted/30 px-4 py-3 text-sm leading-relaxed text-foreground">
                {tarea.descripcion}
              </p>
            ) : (
              <p className="rounded-lg border border-dashed border-border px-4 py-3 text-sm text-muted-foreground">Sin descripción.</p>
            )}
          </section>

          <dl className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-card">
            <Fila icon={UserCog} label="Asignada a">
              <Persona email={tarea.responsable} nombre={nombreDe(tarea.responsable)} />
            </Fila>
            <Fila icon={vencida ? AlertTriangle : Calendar} label="Vencimiento" tono={vencida ? 'alerta' : undefined}>
              <span className="flex flex-col">
                {/* En una completada el texto relativo solo repetiría "Completada": basta la fecha. */}
                {tarea.estado !== 'Completada' && (
                  <span className={cn(vencida && 'text-destructive/80')}>{formatVencimientoRelativo(tarea)}</span>
                )}
                <span className={cn('first-letter:uppercase', tarea.estado !== 'Completada' && 'text-xs text-muted-foreground')}>
                  {formatoFechaLarga.format(fechaSoloDiaALocal(tarea.fechaVencimiento))}
                </span>
              </span>
            </Fila>
            {tarea.entidadNombre && (
              <Fila icon={Link2} label="Relacionada con">
                <span className="flex flex-col">
                  <span>{tarea.entidadNombre}</span>
                  <span className="text-xs text-muted-foreground">{tarea.entidadTipo}</span>
                </span>
              </Fila>
            )}
            <Fila icon={User} label="Creada por">
              <Persona email={tarea.creadoPor} nombre={nombreDe(tarea.creadoPor)} />
            </Fila>
            {completada && (
              <Fila icon={CheckCircle2} label="Completada el" tono="exito">
                {completada}
              </Fila>
            )}
            {(creada || actualizada) && (
              <Fila icon={Clock} label="Registro">
                <span className="flex flex-col text-xs text-muted-foreground">
                  {creada && <span>Creada el {creada}</span>}
                  {actualizada && <span>Última actualización el {actualizada}</span>}
                </span>
              </Fila>
            )}
          </dl>
        </div>

        <DialogFooter className="shrink-0 gap-2 border-t border-border px-6 py-4">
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

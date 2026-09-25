import type { ReactNode } from 'react';
import { Clock, Loader2, Save, type LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { InputFecha } from '@/components/shared/formulario/InputFecha';
import { cn } from '@/lib/utils';

interface TarjetaFaseProps {
  icon: LucideIcon;
  titulo: string;
  descripcion?: string;
  /** Acciones del encabezado, a la derecha (p. ej. "Agregar"). */
  acciones?: ReactNode;
  /** Pie de la fase — normalmente <PieFase />. */
  pie?: ReactNode;
  className?: string;
  children: ReactNode;
}

/**
 * Tarjeta estándar de una fase del seguimiento de proyectos (mismo lenguaje que Proyección y
 * Trazabilidad): encabezado con ícono, título y para qué sirve; cuerpo; y un pie fijo abajo.
 */
export function TarjetaFase({ icon: Icon, titulo, descripcion, acciones, pie, className, children }: TarjetaFaseProps) {
  return (
    <section
      className={cn(
        'w-full overflow-hidden rounded-xl border border-border bg-card shadow-sm animate-in fade-in-0 slide-in-from-bottom-1 duration-300 motion-reduce:animate-none',
        className,
      )}
    >
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-border px-6 py-5">
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-inset ring-primary/15">
            <Icon className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 className="text-base font-semibold leading-tight text-foreground">{titulo}</h2>
            {descripcion && <p className="mt-1 text-[13px] text-muted-foreground">{descripcion}</p>}
          </div>
        </div>
        {acciones && <div className="flex flex-wrap items-center gap-2">{acciones}</div>}
      </header>
      <div className="px-6 py-6">{children}</div>
      {pie}
    </section>
  );
}

interface PieFaseProps {
  /** Fecha de realización de la fase (yyyy-mm-dd). Sin `onFecha` no se muestra el campo. */
  fecha?: string;
  onFecha?: (valor: string) => void;
  fechaMin?: string;
  fechaMax?: string;
  /** Id del campo de fecha (único por fase). */
  idFecha?: string;
  ultimoGuardado?: Date | string | null;
  onGuardar: () => void;
  guardando: boolean;
  textoGuardar?: string;
  deshabilitado?: boolean;
}

/**
 * Pie estándar de una fase: fecha de realización y último guardado a la izquierda, "Guardar
 * fase" a la derecha — siempre en el mismo lugar en todas las fases.
 */
export function PieFase({
  fecha,
  onFecha,
  fechaMin,
  fechaMax,
  idFecha = 'fecha-realizacion',
  ultimoGuardado,
  onGuardar,
  guardando,
  textoGuardar = 'Guardar fase',
  deshabilitado = false,
}: PieFaseProps) {
  const guardado = ultimoGuardado ? new Date(ultimoGuardado) : null;
  return (
    <footer className="flex flex-col gap-4 border-t border-border bg-muted/30 px-6 py-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:gap-6">
        {onFecha && (
          <div className="flex w-full flex-col gap-1.5 sm:w-60">
            <Label htmlFor={idFecha} className="text-[13px] font-medium leading-none text-foreground">
              Fecha de realización
            </Label>
            <InputFecha id={idFecha} value={fecha ?? ''} onChange={(e) => onFecha(e.target.value)} min={fechaMin} max={fechaMax} />
          </div>
        )}
        <p className="flex items-center gap-1.5 pb-2.5 text-xs text-muted-foreground">
          <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {guardado && !Number.isNaN(guardado.getTime())
            ? `Último guardado: ${guardado.toLocaleString('es-CO')}`
            : 'Aún no se ha guardado esta fase'}
        </p>
      </div>
      <Button onClick={onGuardar} disabled={guardando || deshabilitado} className="h-10 min-w-[160px] gap-2 shadow-sm">
        {guardando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
        {textoGuardar}
      </Button>
    </footer>
  );
}

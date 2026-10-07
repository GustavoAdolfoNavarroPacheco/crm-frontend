import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { ChevronRight, Lightbulb } from 'lucide-react';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { cn } from '@/lib/utils';

interface PanelLateralMetricaProps {
  open: boolean;
  onOpenChange: (abierto: boolean) => void;
  icon: LucideIcon;
  title: string;
  description?: string;
  /** Lectura automática del panel, fija al pie. */
  hallazgo?: ReactNode;
  children: ReactNode;
}

/**
 * Detalle de una métrica en un panel que se desliza desde la derecha: el tablero principal
 * queda limpio (KPIs y gráficas clave) y el desglose pesado vive aquí. El cuerpo es lo único
 * que hace scroll; el encabezado y el hallazgo permanecen visibles.
 */
export function PanelLateralMetrica({ open, onOpenChange, icon: Icon, title, description, hallazgo, children }: PanelLateralMetricaProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-xl">
        <SheetHeader className="space-y-1 border-b border-border/70 px-6 py-4 pr-12 text-left">
          <SheetTitle className="flex items-center gap-2 text-base">
            <Icon className="h-4 w-4 text-primary" aria-hidden="true" />
            {title}
          </SheetTitle>
          <SheetDescription className="text-xs">{description ?? `Detalle de ${title.toLowerCase()}`}</SheetDescription>
        </SheetHeader>
        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">{children}</div>
        {hallazgo && (
          <p className="flex items-start gap-2 border-t border-border/70 px-6 py-3 text-xs leading-relaxed text-muted-foreground">
            <Lightbulb className="mt-px h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
            <span className="min-w-0">{hallazgo}</span>
          </p>
        )}
      </SheetContent>
    </Sheet>
  );
}

interface FilaDetalleMetricaProps {
  icon: LucideIcon;
  title: string;
  /** Dato protagonista de la fila (una cifra o frase corta). */
  resumen: ReactNode;
  /** Mini gráfica opcional a la derecha. */
  visual?: ReactNode;
  onClick: () => void;
  className?: string;
}

/** Fila que abre un PanelLateralMetrica: icono, título, cifra clave, mini gráfica y chevron. */
export function FilaDetalleMetrica({ icon: Icon, title, resumen, visual, onClick, className }: FilaDetalleMetricaProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-haspopup="dialog"
      className={cn(
        'group/fila flex w-full items-center gap-3 rounded-lg border border-transparent px-3 py-3 text-left outline-hidden transition-colors',
        'hover:border-primary/25 hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring',
        className,
      )}
    >
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground transition-colors group-hover/fila:bg-primary/10 group-hover/fila:text-primary">
        <Icon className="h-4 w-4" aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium text-foreground">{title}</span>
        <span className="block truncate text-xs text-muted-foreground">{resumen}</span>
      </span>
      {visual}
      <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover/fila:translate-x-0.5" aria-hidden="true" />
    </button>
  );
}

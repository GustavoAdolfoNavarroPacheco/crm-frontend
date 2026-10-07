import { useState, type ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { Lightbulb, Maximize2 } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

export type ModoPanel = 'panel' | 'ampliado';

interface MetricPanelProps {
  icon: LucideIcon;
  title: string;
  description?: string;
  /** Dato de encabezado a la derecha (p. ej. el total que representa la gráfica). */
  resumen?: ReactNode;
  /** Lectura automática de la gráfica en una línea (ver hallazgos en cada página). */
  hallazgo?: ReactNode;
  /** Cuando está presente, el cuerpo muestra este estado vacío (y se oculta Ampliar). */
  vacio?: { titulo: string; descripcion?: string };
  /** El contenido recibe el modo para mostrar más detalle al ampliarse (p. ej. todas las
   * categorías en vez del top + "Otros"). */
  children: (modo: ModoPanel) => ReactNode;
  className?: string;
  /** Posición en la cuadrícula: escalona la animación de entrada. */
  indice?: number;
}

/**
 * Panel estándar de Métricas, deliberadamente sobrio: solo título + resumen en texto. El
 * hallazgo (la lectura automática de la gráfica) ES el subtítulo — antes iba además una
 * descripción arriba y una franja de hallazgo abajo, demasiadas capas por panel. La
 * descripción queda para el diálogo ampliado y como `title` del encabezado. Ampliar aparece
 * al pasar el cursor o con foco.
 */
export function MetricPanel({
  icon: Icon,
  title,
  description,
  resumen,
  hallazgo,
  vacio,
  children,
  className,
  indice = 0,
}: MetricPanelProps) {
  const [ampliado, setAmpliado] = useState(false);
  const subtitulo = !vacio && hallazgo ? hallazgo : description;

  return (
    <section
      aria-label={title}
      className={cn(
        'group/panel flex min-w-0 flex-col rounded-xl border border-border bg-card transition-colors duration-300 hover:border-primary/25',
        'animate-in fade-in-0 slide-in-from-bottom-2 fill-mode-backwards motion-reduce:animate-none',
        className,
      )}
      style={{ animationDelay: `${120 + indice * 70}ms`, animationDuration: '500ms' }}
    >
      <header className="flex items-start justify-between gap-3 px-5 pb-2 pt-4" title={description}>
        <div className="min-w-0">
          <h2 className="text-balance text-sm font-semibold tracking-tight text-foreground">{title}</h2>
          {subtitulo && <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-muted-foreground">{subtitulo}</p>}
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {resumen && <span className="whitespace-nowrap text-xs tabular-nums text-muted-foreground">{resumen}</span>}
          {!vacio && (
            <button
              type="button"
              onClick={() => setAmpliado(true)}
              aria-label={`Ampliar ${title}`}
              title="Ampliar"
              className="-mr-1.5 flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground opacity-0 outline-hidden transition-[color,background-color,opacity] hover:bg-muted hover:text-foreground focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-ring group-hover/panel:opacity-100 [@media(hover:none)]:opacity-100"
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col px-5 pb-4 pt-2">
        {vacio ? <PanelVacio icon={Icon} {...vacio} /> : children('panel')}
      </div>

      {!vacio && (
        <Dialog open={ampliado} onOpenChange={setAmpliado}>
          <DialogContent className="flex max-h-[88vh] w-[min(1100px,calc(100vw-2rem))] max-w-none flex-col gap-0 p-0">
            <DialogHeader className="space-y-0.5 border-b border-border/70 px-6 py-4 text-left">
              <DialogTitle className="flex items-center gap-2 text-base">
                <Icon className="h-4 w-4 text-primary" />
                {title}
                {resumen && <span className="ml-1 text-xs font-medium tabular-nums text-muted-foreground">· {resumen}</span>}
              </DialogTitle>
              {description && <DialogDescription>{description}</DialogDescription>}
            </DialogHeader>
            <div className="min-h-0 flex-1 overflow-y-auto px-6 py-4">{children('ampliado')}</div>
            {hallazgo && (
              <p className="flex items-start gap-2 border-t border-border/70 px-6 py-3 text-xs leading-relaxed text-muted-foreground">
                <Lightbulb className="mt-px h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                <span className="min-w-0">{hallazgo}</span>
              </p>
            )}
          </DialogContent>
        </Dialog>
      )}
    </section>
  );
}

/** Resalta la cifra o el nombre clave dentro de un hallazgo. */
export function Destacado({ children }: { children: ReactNode }) {
  return <strong className="font-medium text-foreground">{children}</strong>;
}

function PanelVacio({ icon: Icon, titulo, descripcion }: { icon: LucideIcon; titulo: string; descripcion?: string }) {
  return (
    <div className="flex min-h-[180px] flex-1 flex-col items-center justify-center gap-2 px-4 py-6 text-center">
      <span className="flex h-9 w-9 items-center justify-center rounded-full bg-muted text-muted-foreground">
        <Icon className="h-4 w-4" />
      </span>
      <p className="text-sm font-medium text-foreground">{titulo}</p>
      {descripcion && <p className="max-w-xs text-xs text-muted-foreground">{descripcion}</p>}
    </div>
  );
}

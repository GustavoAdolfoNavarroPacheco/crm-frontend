import type { ReactNode, Ref } from 'react';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';

interface DashboardCardProps {
  label: string;
  title: ReactNode;
  children: ReactNode;
  className?: string;
  contentClassName?: string;
  /** Ref al contenedor del contenido: sirve para medir el alto disponible (ver `useAltoElemento`). */
  contenidoRef?: Ref<HTMLDivElement>;
  /** Cuando se pasa, la tarjeta completa se vuelve clickeable (teclado incluido) — p. ej. para abrir un detalle. */
  onClick?: () => void;
}

/**
 * Shell visual compartido por las 6 tarjetas del dashboard: mismo Card, radio,
 * borde, hover y jerarquía tipográfica de título (15px/700) que el resto de la
 * app, para que este dashboard se sienta parte del mismo Design System.
 */
export function DashboardCard({ label, title, children, className, contentClassName, contenidoRef, onClick }: DashboardCardProps) {
  return (
    <Card
      className={cn(
        // min-h-0 + overflow-hidden: en el Dashboard la celda del grid fija el alto y la tarjeta se adapta a él (sin empujar la página).
        'flex min-h-0 flex-col overflow-hidden shadow-xs transition-colors hover:border-primary/30 p-4 md:p-5',
        onClick && 'cursor-pointer hover:bg-primary/5 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring',
        className,
      )}
      {...(onClick && {
        role: 'button',
        tabIndex: 0,
        onClick,
        onKeyDown: (e: React.KeyboardEvent) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onClick();
          }
        },
      })}
    >
      <div className="min-w-0 shrink-0">
        <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground truncate">{label}</p>
        <h2 className="mt-1 text-sm md:text-[15px] font-bold leading-snug text-foreground">
          {title}
        </h2>
      </div>

      <div ref={contenidoRef} className={cn('flex-1 min-h-0 mt-3', contentClassName)}>{children}</div>
    </Card>
  );
}

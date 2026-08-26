import { ReactNode } from 'react';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';

interface DashboardCardProps {
  label: string;
  title: ReactNode;
  titleClassName?: string;
  children: ReactNode;
  className?: string;
  contentClassName?: string;
  /** Cuando se pasa, la tarjeta completa se vuelve clickeable (teclado incluido) — p. ej. para abrir un detalle. */
  onClick?: () => void;
}

/**
 * Shell visual compartido por las 6 tarjetas del dashboard: mismo Card, radio,
 * borde y hover que el resto de la app (ver MetricCard/ChartPanel), para que
 * este dashboard se sienta parte del mismo Design System, no de uno aparte.
 */
export function DashboardCard({ label, title, titleClassName, children, className, contentClassName, onClick }: DashboardCardProps) {
  return (
    <Card
      className={cn(
        'flex flex-col shadow-sm transition-colors hover:border-primary/30 p-4 md:p-5',
        onClick && 'cursor-pointer hover:bg-accent/40',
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
        <h2 className={cn('mt-1 text-sm md:text-[15px] font-bold leading-snug text-foreground', titleClassName)}>
          {title}
        </h2>
      </div>

      <div className={cn('flex-1 min-h-0 mt-3', contentClassName)}>{children}</div>
    </Card>
  );
}

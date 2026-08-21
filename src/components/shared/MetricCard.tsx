import { ReactNode } from 'react';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';

interface MetricCardProps {
  title: string;
  value?: string | number;
  icon: ReactNode;
  color?: string;
  description?: string;
  trend?: string;
  trendColor?: string;
  /** Cuando está presente, reemplaza value/description/trend por un estado "sin dato" atenuado. */
  emptyState?: { message: string; icon?: ReactNode };
  /** Contenido extra renderizado debajo de la fila estándar (p. ej. una barra de progreso). */
  children?: ReactNode;
}

/**
 * Compact KPI tile: icon + title + value on one line, optional description/trend below.
 * Sized to sit in a fixed-height row (parent controls height via h-full on a shrink-0 grid).
 */
export function MetricCard({
  title,
  value,
  icon,
  color = 'text-primary',
  description,
  trend,
  trendColor = 'text-muted-foreground',
  emptyState,
  children,
}: MetricCardProps) {
  if (emptyState) {
    return (
      <Card className="h-full border border-dashed shadow-sm overflow-hidden flex flex-col justify-center px-3.5 py-2.5 gap-1 bg-muted/5">
        <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wide leading-none truncate">
          {title}
        </p>
        <p className="text-xs text-muted-foreground font-medium flex items-center gap-2">
          {emptyState.icon}
          {emptyState.message}
        </p>
      </Card>
    );
  }

  return (
    <Card className="h-full border shadow-sm transition-colors hover:border-primary/30 overflow-hidden flex flex-col justify-center px-3.5 py-2.5 gap-1.5">
      <div className="flex items-center gap-2 min-w-0">
        <div className={cn('shrink-0 rounded-md p-1.5 bg-current/10', color)}>
          <span className={cn('flex [&>svg]:h-4 [&>svg]:w-4', color)}>{icon}</span>
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wide leading-none truncate">
            {title}
          </p>
          <p className={cn('text-xl font-black leading-tight truncate', color)}>{value}</p>
        </div>
        {trend && (
          <span className={cn('shrink-0 text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-muted', trendColor)}>
            {trend}
          </span>
        )}
      </div>
      {description && (
        <p className="text-[10px] text-muted-foreground/80 font-medium truncate pl-9">{description}</p>
      )}
      {children}
    </Card>
  );
}

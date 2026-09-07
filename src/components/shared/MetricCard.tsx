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
 * KPI tile: ícono + valor en fila horizontal, alto mínimo de 92px — mismo lenguaje visual que
 * `KpiTile` (Tech Leap), ya validado: ícono en badge de color, valor grande y en negrita, sin
 * la franja/caja recortada de antes. `min-h` (no `h-` fijo) para dejar espacio a `children`
 * cuando lo hay (p. ej. una barra de progreso en Cartera) sin romper el layout.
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
      <Card className="flex min-h-[92px] flex-col justify-center gap-1 overflow-hidden border border-dashed bg-muted/5 px-4 py-3 shadow-sm">
        <p className="truncate text-[11px] font-bold uppercase tracking-wide leading-none text-muted-foreground">
          {title}
        </p>
        <p className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
          {emptyState.icon}
          {emptyState.message}
        </p>
      </Card>
    );
  }

  return (
    <Card className="flex min-h-[92px] flex-col justify-center gap-1.5 overflow-hidden border px-4 py-3 shadow-sm transition-colors hover:border-primary/30">
      <div className="flex items-center gap-3 min-w-0">
        <div className={cn('flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-current/15', color)}>
          <span className={cn('flex [&>svg]:h-5 [&>svg]:w-5', color)}>{icon}</span>
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[11px] font-bold uppercase tracking-wide leading-none text-muted-foreground">
            {title}
          </p>
          <p className={cn('text-2xl font-extrabold leading-tight tabular-nums truncate', color)}>{value}</p>
        </div>
        {trend && (
          <span className={cn('shrink-0 text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-muted', trendColor)}>
            {trend}
          </span>
        )}
      </div>
      {description && (
        <p className="truncate pl-14 text-[10px] font-medium text-muted-foreground/80">{description}</p>
      )}
      {children}
    </Card>
  );
}

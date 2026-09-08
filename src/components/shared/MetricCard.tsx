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
  /** 'lg' agranda caja, ícono y valor — usado en páginas con pocas tarjetas por fila (p. ej. Métricas · Empresas). */
  size?: 'default' | 'lg';
  /**
   * 'row' (default): ícono en badge de color + valor a la derecha, en fila — lenguaje visual
   * de `KpiTile` (Tech Leap), usado por Cartera/Proyectos/Comercial.
   * 'stacked': ícono inline junto al título (sin badge), valor grande debajo — jerarquía
   * número-protagonista para dashboards analíticos (Métricas · Empresas).
   */
  layout?: 'row' | 'stacked';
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
  size = 'default',
  layout = 'row',
}: MetricCardProps) {
  const lg = size === 'lg';

  if (emptyState) {
    return (
      <Card className={cn('flex flex-col justify-center gap-1 overflow-hidden border border-dashed bg-muted/5 px-4 py-3 shadow-sm', lg && 'lg:min-h-[128px]', 'min-h-[92px]')}>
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

  if (layout === 'stacked') {
    return (
      <Card className="flex min-h-[104px] flex-col justify-center gap-1.5 overflow-hidden border px-4 py-3 shadow-none transition-colors hover:border-primary/30 lg:min-h-[120px] lg:gap-2 lg:px-5 lg:py-4">
        <div className="flex items-center justify-between gap-2 min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className={cn('flex shrink-0 [&>svg]:h-4 [&>svg]:w-4 lg:[&>svg]:h-5 lg:[&>svg]:w-5', color)}>{icon}</span>
            <p className="truncate text-[10px] font-bold uppercase tracking-wide text-muted-foreground lg:text-xs lg:tracking-[0.04em]">
              {title}
            </p>
          </div>
          {trend && (
            <span className={cn('flex h-5 shrink-0 items-center rounded-full bg-muted px-2 text-[10px] font-semibold', trendColor)}>
              {trend}
            </span>
          )}
        </div>
        <div className="pl-6 lg:pl-7">
          <p className={cn('text-2xl font-extrabold leading-none tabular-nums truncate lg:text-3xl', color)}>{value}</p>
          {description && (
            <p className="mt-1 truncate text-[10px] font-medium leading-snug text-muted-foreground/80 lg:text-[11px]">{description}</p>
          )}
        </div>
        {children}
      </Card>
    );
  }

  return (
    <Card className={cn('flex min-h-[92px] flex-col justify-center gap-1.5 overflow-hidden border px-4 py-3 shadow-sm transition-colors hover:border-primary/30', lg && 'lg:min-h-[128px] lg:px-5 lg:py-4')}>
      <div className="flex items-center gap-3 min-w-0">
        <div className={cn('flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-current/15', color, lg && 'lg:h-14 lg:w-14')}>
          <span className={cn('flex [&>svg]:h-5 [&>svg]:w-5', color, lg && 'lg:[&>svg]:h-7 lg:[&>svg]:w-7')}>{icon}</span>
        </div>
        <div className="min-w-0 flex-1">
          <p className={cn('truncate text-[11px] font-bold uppercase tracking-wide leading-none text-muted-foreground', lg && 'lg:text-xs')}>
            {title}
          </p>
          <p className={cn('text-2xl font-extrabold leading-tight tabular-nums truncate', color, lg && 'lg:text-3xl')}>{value}</p>
        </div>
        {trend && (
          <span className={cn('shrink-0 text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-muted', trendColor)}>
            {trend}
          </span>
        )}
      </div>
      {description && (
        <p className={cn('truncate pl-14 text-[10px] font-medium text-muted-foreground/80', lg && 'lg:pl-[68px] lg:text-[11px]')}>{description}</p>
      )}
      {children}
    </Card>
  );
}

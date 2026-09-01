import { ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface MetricsHeaderProps {
  icon: ReactNode;
  iconClassName?: string;
  title: string;
  description?: string;
  filters?: ReactNode;
  actions?: ReactNode;
}

/**
 * Single-row, fixed-height header for metrics pages: icon + title (+ description,
 * hidden below xl to save space) on the left, filters/actions on the right.
 * Kept shrink-0 by the page so it never eats into the charts' flex-1 budget.
 *
 * Mismo patrón visual (icono + h1) que `PageHeader` — usado en cada apartado de la barra
 * lateral — solo que aquí el `icon` llega pre-renderizado (con su propio color/tamaño) por
 * compatibilidad con los llamadores existentes, en vez de recibir el componente de ícono.
 */
export function MetricsHeader({ icon, iconClassName, title, description, filters, actions }: MetricsHeaderProps) {
  return (
    <header className="shrink-0 flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-2.5 min-w-0">
        <span className={cn('shrink-0', iconClassName)}>{icon}</span>
        <div className="min-w-0">
          <h1 className="flex items-center text-2xl font-bold tracking-tight leading-tight text-foreground truncate">
            {title}
          </h1>
          {description && (
            <p className="hidden xl:block mt-0.5 text-sm text-muted-foreground truncate">{description}</p>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 shrink-0">
        {filters}
        {actions}
      </div>
    </header>
  );
}

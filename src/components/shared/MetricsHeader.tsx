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
 */
export function MetricsHeader({ icon, iconClassName, title, description, filters, actions }: MetricsHeaderProps) {
  return (
    <header className="shrink-0 flex flex-wrap items-center justify-between gap-3 bg-card px-4 py-2.5 rounded-xl border shadow-sm">
      <div className="flex items-center gap-2.5 min-w-0">
        <div className={cn('p-1.5 rounded-lg shrink-0', iconClassName ?? 'bg-primary/10')}>{icon}</div>
        <div className="min-w-0">
          <h1 className="text-base md:text-lg font-extrabold tracking-tight text-foreground leading-tight truncate">
            {title}
          </h1>
          {description && (
            <p className="hidden xl:block text-xs text-muted-foreground font-medium truncate">{description}</p>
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

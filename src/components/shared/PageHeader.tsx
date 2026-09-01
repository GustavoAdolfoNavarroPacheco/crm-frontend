import { ReactNode } from 'react';
import { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

interface PageHeaderProps {
  /** Ícono de lucide-react del apartado — mismo que se usa para él en la barra lateral. */
  icon: LucideIcon;
  title: string;
  /** Se muestra junto al título, en la misma línea (p. ej. un Badge de modo/estado). */
  titleExtra?: ReactNode;
  description?: string;
  /** Botones, filtros o buscador alineados a la derecha del encabezado. */
  actions?: ReactNode;
  className?: string;
}

/**
 * Encabezado estándar de cada apartado de la barra lateral: ícono + título arriba a la
 * izquierda (mismo patrón en toda la app), con descripción opcional debajo y acciones
 * opcionales a la derecha. No lo uses para encabezados de diálogos/tarjetas internas —
 * es específicamente el título de página, uno por apartado.
 */
export function PageHeader({ icon: Icon, title, titleExtra, description, actions, className }: PageHeaderProps) {
  return (
    <header className={cn('flex shrink-0 flex-wrap items-start justify-between gap-3', className)}>
      <div className="min-w-0">
        <h1 className="flex flex-wrap items-center gap-2 text-2xl font-bold tracking-tight leading-tight text-foreground">
          <Icon className="h-5 w-5 shrink-0 text-primary" />
          {title}
          {titleExtra}
        </h1>
        {description && <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
    </header>
  );
}

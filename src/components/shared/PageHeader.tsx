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
 * Fila de encabezado de cada apartado: acciones/filtros a la derecha (y `titleExtra`, si lo
 * hay, a la izquierda). No lo uses para encabezados de diálogos/tarjetas internas — es
 * específicamente la fila superior de la página, una por apartado.
 *
 * `icon`, `title` y `description` se mantienen en la interfaz (para no tocar cada uno de los
 * ~25 llamadores que todavía los pasan) pero ya NO se renderizan: el ícono + título de cada
 * apartado se eliminó porque queda duplicado con el título que ya muestra TopNavbar, a
 * petición explícita del usuario.
 */
export function PageHeader({ titleExtra, actions, className }: PageHeaderProps) {
  if (!titleExtra && !actions) return null;

  return (
    <header className={cn('flex shrink-0 flex-wrap items-center justify-between gap-3', className)}>
      <div className="min-w-0">{titleExtra}</div>
      {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
    </header>
  );
}

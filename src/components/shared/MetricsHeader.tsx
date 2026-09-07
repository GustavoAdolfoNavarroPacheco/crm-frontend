import { ReactNode } from 'react';

interface MetricsHeaderProps {
  icon: ReactNode;
  iconClassName?: string;
  title: string;
  description?: string;
  filters?: ReactNode;
  actions?: ReactNode;
}

/**
 * Fila de filtros/acciones de las páginas de métricas, alineada a la derecha.
 *
 * `icon`, `iconClassName`, `title` y `description` se mantienen en la interfaz (para no tocar
 * cada llamador que todavía los pasa) pero ya NO se renderizan: el ícono + título se eliminó
 * porque queda duplicado con el título que ya muestra TopNavbar, a petición explícita del
 * usuario — mismo cambio aplicado en `PageHeader`.
 */
export function MetricsHeader({ filters, actions }: MetricsHeaderProps) {
  if (!filters && !actions) return null;

  return (
    <header className="shrink-0 flex flex-wrap items-center justify-end gap-3">
      <div className="flex flex-wrap items-center gap-2 shrink-0">
        {filters}
        {actions}
      </div>
    </header>
  );
}

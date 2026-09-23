import { Children, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

/**
 * Franja única de KPIs: una sola tarjeta dividida por líneas de 1px (el `gap-px` deja ver el
 * fondo `bg-border` entre celdas) en vez de una caja con borde y sombra por KPI — menos ruido
 * visual con la misma información. Siempre filas completas: 2×2 en pantallas medianas, una
 * fila desde xl. Máximo 4 KPIs por página; lo secundario va en el contexto de cada uno.
 */
export function KpiGrid({ children }: { children: ReactNode }) {
  const cantidad = Children.toArray(children).length;
  return (
    <div
      className={cn(
        'grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-border bg-border',
        cantidad >= 2 && 'min-[420px]:grid-cols-2',
        cantidad === 3 && 'min-[420px]:grid-cols-3',
        cantidad >= 4 && 'xl:grid-cols-4',
      )}
    >
      {children}
    </div>
  );
}

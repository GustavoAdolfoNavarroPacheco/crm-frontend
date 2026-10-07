import { ChevronLeft, ChevronRight } from 'lucide-react';
import { EncabezadoDashboard } from '@/components/shared/dashboard/EncabezadoDashboard';
import { MonthYearFilter } from './MonthYearFilter';
import { useDashboardPeriod } from '../data/dashboardPeriodContext';

/** Botón cuadrado de la navegación de período (anterior/siguiente), a juego con el selector de mes. */
function NavIconButton({
  children,
  label,
  onClick,
}: {
  children: React.ReactNode;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border bg-card text-muted-foreground shadow-xs transition-colors hover:border-primary/30 hover:bg-accent hover:text-foreground"
    >
      {children}
    </button>
  );
}

/** Encabezado del tablero: saludo y reloj. El selector de período vive junto a «Acciones rápidas» (ver `SelectorPeriodo`). */
export function DashboardHeader() {
  return <EncabezadoDashboard area="IA Academy" />;
}

/**
 * Período que muestra el tablero: mes y año (con selector) y flechas para ir al anterior o al siguiente. Va en la
 * columna derecha, sobre «Acciones rápidas».
 */
export function SelectorPeriodo({ className }: { className?: string }) {
  const { month, year, setPeriod } = useDashboardPeriod();

  const shiftPeriod = (delta: number) => {
    const base = new Date(year, month + delta, 1);
    setPeriod(base.getMonth(), base.getFullYear());
  };

  return (
    <div className={className ? `flex shrink-0 items-stretch gap-2 ${className}` : 'flex shrink-0 items-stretch gap-2'}>
      <MonthYearFilter month={month} year={year} onChange={setPeriod} variante="tarjeta" />
      <NavIconButton label="Período anterior" onClick={() => shiftPeriod(-1)}>
        <ChevronLeft className="h-5 w-5" />
      </NavIconButton>
      <NavIconButton label="Período siguiente" onClick={() => shiftPeriod(1)}>
        <ChevronRight className="h-5 w-5" />
      </NavIconButton>
    </div>
  );
}

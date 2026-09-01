import { ChevronLeft, ChevronRight } from 'lucide-react';
import { MonthYearFilter } from './MonthYearFilter';
import { useDashboardPeriod } from '../data/dashboardPeriod';

/** Botón cuadrado con borde sutil, usado por la navegación de período (anterior/siguiente). */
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
      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-border bg-card text-muted-foreground transition-colors hover:bg-accent hover:text-foreground shadow-sm"
    >
      {children}
    </button>
  );
}

export function DashboardHeader() {
  const { month, year, setPeriod } = useDashboardPeriod();

  const shiftPeriod = (delta: number) => {
    const base = new Date(year, month + delta, 1);
    setPeriod(base.getMonth(), base.getFullYear());
  };

  return (
    <header className="shrink-0 flex flex-wrap items-center justify-between gap-3 pb-1">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold tracking-tight leading-tight text-foreground">Dashboard</h1>
        <p className="text-xs md:text-sm mt-0.5 text-muted-foreground">
          Resumen de actividad y rendimiento del período seleccionado.
        </p>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <MonthYearFilter month={month} year={year} onChange={setPeriod} />

        <NavIconButton label="Período anterior" onClick={() => shiftPeriod(-1)}>
          <ChevronLeft className="h-4 w-4" />
        </NavIconButton>
        <NavIconButton label="Período siguiente" onClick={() => shiftPeriod(1)}>
          <ChevronRight className="h-4 w-4" />
        </NavIconButton>
      </div>
    </header>
  );
}

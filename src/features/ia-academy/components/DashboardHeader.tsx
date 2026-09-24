import { ChevronLeft, ChevronRight } from 'lucide-react';
import { EncabezadoDashboard } from '@/components/shared/dashboard/EncabezadoDashboard';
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
      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-border bg-card text-muted-foreground transition-colors hover:bg-accent hover:text-foreground shadow-sm"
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

  // Mismo encabezado que el resto de Dashboards de área; el selector de período (propio de este
  // tablero) va junto al reloj.
  return (
    <EncabezadoDashboard
      area="IA Academy"
      extra={
        <div className="flex items-center gap-2">
          <MonthYearFilter month={month} year={year} onChange={setPeriod} />
          <NavIconButton label="Período anterior" onClick={() => shiftPeriod(-1)}>
            <ChevronLeft className="h-4 w-4" />
          </NavIconButton>
          <NavIconButton label="Período siguiente" onClick={() => shiftPeriod(1)}>
            <ChevronRight className="h-4 w-4" />
          </NavIconButton>
        </div>
      }
    />
  );
}

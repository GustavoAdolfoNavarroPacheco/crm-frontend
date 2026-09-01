import { ChevronLeft, ChevronRight, LayoutDashboard } from 'lucide-react';
import { PageHeader } from '@/components/shared/PageHeader';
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
    <PageHeader
      icon={LayoutDashboard}
      title="Dashboard"
      description="Resumen de actividad y rendimiento del período seleccionado."
      className="pb-1"
      actions={
        <>
          <MonthYearFilter month={month} year={year} onChange={setPeriod} />

          <NavIconButton label="Período anterior" onClick={() => shiftPeriod(-1)}>
            <ChevronLeft className="h-4 w-4" />
          </NavIconButton>
          <NavIconButton label="Período siguiente" onClick={() => shiftPeriod(1)}>
            <ChevronRight className="h-4 w-4" />
          </NavIconButton>
        </>
      }
    />
  );
}

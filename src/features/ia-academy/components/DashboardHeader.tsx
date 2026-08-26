import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { MonthYearFilter } from './MonthYearFilter';

/** Botón cuadrado con borde sutil, usado por la navegación de período (anterior/siguiente). */
function NavIconButton({ children, label }: { children: React.ReactNode; label: string }) {
  return (
    <button
      type="button"
      disabled
      aria-label={label}
      title={label}
      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-border bg-card text-muted-foreground opacity-50 cursor-not-allowed shadow-sm"
    >
      {children}
    </button>
  );
}

export function DashboardHeader() {
  // Agosto 2026 (mes 7, índice 0 = enero) — coincide con el período de los datos actuales del dashboard.
  const [month, setMonth] = useState(7);
  const [year, setYear] = useState(2026);

  return (
    <header className="shrink-0 flex flex-wrap items-center justify-between gap-3 pb-1">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold tracking-tight leading-tight text-foreground">Dashboard</h1>
        <p className="text-xs md:text-sm mt-0.5 text-muted-foreground">
          Resumen de actividad y rendimiento en tiempo real.
        </p>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <MonthYearFilter month={month} year={year} onChange={(m, y) => { setMonth(m); setYear(y); }} />

        <button
          type="button"
          disabled
          className="h-8 rounded-md border border-border bg-card px-3 text-xs font-medium text-foreground opacity-60 cursor-not-allowed shadow-sm"
        >
          Mostrar todo
        </button>

        <NavIconButton label="Período anterior">
          <ChevronLeft className="h-4 w-4" />
        </NavIconButton>
        <NavIconButton label="Período siguiente">
          <ChevronRight className="h-4 w-4" />
        </NavIconButton>
      </div>
    </header>
  );
}

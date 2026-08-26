import { ChevronLeft, ChevronRight } from 'lucide-react';
import { DASHBOARD_PERIODO } from '../data/mockData';

/** Botón cuadrado con borde sutil, usado por la navegación de período (anterior/siguiente). */
function NavIconButton({ children, label }: { children: React.ReactNode; label: string }) {
  return (
    <button
      type="button"
      disabled
      aria-label={label}
      title={label}
      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border text-muted-foreground opacity-50 cursor-not-allowed"
    >
      {children}
    </button>
  );
}

export function DashboardHeader() {
  return (
    <header className="shrink-0 flex flex-wrap items-center justify-between gap-3 pb-1">
      <div className="min-w-0">
        <h1 className="text-xl md:text-2xl font-bold tracking-tight leading-tight text-foreground">Dashboard</h1>
        <p className="text-xs md:text-sm mt-0.5 text-muted-foreground">
          Resumen de actividad y rendimiento en tiempo real.
        </p>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <button type="button" disabled className="text-xs md:text-sm font-semibold text-primary cursor-not-allowed">
          {DASHBOARD_PERIODO}
        </button>

        <button
          type="button"
          disabled
          className="h-8 rounded-md border bg-card px-3 text-xs font-medium text-foreground opacity-60 cursor-not-allowed"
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

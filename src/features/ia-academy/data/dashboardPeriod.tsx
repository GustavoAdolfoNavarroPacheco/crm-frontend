// Período (mes/año) seleccionado en el filtro del Dashboard de IA Academy — compartido vía
// Context para que DashboardHeader (dueño del selector) y useDashboardMetrics() (y los
// diálogos de detalle que también llaman ese hook) usen siempre el mismo período sin tener
// que pasarlo como prop por cada componente intermedio.
import { createContext, useContext, useState, ReactNode } from 'react';

export interface DashboardPeriod {
  /** 0 = enero ... 11 = diciembre. */
  month: number;
  year: number;
}

interface DashboardPeriodContextValue extends DashboardPeriod {
  setPeriod: (month: number, year: number) => void;
}

/** Mes/año actuales reales (no un valor fijo) — el período por defecto siempre debe ser
 * "hoy", nunca una fecha de ejemplo hardcodeada que se queda desactualizada. */
function periodoActual(): DashboardPeriod {
  const now = new Date();
  return { month: now.getMonth(), year: now.getFullYear() };
}

const DashboardPeriodContext = createContext<DashboardPeriodContextValue | null>(null);

export function DashboardPeriodProvider({ children }: { children: ReactNode }) {
  const [month, setMonth] = useState(() => periodoActual().month);
  const [year, setYear] = useState(() => periodoActual().year);

  const setPeriod = (m: number, y: number) => {
    setMonth(m);
    setYear(y);
  };

  return (
    <DashboardPeriodContext.Provider value={{ month, year, setPeriod }}>
      {children}
    </DashboardPeriodContext.Provider>
  );
}

/** Si se usa fuera del Provider (p. ej. en un test aislado) cae de vuelta al período por
 * defecto sin filtrar nada de forma sorpresiva, en vez de lanzar un error. */
export function useDashboardPeriod(): DashboardPeriodContextValue {
  const ctx = useContext(DashboardPeriodContext);
  if (ctx) return ctx;
  return { ...periodoActual(), setPeriod: () => {} };
}

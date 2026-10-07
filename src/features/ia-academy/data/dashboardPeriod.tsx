// Período (mes/año) seleccionado en el filtro del Dashboard de IA Academy — compartido vía
// Context para que DashboardHeader (dueño del selector) y useDashboardMetrics() (y los
// diálogos de detalle que también llaman ese hook) usen siempre el mismo período sin tener
// que pasarlo como prop por cada componente intermedio.
import { useState, ReactNode } from 'react';
import { DashboardPeriodContext, periodoActual } from './dashboardPeriodContext';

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

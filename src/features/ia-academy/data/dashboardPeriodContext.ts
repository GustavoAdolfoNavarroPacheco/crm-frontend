// Contexto del período (mes/año) del Dashboard de IA Academy. El proveedor vive en dashboardPeriod.tsx; aquí quedan el
// contexto, los tipos y el hook, para que ese archivo exporte solo componentes (requisito del recargado en caliente).
import { createContext, useContext } from 'react';

export interface DashboardPeriod {
  /** 0 = enero ... 11 = diciembre. */
  month: number;
  year: number;
}

export interface DashboardPeriodContextValue extends DashboardPeriod {
  setPeriod: (month: number, year: number) => void;
}

/** Mes/año actuales reales (no un valor fijo) — el período por defecto siempre debe ser
 * "hoy", nunca una fecha de ejemplo hardcodeada que se queda desactualizada. */
export function periodoActual(): DashboardPeriod {
  const now = new Date();
  return { month: now.getMonth(), year: now.getFullYear() };
}

export const DashboardPeriodContext = createContext<DashboardPeriodContextValue | null>(null);

/** Si se usa fuera del Provider (p. ej. en un test aislado) cae de vuelta al período por
 * defecto sin filtrar nada de forma sorpresiva, en vez de lanzar un error. */
export function useDashboardPeriod(): DashboardPeriodContextValue {
  const ctx = useContext(DashboardPeriodContext);
  if (ctx) return ctx;
  return { ...periodoActual(), setPeriod: () => {} };
}

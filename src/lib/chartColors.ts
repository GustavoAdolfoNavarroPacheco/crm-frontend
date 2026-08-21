import { getEstadoProyectoConfig } from '@/features/proyectos/data/estadosProyecto';

/**
 * Paleta categórica compartida para gráficas de Métricas (Proyectos, Empresas,
 * Cartera, Comercial). Antes duplicada de forma idéntica en cada página.
 */
export const CHART_COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#06b6d4', '#ec4899', '#f97316', '#64748b'];

// Equivalentes hex de las clases Tailwind usadas en estadosProyecto.ts (dotColor),
// ya que Recharts necesita un color real y no puede consumir clases Tailwind.
const ESTADO_COLOR_HEX: Record<string, string> = {
  'identificación': '#0ea5e9', // sky-500
  'negociación': '#f59e0b', // amber-500
  'activo': '#10b981', // emerald-500
  'facturado': '#a855f7', // purple-500
  'cerrado': '#3b82f6', // blue-500
  'pausado': '#f97316', // orange-500
  'perdido': '#f43f5e', // rose-500
  'cancelado': '#64748b', // slate-500
  'archivado': '#94a3b8', // slate-400
};

/**
 * Traduce un estado de proyecto a su color semántico oficial en hex,
 * reutilizando la normalización/matching de getEstadoProyectoConfig
 * en vez de duplicar esa lógica.
 */
export function getEstadoColorHex(estadoRaw?: string): string {
  const config = getEstadoProyectoConfig(estadoRaw);
  return ESTADO_COLOR_HEX[config.value] ?? '#94a3b8';
}

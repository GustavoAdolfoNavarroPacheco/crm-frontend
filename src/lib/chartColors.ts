/**
 * Paleta categórica de las gráficas de IA Academy: los tokens --serie-1…8 de index.css. Las páginas de
 * Métricas/Reportes no la usan: trabajan con los tokens --chart-* (ver components/shared/metricas).
 */
export const CHART_COLORS = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => `hsl(var(--serie-${n}))`);

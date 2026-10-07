import type { CotizacionItem } from '@/types';

/**
 * Días por hora con la que se convierten las horas a días (y al revés) en la cotización: una jornada de 8 horas, 1/8 = 0,125.
 * Coincide con la jornada con la que se calcula el costo (parámetro `jornada`, 8 por defecto), de modo que capturar 8 horas
 * o 1 día cuesta lo mismo. (Antes valía 0,175 y capturar en horas encarecía la cotización un 40 %; decisión del 2026-10-06.)
 */
export const HOUR_FACTOR = 0.125;

export const formatCurrency = (value: number) => {
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  }).format(value);
};

/** Filas visibles de la tabla en orden de lectura: un módulo y, si está abierto, sus hijos (con su nivel de sangría). */
export const aplanarFilas = (nodes: CotizacionItem[], level = 0): (CotizacionItem & { level: number })[] => {
  let result: (CotizacionItem & { level: number })[] = [];
  nodes.forEach(node => {
    result.push({ ...node, level });
    if (node.isOpen !== false && node.children && node.children.length > 0) {
      result = result.concat(aplanarFilas(node.children, level + 1));
    }
  });
  return result;
};

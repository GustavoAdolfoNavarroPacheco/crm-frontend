import type { DensidadTabla } from '@/lib/preferenciasTabla';

/**
 * Alto de las filas y del encabezado por densidad. Son FIJOS a propósito: con alto fijo se sabe cuántas filas caben en la pantalla, y la
 * paginación se adapta a ese número (ver useFilasQueCaben) para que la tabla se vea completa sin barra de desplazamiento, también en «Compacta».
 */
export const ALTO_TABLA_USUARIOS: Record<DensidadTabla, { fila: number; encabezado: number }> = {
  comoda: { fila: 56, encabezado: 44 },
  compacta: { fila: 44, encabezado: 36 },
};

import { ExcelTable, type ExcelTableProps } from '@/components/shared/ExcelTable';
import type { PreferenciasTablaControl } from '@/hooks/usePreferenciasTabla';
import type { ColumnConfig } from '@/types';

/**
 * Encabezado de las tablas de Tech Leap: el azul de marca de las demás tablas del CRM, pero suavizado
 * (85 % de opacidad) para que pese menos que los datos. Va sobre un fondo opaco (`bg-card`) porque el
 * encabezado es fijo y las filas pasan por debajo al hacer scroll; el texto es claro (`headerInverted`).
 */
export const ENCABEZADO_TABLA_TECH_LEAP =
  'bg-card bg-[linear-gradient(hsl(var(--primary)/0.85),hsl(var(--primary)/0.85))] text-primary-foreground border-b border-primary/60 '
  + 'hover:bg-card hover:bg-[linear-gradient(hsl(var(--primary)/0.78),hsl(var(--primary)/0.78))]';

type PropsHeredadas<T extends { id: string }> = Omit<ExcelTableProps<T>, 'columns' | 'vista' | 'compact' | 'espaciadoCompacto' | 'headerClassName' | 'headerInverted'>;

interface TablaTechLeapProps<T extends { id: string }> extends PropsHeredadas<T> {
  /** Todas las columnas posibles; la primera siempre se muestra, las demás se pueden ocultar. */
  columnas: ColumnConfig<T>[];
  preferencias: PreferenciasTablaControl;
}

/** ExcelTable con el encabezado de Tech Leap y la vista (densidad y columnas) que eligió la persona. */
export function TablaTechLeap<T extends { id: string }>({ columnas, preferencias, ...resto }: TablaTechLeapProps<T>) {
  return <ExcelTable {...resto} columns={columnas} vista={preferencias} headerClassName={ENCABEZADO_TABLA_TECH_LEAP} headerInverted />;
}

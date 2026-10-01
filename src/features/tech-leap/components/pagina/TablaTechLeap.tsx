import { ExcelTable, type ExcelTableProps } from '@/components/shared/ExcelTable';
import type { ColumnConfig } from '@/types';
import type { PreferenciasTablaControl } from '../../hooks/usePreferenciasTabla';

/**
 * Encabezado de las tablas de Tech Leap: el azul de marca de las demás tablas del CRM, pero suavizado
 * (85 % de opacidad) para que pese menos que los datos. Va sobre un fondo opaco (`bg-card`) porque el
 * encabezado es fijo y las filas pasan por debajo al hacer scroll; el texto es claro (`headerInverted`).
 */
export const ENCABEZADO_TABLA_TECH_LEAP =
  'bg-card [background-image:linear-gradient(hsl(var(--primary)/0.85),hsl(var(--primary)/0.85))] text-primary-foreground border-b border-primary/60 '
  + 'hover:bg-card hover:[background-image:linear-gradient(hsl(var(--primary)/0.78),hsl(var(--primary)/0.78))]';

/** Relleno de la densidad compacta: más datos por pantalla sin llegar a las filas apretadas por defecto de ExcelTable. */
const ESPACIADO_COMPACTO = { celda: 'px-3 py-2', encabezado: 'h-11 px-3' };

type PropsHeredadas<T extends { id: string }> = Omit<ExcelTableProps<T>, 'columns' | 'compact' | 'espaciadoCompacto' | 'headerClassName' | 'headerInverted'>;

interface TablaTechLeapProps<T extends { id: string }> extends PropsHeredadas<T> {
  /** Todas las columnas posibles; la primera siempre se muestra, las demás se pueden ocultar. */
  columnas: ColumnConfig<T>[];
  preferencias: PreferenciasTablaControl;
}

/** ExcelTable con el encabezado, la densidad y las columnas elegidas por la persona. */
export function TablaTechLeap<T extends { id: string }>({ columnas, preferencias, ...resto }: TablaTechLeapProps<T>) {
  const visibles = columnas.filter((c, i) => i === 0 || !preferencias.ocultas.has(String(c.key)));
  const compacta = preferencias.densidad === 'compacta';
  return (
    <ExcelTable
      {...resto}
      columns={visibles}
      compact={compacta}
      espaciadoCompacto={compacta ? ESPACIADO_COMPACTO : undefined}
      headerClassName={ENCABEZADO_TABLA_TECH_LEAP}
      headerInverted
    />
  );
}

import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export interface ColumnaTabla<T> {
  titulo: string;
  alinear?: 'izquierda' | 'derecha';
  celda: (fila: T) => ReactNode;
  /** Oculta la columna en pantallas angostas (< sm). */
  secundaria?: boolean;
}

interface TablaMetricaProps<T> {
  columnas: ColumnaTabla<T>[];
  filas: T[];
  clave: (fila: T) => string;
  vacio: string;
}

/**
 * Tabla compacta de desglose para paneles de Métricas: sin scroll vertical propio (crece con
 * sus filas: nunca doble scroll), encabezado discreto y cifras tabulares alineadas a la derecha.
 * Solo el scroll horizontal queda disponible como red de seguridad en móvil.
 */
export function TablaMetrica<T>({ columnas, filas, clave, vacio }: TablaMetricaProps<T>) {
  if (filas.length === 0) {
    return <p className="py-8 text-center text-sm text-muted-foreground">{vacio}</p>;
  }
  return (
    <div className="-mx-1 overflow-x-auto">
      <table className="w-full text-xs">
        <thead>
          <tr className="border-b border-border">
            {columnas.map((c) => (
              <th
                key={c.titulo}
                scope="col"
                className={cn(
                  'whitespace-nowrap px-2 pb-2 font-medium text-muted-foreground',
                  c.alinear === 'derecha' ? 'text-right' : 'text-left',
                  c.secundaria && 'hidden sm:table-cell',
                )}
              >
                {c.titulo}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {filas.map((fila) => (
            <tr key={clave(fila)} className="border-b border-border/50 transition-colors last:border-0 hover:bg-muted/40">
              {columnas.map((c) => (
                <td
                  key={c.titulo}
                  className={cn(
                    'px-2 py-2',
                    c.alinear === 'derecha' ? 'text-right tabular-nums' : 'text-left',
                    c.secundaria && 'hidden sm:table-cell',
                  )}
                >
                  {c.celda(fila)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

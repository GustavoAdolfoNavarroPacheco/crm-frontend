import { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';
import type { ModoPanel } from './MetricPanel';
import { formatoEntero, formatoDecimal as formatoPorcentaje } from './formatos';

export interface RankingItem {
  etiqueta: string;
  valor: number;
  /** Dato secundario junto a la etiqueta (p. ej. "3 oportunidades"). */
  detalle?: string;
}

interface RankingBarrasProps {
  items: RankingItem[];
  modo: ModoPanel;
  /** Máximo de filas en el panel; el resto se agrupa en "Otros". Ampliado muestra todas. */
  maxFilas?: number;
  /** false para categorías con orden propio (p. ej. tamaños Micro → Grande). */
  ordenar?: boolean;
  formatoValor?: (valor: number) => string;
  /** Base del porcentaje; por defecto, la suma de los valores. */
  total?: number;
  /** Sufijo accesible del valor (p. ej. "empresas"). */
  unidad?: string;
  /** Etiqueta de la fila a resaltar (p. ej. la del filtro activo); las demás se atenúan. */
  resaltar?: string;
}


/**
 * Barras horizontales de una sola serie (azul de marca): la forma más legible para comparar
 * magnitudes entre categorías con nombres largos. Versión sobria: barra de 4px, solo la fila
 * líder (o la resaltada) a opacidad plena y el resto atenuado — antes todas en azul pleno
 * formaban un bloque de color. Un número protagonista por fila; el porcentaje, tenue. "Otros" va como fila de resumen SIN barra:
 * suele ser mayor que cualquier categoría y, como barra, aplastaba la comparación entre las
 * que sí se muestran (la escala la marcan solo ellas). Las barras crecen desde 0 al montarse.
 */
export function RankingBarras({
  items,
  modo,
  maxFilas = 5,
  ordenar = true,
  formatoValor = (v) => formatoEntero.format(v),
  total,
  unidad,
  resaltar,
}: RankingBarrasProps) {
  const ordenados = ordenar ? [...items].sort((a, b) => b.valor - a.valor) : items;
  const limite = modo === 'ampliado' ? Infinity : maxFilas;
  const visibles = ordenados.length > limite ? ordenados.slice(0, limite - 1) : ordenados;
  const resto = ordenados.length > limite ? ordenados.slice(limite - 1) : [];
  const filas = resto.length > 0
    ? [...visibles.map((i) => ({ ...i, otros: false })), { etiqueta: `Otros (${resto.length})`, valor: resto.reduce((a, i) => a + i.valor, 0), otros: true }]
    : visibles.map((i) => ({ ...i, otros: false }));

  const base = total ?? items.reduce((a, i) => a + i.valor, 0);
  const maximo = Math.max(...filas.filter((f) => !f.otros).map((f) => f.valor), 0);

  // Arranca en 0 y crece al primer pintado.
  const [montado, setMontado] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setMontado(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  const lider = resaltar ?? filas.find((f) => !f.otros && f.valor === maximo && maximo > 0)?.etiqueta;

  return (
    <ol className={cn('flex flex-col', modo === 'ampliado' ? 'gap-2' : 'gap-3')}>
      {filas.map((fila, i) => {
        const porcentaje = base > 0 ? (fila.valor / base) * 100 : 0;
        const ancho = maximo > 0 ? (fila.valor / maximo) * 100 : 0;
        const esLider = fila.etiqueta === lider;
        return (
          <li
            key={fila.etiqueta}
            className={cn('group flex flex-col gap-1.5', fila.otros && 'border-t border-dashed border-border pt-2.5')}
            title={`${fila.etiqueta}: ${formatoValor(fila.valor)}${unidad ? ` ${unidad}` : ''} (${formatoPorcentaje.format(porcentaje)} %)`}
          >
            <div className="flex min-w-0 items-baseline justify-between gap-3 text-xs">
              <span className={cn('min-w-0 truncate', fila.otros ? 'text-muted-foreground' : 'text-foreground')}>
                {fila.etiqueta}
                {'detalle' in fila && fila.detalle && <span className="ml-1.5 text-muted-foreground">· {fila.detalle}</span>}
              </span>
              <span className="shrink-0 tabular-nums">
                <span className={cn('font-medium', fila.otros ? 'text-muted-foreground' : 'text-foreground')}>{formatoValor(fila.valor)}</span>
                <span className="ml-2 inline-block min-w-[2.75rem] text-right text-muted-foreground/80">{formatoPorcentaje.format(porcentaje)}&nbsp;%</span>
              </span>
            </div>
            {!fila.otros && (
              <div className="h-1 overflow-hidden rounded-full bg-muted/70">
                <div
                  className={cn(
                    'h-full rounded-full bg-[hsl(var(--chart-1))] transition-[width,opacity] duration-700 [transition-timing-function:cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none',
                    esLider ? 'opacity-100' : 'opacity-40 group-hover:opacity-80',
                  )}
                  style={{
                    width: montado ? `${Math.max(ancho, fila.valor > 0 ? 1.5 : 0)}%` : '0%',
                    transitionDelay: montado ? `${Math.min(i, 10) * 45}ms, 0ms` : '0ms',
                  }}
                />
              </div>
            )}
          </li>
        );
      })}
    </ol>
  );
}

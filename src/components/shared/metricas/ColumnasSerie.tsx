import { cn } from '@/lib/utils';
import type { ModoPanel } from './MetricPanel';
import { fmtEntero } from './formatos';

export interface ColumnaItem {
  etiqueta: string;
  valor: number;
  /** Segunda línea del tooltip (p. ej. "de 12 espacios"). */
  detalle?: string;
}

interface ColumnasSerieProps {
  items: ColumnaItem[];
  modo: ModoPanel;
  formatoValor?: (valor: number) => string;
  /** Línea horizontal punteada (p. ej. el promedio) con su etiqueta. */
  referencia?: { valor: number; etiqueta: string };
  /** Tope fijo del eje (p. ej. 100 para porcentajes); por defecto, el máximo de la serie. */
  maximo?: number;
  /** Etiqueta de la columna a destacar; por defecto, la de mayor valor. */
  destacar?: string;
  /** Clase de alto de la zona de columnas en el panel (por defecto `h-[200px]`). */
  alto?: string;
}

/**
 * Columnas de una sola serie para series cortas y ordenadas (días de la semana, últimos 7
 * días, años). HTML/CSS en vez de Recharts: animación de crecimiento propia, tooltip con los
 * tokens del tema (el de Recharts caía a texto negro en modo oscuro) y cero ejes: el valor
 * de la columna destacada va escrito encima, el resto aparece al pasar el cursor o con foco.
 * Una sola serie → sin leyenda; la columna destacada es la única a opacidad plena, así el
 * énfasis no depende de un segundo color.
 */
export function ColumnasSerie({ items, modo, formatoValor = fmtEntero, referencia, maximo, destacar, alto: altoPanel = 'h-[200px]' }: ColumnasSerieProps) {
  const tope = Math.max(maximo ?? 0, ...items.map((i) => i.valor), referencia?.valor ?? 0) || 1;
  const destacada = destacar ?? items.reduce<ColumnaItem | undefined>((a, i) => (!a || i.valor > a.valor ? i : a), undefined)?.etiqueta;
  const alto = modo === 'ampliado' ? 'h-[360px]' : altoPanel;

  return (
    <div className={cn('relative flex min-h-0 flex-1 flex-col', modo === 'panel' && 'justify-end')}>
      <div className={cn('relative flex items-end gap-1.5 sm:gap-2.5', alto)}>
        {/* Líneas guía recesivas a 25/50/75 %. */}
        {[25, 50, 75].map((p) => (
          <span key={p} aria-hidden="true" className="pointer-events-none absolute inset-x-0 border-t border-dashed border-border/60" style={{ bottom: `${p}%` }} />
        ))}
        <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 border-t border-border" />

        {referencia && referencia.valor > 0 && (
          <div
            className="pointer-events-none absolute inset-x-0 z-10 border-t-2 border-dashed border-muted-foreground/60 transition-[bottom] duration-700"
            style={{ bottom: `${(referencia.valor / tope) * 100}%` }}
          >
            <span className="absolute -top-5 right-0 rounded bg-card/90 px-1 text-xs font-medium tabular-nums text-muted-foreground">
              {referencia.etiqueta}
            </span>
          </div>
        )}

        {items.map((item, i) => {
          const alturaPct = (item.valor / tope) * 100;
          const esDestacada = item.etiqueta === destacada && item.valor > 0;
          return (
            <div
              key={item.etiqueta}
              tabIndex={0}
              role="img"
              aria-label={`${item.etiqueta}: ${formatoValor(item.valor)}${item.detalle ? `, ${item.detalle}` : ''}`}
              className="group/col relative flex h-full min-w-0 flex-1 flex-col justify-end rounded-md outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
            >
              {/* Tooltip: arriba de la columna, con fondo y texto del tema. */}
              <div
                className={cn(
                  'pointer-events-none absolute z-20 whitespace-nowrap rounded-lg border border-border bg-popover px-2.5 py-1.5 text-center shadow-lg transition-[opacity,transform] duration-200',
                  // Primera/última columna: anclado al borde para no salirse del panel.
                  i === 0 ? 'left-0' : i === items.length - 1 ? 'right-0' : 'left-1/2 -translate-x-1/2',
                  'opacity-0 translate-y-1 group-hover/col:opacity-100 group-hover/col:translate-y-0 group-focus-visible/col:opacity-100 group-focus-visible/col:translate-y-0',
                )}
                style={{ bottom: `calc(${Math.max(alturaPct, 2)}% + 8px)` }}
              >
                <p className="text-xs text-muted-foreground">{item.etiqueta}</p>
                <p className="text-xs font-semibold tabular-nums text-popover-foreground">{formatoValor(item.valor)}</p>
                {item.detalle && <p className="text-xs text-muted-foreground">{item.detalle}</p>}
              </div>

              {esDestacada && (
                <span
                  className="absolute left-1/2 -translate-x-1/2 text-xs font-semibold tabular-nums text-foreground transition-opacity duration-200 group-hover/col:opacity-0"
                  style={{ bottom: `calc(${alturaPct}% + 4px)` }}
                >
                  {formatoValor(item.valor)}
                </span>
              )}

              <div
                className={cn(
                  'mx-auto w-full max-w-[40px] origin-bottom rounded-t-[4px] bg-[hsl(var(--chart-1))] transition-[height,opacity,filter] duration-700 [transition-timing-function:cubic-bezier(0.22,1,0.36,1)]',
                  'animate-[metrica-crecer-y_800ms_cubic-bezier(0.22,1,0.36,1)_backwards] motion-reduce:animate-none',
                  'group-hover/col:brightness-110',
                  esDestacada ? 'opacity-100' : 'opacity-45 group-hover/col:opacity-80',
                )}
                style={{
                  height: `${item.valor > 0 ? Math.max(alturaPct, 1.5) : 0}%`,
                  animationDelay: `${i * 50}ms`,
                }}
              />
            </div>
          );
        })}
      </div>

      <div className="mt-2 flex gap-1.5 sm:gap-2.5">
        {items.map((item) => (
          <span
            key={item.etiqueta}
            className={cn(
              'min-w-0 flex-1 truncate text-center text-xs tabular-nums',
              item.etiqueta === destacada ? 'font-semibold text-foreground' : 'text-muted-foreground',
            )}
            title={item.etiqueta}
          >
            {item.etiqueta}
          </span>
        ))}
      </div>
    </div>
  );
}

import { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';
import type { ModoPanel } from './MetricPanel';
import { fmtPct, formatoEntero, formatoDecimal as formatoPorcentaje } from './formatos';
import { useConteoAnimado } from './useConteoAnimado';

export interface RankingItem {
  etiqueta: string;
  valor: number;
  /** Dato secundario junto a la etiqueta (p. ej. "3 oportunidades"). */
  detalle?: string;
  /** Identificador estable; con `onSeleccionar`, las filas que lo traen se pueden elegir. */
  id?: string;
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
  /** Hace las filas con `id` seleccionables (típicamente para filtrar el resto de la página). */
  onSeleccionar?: (item: RankingItem) => void;
  /** `id` de la fila seleccionada: queda resaltada y las demás se atenúan. */
  seleccionadoId?: string;
  /** Franja sobre la lista con la parte de cada fila en el total; se enlaza con el cursor. */
  concentracion?: boolean;
}

/** Cifra que cuenta hacia su valor al montar y al cambiar (respeta `prefers-reduced-motion`). */
function CifraAnimada({ valor, formato }: { valor: number; formato: (v: number) => string }) {
  return <>{formato(useConteoAnimado(valor))}</>;
}

/**
 * Barras horizontales de una sola serie (azul de marca): la forma más legible para comparar
 * magnitudes entre categorías con nombres largos. Versión sobria: barra de 4px, solo UNA fila a
 * opacidad plena y el resto atenuado — la líder, la seleccionada, o la que está bajo el cursor
 * (el énfasis la sigue). Un número protagonista por fila; el porcentaje, tenue; ambos cuentan
 * hacia su valor. "Otros" va como fila de resumen SIN barra: suele ser mayor que cualquier
 * categoría y, como barra, aplastaba la comparación entre las que sí se muestran (la escala la
 * marcan solo ellas). Las barras crecen desde 0 al montarse. Con `onSeleccionar` las filas se
 * eligen con un clic (filtro cruzado) y con `concentracion` una franja superior muestra cómo se
 * reparte el total, enlazada con las filas.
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
  onSeleccionar,
  seleccionadoId,
  concentracion = false,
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

  // Fila bajo el cursor (o con foco): el énfasis la sigue; al salir vuelve a la seleccionada o a la líder.
  const [bajoCursor, setBajoCursor] = useState<string | null>(null);
  const seleccionada = seleccionadoId ? filas.find((f) => 'id' in f && f.id === seleccionadoId)?.etiqueta : undefined;
  const lider = resaltar ?? seleccionada ?? filas.find((f) => !f.otros && f.valor === maximo && maximo > 0)?.etiqueta;
  const enfocada = bajoCursor ?? lider;
  const pctDe = (valor: number) => (base > 0 ? (valor / base) * 100 : 0);
  const formatoPct = fmtPct;

  return (
    <div className="flex flex-col">
      {concentracion && filas.length > 1 && base > 0 && (
        <div className="mb-4 flex h-2 gap-0.5" role="img" aria-label={`Parte de cada fila en el total: ${filas.map((f) => `${f.etiqueta} ${formatoPorcentaje.format(pctDe(f.valor))} %`).join(', ')}`}>
          {filas.map((fila, i) => (
            <span
              key={fila.etiqueta}
              onMouseEnter={() => setBajoCursor(fila.etiqueta)}
              onMouseLeave={() => setBajoCursor(null)}
              title={`${fila.etiqueta}: ${formatoPorcentaje.format(pctDe(fila.valor))} %`}
              className={cn(
                'h-full origin-left rounded-[3px] transition-[opacity,transform] duration-300',
                fila.otros ? 'bg-muted-foreground/25' : 'bg-[hsl(var(--chart-1))]',
                !fila.otros && (fila.etiqueta === enfocada ? 'opacity-100' : 'opacity-40'),
                fila.etiqueta === enfocada && 'scale-y-[1.6]',
                'animate-[metrica-crecer-x_700ms_cubic-bezier(0.22,1,0.36,1)_backwards] motion-reduce:animate-none',
              )}
              style={{ flexGrow: fila.valor, flexBasis: 0, minWidth: 3, animationDelay: `${i * 60}ms` }}
            />
          ))}
        </div>
      )}

      <ol className={cn('flex flex-col', modo === 'ampliado' ? 'gap-2' : onSeleccionar ? 'gap-1' : 'gap-3')}>
        {filas.map((fila, i) => {
          const porcentaje = pctDe(fila.valor);
          const ancho = maximo > 0 ? (fila.valor / maximo) * 100 : 0;
          const activa = fila.etiqueta === enfocada;
          const id = 'id' in fila ? fila.id : undefined;
          const elegible = !!onSeleccionar && !!id && !fila.otros;
          const elegida = elegible && id === seleccionadoId;

          const contenido = (
            <>
              <div className="flex min-w-0 items-baseline justify-between gap-3 text-xs">
                <span className={cn('min-w-0 truncate transition-colors', fila.otros ? 'text-muted-foreground' : activa ? 'font-medium text-foreground' : 'text-foreground')}>
                  {fila.etiqueta}
                  {'detalle' in fila && fila.detalle && <span className="ml-1.5 text-muted-foreground">· {fila.detalle}</span>}
                </span>
                <span className="shrink-0 tabular-nums">
                  <span className={cn('font-medium', fila.otros ? 'text-muted-foreground' : 'text-foreground')}>
                    <CifraAnimada valor={fila.valor} formato={formatoValor} />
                  </span>
                  <span className="ml-2 inline-block min-w-[2.75rem] text-right text-muted-foreground/80">
                    <CifraAnimada valor={porcentaje} formato={formatoPct} />
                  </span>
                </span>
              </div>
              {!fila.otros && (
                <div className="h-1 overflow-hidden rounded-full bg-muted/70">
                  <div
                    className={cn(
                      'h-full rounded-full bg-[hsl(var(--chart-1))] transition-[width,opacity] duration-700 [transition-timing-function:cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none',
                      activa ? 'opacity-100' : 'opacity-40',
                    )}
                    style={{
                      width: montado ? `${Math.max(ancho, fila.valor > 0 ? 1.5 : 0)}%` : '0%',
                      transitionDelay: montado ? `${Math.min(i, 10) * 45}ms, 0ms` : '0ms',
                    }}
                  />
                </div>
              )}
            </>
          );

          return (
            <li
              key={fila.etiqueta}
              className={cn(fila.otros && 'mt-1 border-t border-dashed border-border pt-2.5')}
              title={`${fila.etiqueta}: ${formatoValor(fila.valor)}${unidad ? ` ${unidad}` : ''} (${formatoPorcentaje.format(porcentaje)} %)`}
              onMouseEnter={() => setBajoCursor(fila.etiqueta)}
              onMouseLeave={() => setBajoCursor(null)}
              onFocus={() => setBajoCursor(fila.etiqueta)}
              onBlur={() => setBajoCursor(null)}
            >
              {elegible ? (
                <button
                  type="button"
                  aria-pressed={elegida}
                  onClick={() => onSeleccionar(fila as RankingItem)}
                  className={cn(
                    '-mx-2 flex w-[calc(100%+1rem)] cursor-pointer flex-col gap-1.5 rounded-md px-2 py-1.5 text-left outline-none transition-colors',
                    'hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring',
                    elegida && 'bg-primary/5 ring-1 ring-primary/25 hover:bg-primary/10',
                  )}
                >
                  {contenido}
                </button>
              ) : (
                <div className="flex flex-col gap-1.5">{contenido}</div>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

import { useId } from 'react';
import type { LucideIcon } from 'lucide-react';
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';
import { cn } from '@/lib/utils';
import { formatoDecimal, fmtEntero } from './formatos';
import { useConteoAnimado } from './useConteoAnimado';

export interface KpiVariacion {
  /** Cambio porcentual frente al período anterior (p. ej. 12.5 = +12,5 %). null = sin base de comparación. */
  porcentaje: number | null;
  /** Para KPIs donde bajar es bueno (p. ej. procesos sin movimiento), el color se invierte. */
  menosEsMejor?: boolean;
  /** Texto de referencia, por defecto "vs período anterior". */
  referencia?: string;
}

interface KpiCardProps {
  icon: LucideIcon;
  label: string;
  /** Un número se anima (conteo) y se pinta con `formato`; un texto se muestra tal cual (p. ej. "—"). */
  value: number | string;
  formato?: (valor: number) => string;
  /** Una línea de contexto bajo el valor (unidad, base, desglose breve). */
  contexto?: string;
  variacion?: KpiVariacion;
  /** Barra de avance 0–100 (p. ej. participación sobre el total o cumplimiento de meta). */
  progreso?: { porcentaje: number; etiqueta: string };
  /** Serie corta (p. ej. últimos meses) dibujada como sparkline junto al valor. */
  tendencia?: number[];
  /** Posición en la fila: escalona la animación de entrada. */
  indice?: number;
}

/**
 * KPI único para todas las páginas de Métricas y Reportes, pensado como celda de `KpiGrid`
 * (sin borde ni sombra propios). Jerarquía: etiqueta → valor protagonista (color de texto, no
 * de marca) → una sola línea de apoyo. El azul solo aparece en la sparkline y la barra de
 * avance; verde/rojo solo en la variación, siempre con flecha + texto (nunca el color solo).
 */
export function KpiCard({
  icon: Icon,
  label,
  value,
  formato = fmtEntero,
  contexto,
  variacion,
  progreso,
  tendencia,
  indice = 0,
}: KpiCardProps) {
  const esNumero = typeof value === 'number';
  const animado = useConteoAnimado(esNumero ? value : 0);
  const texto = esNumero ? formato(animado) : value;
  const textoFinal = esNumero ? formato(value) : value;

  return (
    <div
      className="group relative flex min-h-[116px] min-w-0 flex-col bg-card px-5 py-4 transition-colors duration-300 hover:bg-muted/20 animate-in fade-in-0 fill-mode-backwards motion-reduce:animate-none"
      style={{ animationDelay: `${indice * 60}ms`, animationDuration: '500ms' }}
    >
      <p className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground" title={label}>
        <Icon className="h-3.5 w-3.5 shrink-0 transition-colors duration-300 group-hover:text-primary" aria-hidden="true" />
        <span className="truncate">{label}</span>
      </p>

      <div className="mt-2 flex min-w-0 items-end justify-between gap-3">
        <p
          className="min-w-0 truncate text-[26px] font-semibold leading-none tracking-tight tabular-nums text-foreground"
          title={textoFinal}
          aria-label={`${label}: ${textoFinal}`}
        >
          {texto}
        </p>
        {tendencia && tendencia.length > 1 && <Sparkline valores={tendencia} etiqueta={label} />}
      </div>

      <div className="mt-auto flex min-w-0 flex-col gap-1.5 pt-3">
        {variacion && <Variacion {...variacion} />}
        {progreso && <BarraProgreso {...progreso} />}
        {contexto && (
          <p className="truncate text-xs text-muted-foreground" title={contexto}>
            {contexto}
          </p>
        )}
      </div>
    </div>
  );
}

function BarraProgreso({ porcentaje, etiqueta }: { porcentaje: number; etiqueta: string }) {
  const ancho = Math.max(0, Math.min(100, porcentaje));
  return (
    <div className="flex items-center gap-2">
      <div
        className="h-1 flex-1 overflow-hidden rounded-full bg-muted"
        role="progressbar"
        aria-valuenow={Math.round(porcentaje)}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={etiqueta}
      >
        <div
          className="h-full origin-left rounded-full bg-[hsl(var(--chart-1))] animate-[metrica-crecer-x_900ms_cubic-bezier(0.22,1,0.36,1)_both] motion-reduce:animate-none transition-[width] duration-700 [transition-timing-function:cubic-bezier(0.22,1,0.36,1)]"
          style={{ width: `${ancho}%` }}
        />
      </div>
      <span className="shrink-0 text-[11px] font-medium tabular-nums text-muted-foreground">{etiqueta}</span>
    </div>
  );
}

/** Mini-tendencia sin ejes: solo la forma de la serie y un punto en el último valor. */
function Sparkline({ valores, etiqueta }: { valores: number[]; etiqueta: string }) {
  const id = useId();
  const max = Math.max(...valores);
  const min = Math.min(...valores);
  const rango = max - min || 1;
  const puntos = valores.map((v, i) => [(i / (valores.length - 1)) * 100, 28 - ((v - min) / rango) * 24] as const);
  const linea = puntos.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(2)},${y.toFixed(2)}`).join(' ');
  const [ux, uy] = puntos[puntos.length - 1];

  return (
    <span className="relative h-7 w-16 shrink-0 text-[hsl(var(--chart-1))]">
      <svg
        viewBox="0 0 100 32"
        preserveAspectRatio="none"
        className="h-full w-full overflow-visible"
        role="img"
        aria-label={`Tendencia de ${etiqueta}`}
      >
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="currentColor" stopOpacity={0.22} />
            <stop offset="100%" stopColor="currentColor" stopOpacity={0} />
          </linearGradient>
        </defs>
        <path d={`${linea} L100,32 L0,32 Z`} fill={`url(#${id})`} className="animate-in fade-in-0 duration-700 fill-mode-both [animation-delay:300ms]" />
        <path
          d={linea}
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
          pathLength={1}
          className="[stroke-dasharray:1] animate-[metrica-trazo_1100ms_cubic-bezier(0.22,1,0.36,1)_both] motion-reduce:animate-none"
        />
      </svg>
      {/* Punto final en HTML: dentro del SVG (preserveAspectRatio="none") se deformaría en elipse. */}
      <span
        aria-hidden="true"
        className="absolute -ml-[3.5px] -mt-[3.5px] h-[7px] w-[7px] rounded-full bg-current ring-2 ring-card animate-in zoom-in-0 fill-mode-both duration-300 [animation-delay:900ms] motion-reduce:animate-none"
        style={{ left: `${ux}%`, top: `${(uy / 32) * 100}%` }}
      />
    </span>
  );
}

function Variacion({ porcentaje, menosEsMejor = false, referencia = 'vs período anterior' }: KpiVariacion) {
  if (porcentaje === null || !Number.isFinite(porcentaje)) {
    return <p className="truncate text-[11px] text-muted-foreground">Sin base para comparar {referencia.replace(/^vs /, 'con ')}</p>;
  }
  const estable = Math.abs(porcentaje) < 0.05;
  const sube = porcentaje > 0;
  const esBueno = estable ? null : sube !== menosEsMejor;
  const Icono = estable ? Minus : sube ? ArrowUpRight : ArrowDownRight;
  return (
    <p className="flex min-w-0 items-center gap-1.5 text-[11px]">
      <span
        className={cn(
          'inline-flex shrink-0 items-center gap-0.5 rounded-md px-1.5 py-0.5 font-semibold tabular-nums',
          esBueno === null && 'bg-muted text-muted-foreground',
          esBueno === true && 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
          esBueno === false && 'bg-rose-500/10 text-rose-700 dark:text-rose-400',
        )}
      >
        <Icono className="h-3 w-3" aria-hidden="true" />
        {estable ? '0\u00a0%' : `${sube ? '+' : '−'}${formatoDecimal.format(Math.abs(porcentaje))}\u00a0%`}
      </span>
      <span className="truncate text-muted-foreground">{referencia}</span>
    </p>
  );
}

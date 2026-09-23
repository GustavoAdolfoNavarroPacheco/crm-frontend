import type { ReactNode } from 'react';
import { Bar, CartesianGrid, Cell, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { cn } from '@/lib/utils';
import type { ModoPanel } from './MetricPanel';
import { fmtEntero } from './formatos';

export interface PuntoTendencia {
  etiqueta: string;
  valor: number;
  /** Objetivo del mismo período (p. ej. meta de facturación del mes). */
  meta?: number;
}

interface GraficaTendenciaProps {
  datos: PuntoTendencia[];
  modo: ModoPanel;
  nombreValor: string;
  nombreMeta?: string;
  formatoValor?: (valor: number) => string;
  /** Formato corto para el eje Y (p. ej. "$12 M"). */
  formatoEje?: (valor: number) => string;
}

const EJE = { fill: 'hsl(var(--muted-foreground))', fontSize: 11 };

/**
 * Serie temporal de Métricas: columnas del valor (azul de marca, una serie; solo la mayor a
 * opacidad plena) y, si hay metas,
 * la meta como línea punteada neutra sobre el MISMO eje — misma unidad, así que nunca hace
 * falta un segundo eje. Con dos series va leyenda (identidad nunca solo por color: la meta
 * además es punteada). Tooltip propio con los tokens del tema.
 */
export function GraficaTendencia({
  datos,
  modo,
  nombreValor,
  nombreMeta = 'Meta',
  formatoValor = fmtEntero,
  formatoEje = formatoValor,
}: GraficaTendenciaProps) {
  const conMeta = datos.some((d) => (d.meta ?? 0) > 0);
  // Mismo criterio que RankingBarras/ColumnasSerie: solo el período máximo a opacidad plena.
  const maximo = Math.max(0, ...datos.map((d) => d.valor));

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      {conMeta && (
        <div className="flex items-center gap-4 text-[11px] text-muted-foreground" aria-hidden="true">
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-[3px] bg-[hsl(var(--chart-1))]" />
            {nombreValor}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-4 border-t-2 border-dashed border-muted-foreground" />
            {nombreMeta}
          </span>
        </div>
      )}
      <div className={cn('min-h-0 w-full', modo === 'ampliado' ? 'h-[420px]' : 'h-[260px] flex-1')}>
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={datos} margin={{ top: 8, right: 4, left: 0, bottom: 0 }} barCategoryGap="22%">
            <CartesianGrid vertical={false} stroke="hsl(var(--border))" strokeDasharray="3 4" />
            <XAxis dataKey="etiqueta" axisLine={false} tickLine={false} tick={EJE} interval="preserveStartEnd" minTickGap={8} />
            <YAxis axisLine={false} tickLine={false} tick={EJE} tickFormatter={formatoEje} width={56} />
            <Tooltip
              cursor={{ fill: 'hsl(var(--muted) / 0.5)' }}
              content={({ active, payload, label }) => {
                if (!active || !payload?.length) return null;
                const punto = payload[0].payload as PuntoTendencia;
                const cumplimiento = punto.meta ? (punto.valor / punto.meta) * 100 : null;
                return (
                  <div className="min-w-[160px] rounded-lg border border-border bg-popover px-3 py-2 shadow-lg">
                    <p className="mb-1 text-[11px] font-medium capitalize text-muted-foreground">{label}</p>
                    <FilaTooltip muestra={<span className="h-2 w-2 rounded-[2px] bg-[hsl(var(--chart-1))]" />} nombre={nombreValor} valor={formatoValor(punto.valor)} />
                    {punto.meta ? (
                      <>
                        <FilaTooltip muestra={<span className="w-2.5 border-t-2 border-dashed border-muted-foreground" />} nombre={nombreMeta} valor={formatoValor(punto.meta)} />
                        <p className="mt-1 border-t border-border pt-1 text-[11px] tabular-nums text-muted-foreground">
                          Cumplimiento{' '}
                          <span className="font-semibold text-popover-foreground">{Math.round(cumplimiento ?? 0)}&nbsp;%</span>
                        </p>
                      </>
                    ) : null}
                  </div>
                );
              }}
            />
            <Bar
              dataKey="valor"
              name={nombreValor}
              fill="hsl(var(--chart-1))"
              radius={[4, 4, 0, 0]}
              maxBarSize={32}
              animationDuration={900}
              animationEasing="ease-out"
            >
              {datos.map((d) => (
                <Cell key={d.etiqueta} fillOpacity={d.valor === maximo && maximo > 0 ? 1 : 0.45} />
              ))}
            </Bar>
            {conMeta && (
              <Line
                dataKey="meta"
                name={nombreMeta}
                type="monotone"
                stroke="hsl(var(--muted-foreground))"
                strokeWidth={2}
                strokeDasharray="5 4"
                dot={{ r: 3, fill: 'hsl(var(--card))', stroke: 'hsl(var(--muted-foreground))', strokeWidth: 2 }}
                activeDot={{ r: 4 }}
                connectNulls
                animationDuration={900}
              />
            )}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

function FilaTooltip({ muestra, nombre, valor }: { muestra: ReactNode; nombre: string; valor: string }) {
  return (
    <p className="flex items-center justify-between gap-3 text-xs">
      <span className="flex items-center gap-1.5 text-muted-foreground">
        {muestra}
        {nombre}
      </span>
      <span className="font-semibold tabular-nums text-popover-foreground">{valor}</span>
    </p>
  );
}

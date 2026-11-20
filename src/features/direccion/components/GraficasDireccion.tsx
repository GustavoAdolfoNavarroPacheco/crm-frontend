import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { fmtCOP, fmtEntero, fmtPct, pct } from '@/components/shared/metricas/formatos';
import { cn } from '@/lib/utils';
import type { FormatoCifra, GraficaCircularModelo, GraficaXYModelo, PuntoXYDireccion } from '../data/resumenDireccion';

const ESTILO_EJE = { fill: 'hsl(var(--muted-foreground))', fontSize: 11 };

function formatearValor(valor: number, formato: FormatoCifra): string {
  if (formato === 'cop') return fmtCOP(valor);
  if (formato === 'pct') return fmtPct(valor);
  return fmtEntero(valor);
}

function TooltipTarjeta({
  titulo,
  filas,
  nota,
}: {
  titulo: string;
  filas: { nombre: string; valor: string; color: string }[];
  nota?: string;
}) {
  return (
    <div className="min-w-[152px] rounded-lg border border-border bg-popover px-3 py-2 shadow-lg">
      <p className="mb-1 text-xs font-medium text-muted-foreground">{titulo}</p>
      {filas.map((f) => (
        <p key={f.nombre} className="flex items-center justify-between gap-3 text-xs">
          <span className="flex items-center gap-1.5 text-muted-foreground">
            <span className="h-2 w-2 shrink-0 rounded-[2px]" style={{ background: f.color }} />
            {f.nombre}
          </span>
          <span className="font-semibold tabular-nums text-popover-foreground">{f.valor}</span>
        </p>
      ))}
      {nota && <p className="mt-1 border-t border-border pt-1 text-[11px] text-muted-foreground">{nota}</p>}
    </div>
  );
}

export function GraficaXYDireccion({
  grafica,
  esperando = false,
  className,
}: {
  grafica: GraficaXYModelo;
  esperando?: boolean;
  className?: string;
}) {
  const tieneDatos = grafica.datos.some((d) => d.valor > 0 || (d.valor2 ?? 0) > 0);
  const conSerie2 = Boolean(grafica.serie2Nombre && grafica.color2);
  const maximo = Math.max(0, ...grafica.datos.map((d) => (grafica.apilada ? d.valor + (d.valor2 ?? 0) : Math.max(d.valor, d.valor2 ?? 0))));
  const anchoEjeY = grafica.formato === 'cop' ? 54 : 30;

  return (
    <section
      className={cn('flex min-w-0 flex-col overflow-hidden rounded-xl border border-border bg-card shadow-xs', className)}
      aria-label={grafica.titulo}
    >
      <header className="flex min-h-12 shrink-0 items-center justify-between gap-3 border-b border-border px-4 py-2.5">
        <div className="min-w-0">
          <h3 className="truncate text-sm font-semibold text-foreground">{grafica.titulo}</h3>
          {grafica.subtitulo && <p className="truncate text-[11px] text-muted-foreground">{grafica.subtitulo}</p>}
        </div>
        {conSerie2 && (
          <div className="flex shrink-0 items-center gap-3 text-[11px] text-muted-foreground" aria-hidden="true">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-[2px]" style={{ background: grafica.color1 }} />
              {grafica.serie1Nombre}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-[2px]" style={{ background: grafica.color2 }} />
              {grafica.serie2Nombre}
            </span>
          </div>
        )}
      </header>
      <div className="flex flex-1 flex-col justify-center px-3 py-3">
        {esperando ? (
          <div className="flex h-[212px] items-end gap-3 px-4 pb-4" aria-busy="true">
            <span className="h-20 flex-1 animate-pulse rounded bg-muted motion-reduce:animate-none" />
            <span className="h-32 flex-1 animate-pulse rounded bg-muted motion-reduce:animate-none" />
            <span className="h-24 flex-1 animate-pulse rounded bg-muted motion-reduce:animate-none" />
            <span className="h-36 flex-1 animate-pulse rounded bg-muted motion-reduce:animate-none" />
          </div>
        ) : !tieneDatos ? (
          <p className="flex h-[212px] items-center justify-center px-4 text-center text-xs text-muted-foreground">
            {grafica.vacio ?? 'Sin datos registrados para esta gráfica.'}
          </p>
        ) : (
          <div
            className="h-[212px] w-full"
            role="img"
            aria-label={`${grafica.titulo}: ${grafica.datos.map((d) => `${d.tituloCompleto ?? d.etiqueta} ${formatearValor(d.valor, grafica.formato)}`).join(', ')}`}
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={grafica.datos} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barCategoryGap="24%">
                <CartesianGrid vertical={false} stroke="hsl(var(--border))" strokeDasharray="3 4" />
                <XAxis dataKey="etiqueta" axisLine={false} tickLine={false} tick={ESTILO_EJE} interval={0} />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={ESTILO_EJE}
                  allowDecimals={false}
                  width={anchoEjeY}
                  tickFormatter={(v: number) => formatearValor(v, grafica.formato)}
                />
                <Tooltip
                  cursor={{ fill: 'hsl(var(--muted) / 0.45)' }}
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const p = payload[0].payload as PuntoXYDireccion;
                    const filas = [
                      { nombre: grafica.serie1Nombre, valor: formatearValor(p.valor, grafica.formato), color: grafica.color1 },
                    ];
                    if (conSerie2 && grafica.serie2Nombre && grafica.color2) {
                      filas.push({
                        nombre: grafica.serie2Nombre,
                        valor: formatearValor(p.valor2 ?? 0, grafica.formato),
                        color: grafica.color2,
                      });
                    }
                    return <TooltipTarjeta titulo={p.tituloCompleto ?? p.etiqueta} filas={filas} nota={p.detalle} />;
                  }}
                />
                <Bar
                  dataKey="valor"
                  stackId={grafica.apilada ? 'a' : undefined}
                  fill={grafica.color1}
                  radius={grafica.apilada ? [0, 0, 0, 0] : [4, 4, 0, 0]}
                  maxBarSize={28}
                  animationDuration={700}
                  animationEasing="ease-out"
                >
                  {!conSerie2 &&
                    grafica.datos.map((d) => (
                      <Cell key={d.etiqueta} fill={grafica.color1} fillOpacity={d.valor === maximo && maximo > 0 ? 1 : 0.55} />
                    ))}
                </Bar>
                {conSerie2 && grafica.color2 && (
                  <Bar
                    dataKey="valor2"
                    stackId={grafica.apilada ? 'a' : undefined}
                    fill={grafica.color2}
                    radius={[4, 4, 0, 0]}
                    maxBarSize={28}
                    animationDuration={700}
                    animationEasing="ease-out"
                  />
                )}
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </section>
  );
}

export function GraficaCircularDireccion({
  grafica,
  esperando = false,
  className,
}: {
  grafica: GraficaCircularModelo;
  esperando?: boolean;
  className?: string;
}) {
  const conValor = grafica.segmentos.filter((s) => s.valor > 0);
  const total = conValor.reduce((s, x) => s + x.valor, 0);
  const esDona = grafica.variante === 'dona';
  const textoCentro = grafica.valorCentro ?? formatearValor(total, grafica.formato);

  return (
    <section
      className={cn('flex min-w-0 flex-col overflow-hidden rounded-xl border border-border bg-card shadow-xs', className)}
      aria-label={grafica.titulo}
    >
      <header className="flex min-h-12 shrink-0 items-center justify-between gap-2 border-b border-border px-4 py-2.5">
        <div className="min-w-0">
          <h3 className="truncate text-sm font-semibold text-foreground">{grafica.titulo}</h3>
          {grafica.subtitulo && <p className="truncate text-[11px] text-muted-foreground">{grafica.subtitulo}</p>}
        </div>
        <span className="shrink-0 rounded-md bg-muted/60 px-2 py-0.5 text-[11px] font-medium tabular-nums text-muted-foreground">
          {esDona ? 'Dona' : 'Torta'}
        </span>
      </header>
      <div className="flex flex-1 flex-col justify-center gap-2.5 px-4 py-3">
        {esperando ? (
          <div className="flex h-[212px] flex-col items-center justify-center gap-3" aria-busy="true">
            <span className="h-28 w-28 animate-pulse rounded-full bg-muted motion-reduce:animate-none" />
            <span className="h-3 w-36 animate-pulse rounded bg-muted motion-reduce:animate-none" />
          </div>
        ) : total === 0 ? (
          <p className="flex h-[212px] items-center justify-center px-3 text-center text-xs text-muted-foreground">
            {grafica.vacio ?? 'Sin datos disponibles para esta distribución.'}
          </p>
        ) : (
          <>
            <div
              className="relative mx-auto h-[138px] w-full max-w-[180px] shrink-0"
              role="img"
              aria-label={`${grafica.titulo}: ${conValor.map((s) => `${s.etiqueta} ${formatearValor(s.valor, grafica.formato)}`).join(', ')}`}
            >
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const seg = payload[0].payload as { etiqueta: string; valor: number; color: string };
                      return (
                        <TooltipTarjeta
                          titulo={seg.etiqueta}
                          filas={[
                            {
                              nombre: grafica.etiquetaCentro ?? 'Valor',
                              valor: `${formatearValor(seg.valor, grafica.formato)} · ${fmtPct(pct(seg.valor, total))}`,
                              color: seg.color,
                            },
                          ]}
                        />
                      );
                    }}
                  />
                  <Pie
                    data={conValor}
                    dataKey="valor"
                    nameKey="etiqueta"
                    innerRadius={esDona ? '58%' : 0}
                    outerRadius="90%"
                    paddingAngle={conValor.length > 1 ? (esDona ? 3 : 1.5) : 0}
                    cornerRadius={esDona ? 4 : 2}
                    stroke="none"
                    animationDuration={700}
                  >
                    {conValor.map((seg) => (
                      <Cell key={seg.etiqueta} fill={seg.color} />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              {esDona && (
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-lg font-semibold leading-none tabular-nums text-foreground">{textoCentro}</span>
                  {grafica.etiquetaCentro && (
                    <span className="mt-1 text-[11px] text-muted-foreground">{grafica.etiquetaCentro}</span>
                  )}
                </div>
              )}
            </div>
            <ul className="space-y-1">
              {grafica.segmentos.map((seg) => {
                const porcentaje = total > 0 ? Math.round((seg.valor / total) * 100) : 0;
                return (
                  <li key={seg.etiqueta} className="flex items-center gap-2 text-xs">
                    <span
                      className={cn('h-2 w-2 shrink-0 rounded-[2px]', seg.valor === 0 && 'opacity-35')}
                      style={{ background: seg.color }}
                      aria-hidden="true"
                    />
                    <span className="min-w-0 flex-1 truncate text-muted-foreground">{seg.etiqueta}</span>
                    <span className="shrink-0 font-medium tabular-nums text-foreground">
                      {formatearValor(seg.valor, grafica.formato)}
                    </span>
                    <span className="w-9 shrink-0 text-right tabular-nums text-muted-foreground">{porcentaje} %</span>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </div>
    </section>
  );
}

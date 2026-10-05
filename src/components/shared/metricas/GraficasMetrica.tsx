import type { ReactNode } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, LabelList, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { cn } from '@/lib/utils';
import type { ModoPanel } from './MetricPanel';
import { fmtEntero, fmtPct, pct } from './formatos';

export interface PuntoGrafica {
  etiqueta: string;
  valor: number;
  /** Segunda serie opcional (p. ej. «ganadas» dentro del total). */
  valor2?: number;
}

const EJE = { fill: 'hsl(var(--muted-foreground))', fontSize: 12 };
const AZUL = 'hsl(var(--chart-1))';
const NEUTRO = 'hsl(var(--chart-otros))';
const alturaDe = (modo: ModoPanel, normal: number) => (modo === 'ampliado' ? Math.round(normal * 1.6) : normal);

function TooltipGrafica({ titulo, filas }: { titulo: string; filas: { nombre: string; valor: string; color: string }[] }) {
  return (
    <div className="min-w-[150px] rounded-lg border border-border bg-popover px-3 py-2 shadow-lg">
      <p className="mb-1 text-xs font-medium text-muted-foreground">{titulo}</p>
      {filas.map((f) => (
        <p key={f.nombre} className="flex items-center justify-between gap-3 text-xs">
          <span className="flex items-center gap-1.5 text-muted-foreground">
            <span className="h-2 w-2 rounded-[2px]" style={{ background: f.color }} />
            {f.nombre}
          </span>
          <span className="font-semibold tabular-nums text-popover-foreground">{f.valor}</span>
        </p>
      ))}
    </div>
  );
}

/** Rótulo del eje X en hasta dos líneas (recharts no parte el texto por sí solo). */
function TickDosLineas({ x, y, payload }: { x?: number; y?: number; payload?: { value: string } }) {
  const palabras = (payload?.value ?? '').split(' ');
  const mitad = Math.ceil(palabras.length / 2);
  const lineas = palabras.length > 1 ? [palabras.slice(0, mitad).join(' '), palabras.slice(mitad).join(' ')] : palabras;
  return (
    <text x={x} y={y} textAnchor="middle" fill="hsl(var(--muted-foreground))" fontSize={12}>
      {lineas.map((l, i) => (
        <tspan key={i} x={x} dy={i === 0 ? 12 : 12}>
          {l}
        </tspan>
      ))}
    </text>
  );
}

interface ColumnasProps {
  datos: PuntoGrafica[];
  modo: ModoPanel;
  nombreValor: string;
  formatoValor?: (v: number) => string;
  altura?: number;
}

/** Columnas de una serie en orden dado (p. ej. las etapas del pipeline): la de mayor valor a
 * opacidad plena, el resto atenuadas, con animación de crecimiento. */
export function GraficaColumnas({ datos, modo, nombreValor, formatoValor = fmtEntero, altura = 240 }: ColumnasProps) {
  const maximo = Math.max(0, ...datos.map((d) => d.valor));
  return (
    <div className="w-full" style={{ height: alturaDe(modo, altura) }} role="img" aria-label={`${nombreValor}: ${datos.map((d) => `${d.etiqueta} ${formatoValor(d.valor)}`).join(', ')}`}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={datos} margin={{ top: 18, right: 4, left: -18, bottom: 0 }} barCategoryGap="20%">
          <CartesianGrid vertical={false} stroke="hsl(var(--border))" strokeDasharray="3 4" />
          <XAxis dataKey="etiqueta" axisLine={false} tickLine={false} interval={0} height={36} tick={<TickDosLineas />} />
          <YAxis axisLine={false} tickLine={false} tick={EJE} allowDecimals={false} tickFormatter={formatoValor} width={44} />
          <Tooltip
            cursor={{ fill: 'hsl(var(--muted) / 0.5)' }}
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              const p = payload[0].payload as PuntoGrafica;
              return <TooltipGrafica titulo={p.etiqueta} filas={[{ nombre: nombreValor, valor: formatoValor(p.valor), color: AZUL }]} />;
            }}
          />
          <Bar dataKey="valor" radius={[5, 5, 0, 0]} maxBarSize={38} animationDuration={900} animationEasing="ease-out">
            {datos.map((d) => (
              <Cell key={d.etiqueta} fill={AZUL} fillOpacity={d.valor === maximo && maximo > 0 ? 1 : 0.4} />
            ))}
            <LabelList dataKey="valor" position="top" formatter={(v: unknown) => (Number(v) > 0 ? formatoValor(Number(v)) : '')} fill="hsl(var(--foreground))" fontSize={12} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

interface BarrasHProps {
  datos: PuntoGrafica[];
  modo: ModoPanel;
  nombreValor: string;
  /** Con segunda serie (`valor2`) se dibuja encima de la primera y se muestra leyenda. */
  nombreValor2?: string;
  formatoValor?: (v: number) => string;
  /** Ancho reservado para las etiquetas de categoría. */
  anchoEtiqueta?: number;
  altoFila?: number;
}

/** Barras horizontales para categorías con nombre largo (canales, responsables, funnel). */
export function GraficaBarrasH({ datos, modo, nombreValor, nombreValor2, formatoValor = fmtEntero, anchoEtiqueta = 110, altoFila = 36 }: BarrasHProps) {
  const maximo = Math.max(0, ...datos.map((d) => d.valor));
  const conSerie2 = nombreValor2 !== undefined;
  const alto = Math.max(140, datos.length * altoFila + 16) * (modo === 'ampliado' ? 1.2 : 1);
  return (
    <div className="flex w-full flex-col gap-2">
      {conSerie2 && (
        <div className="flex items-center gap-4 text-xs text-muted-foreground" aria-hidden="true">
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: NEUTRO, opacity: 0.45 }} />{nombreValor}</span>
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: AZUL }} />{nombreValor2}</span>
        </div>
      )}
      <div className="w-full" style={{ height: alto }} role="img" aria-label={`${nombreValor}: ${datos.map((d) => `${d.etiqueta} ${formatoValor(d.valor)}`).join(', ')}`}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={datos} layout="vertical" margin={{ top: 2, right: 40, left: 0, bottom: 2 }} barCategoryGap="28%">
            <XAxis type="number" hide domain={[0, 'dataMax']} />
            <YAxis type="category" dataKey="etiqueta" axisLine={false} tickLine={false} tick={EJE} width={anchoEtiqueta} interval={0} />
            <Tooltip
              cursor={{ fill: 'hsl(var(--muted) / 0.5)' }}
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const p = payload[0].payload as PuntoGrafica;
                const filas = [{ nombre: nombreValor, valor: formatoValor(p.valor), color: conSerie2 ? NEUTRO : AZUL }];
                if (conSerie2) filas.push({ nombre: nombreValor2, valor: formatoValor(p.valor2 ?? 0), color: AZUL });
                return <TooltipGrafica titulo={p.etiqueta} filas={filas} />;
              }}
            />
            <Bar dataKey="valor" radius={[0, 5, 5, 0]} barSize={conSerie2 ? 16 : 14} animationDuration={900} animationEasing="ease-out">
              {datos.map((d) => (
                <Cell key={d.etiqueta} fill={conSerie2 ? NEUTRO : AZUL} fillOpacity={conSerie2 ? 0.4 : d.valor === maximo && maximo > 0 ? 1 : 0.45} />
              ))}
              <LabelList dataKey="valor" position="right" formatter={(v: unknown) => formatoValor(Number(v))} fill="hsl(var(--foreground))" fontSize={12} />
            </Bar>
            {conSerie2 && (
              <Bar dataKey="valor2" fill={AZUL} radius={[0, 5, 5, 0]} barSize={8} animationDuration={900} animationEasing="ease-out" />
            )}
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

interface DonutProps {
  datos: PuntoGrafica[];
  modo: ModoPanel;
  /** Texto bajo el total del centro (p. ej. «vinculaciones»). */
  etiquetaTotal: string;
  altura?: number;
}

const OPACIDADES = [1, 0.6, 0.32, 0.18];

/** Dona de una sola familia de color (azul de marca a distintas opacidades) con el total al
 * centro y leyenda con valor y porcentaje. La identidad nunca depende solo del color: cada
 * segmento se nombra en la leyenda. */
export function GraficaDonut({ datos, modo, etiquetaTotal, altura = 200 }: DonutProps) {
  const total = datos.reduce((a, d) => a + d.valor, 0);
  const conValor = datos.filter((d) => d.valor > 0);
  return (
    <div className="flex flex-1 flex-col items-center gap-4 sm:flex-row sm:justify-around">
      <div className="relative w-full max-w-[220px] shrink-0" style={{ height: alturaDe(modo, altura) }}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Tooltip
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const p = payload[0].payload as PuntoGrafica;
                return <TooltipGrafica titulo={p.etiqueta} filas={[{ nombre: etiquetaTotal, valor: `${fmtEntero(p.valor)} · ${fmtPct(pct(p.valor, total))}`, color: AZUL }]} />;
              }}
            />
            <Pie data={conValor} dataKey="valor" nameKey="etiqueta" innerRadius="62%" outerRadius="92%" paddingAngle={conValor.length > 1 ? 3 : 0} stroke="none" cornerRadius={4} animationDuration={900}>
              {conValor.map((d, i) => (
                <Cell key={d.etiqueta} fill={AZUL} fillOpacity={OPACIDADES[i % OPACIDADES.length]} />
              ))}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-semibold tabular-nums text-foreground">{fmtEntero(total)}</span>
          <span className="text-xs text-muted-foreground">{etiquetaTotal}</span>
        </div>
      </div>
      <ul className="flex w-full min-w-0 flex-col gap-2 sm:max-w-[200px]">
        {datos.map((d) => {
          const idx = conValor.findIndex((c) => c.etiqueta === d.etiqueta);
          return (
            <li key={d.etiqueta} className="flex items-center gap-2 text-xs">
              <span className={cn('h-2.5 w-2.5 shrink-0 rounded-[3px]', idx < 0 && 'border border-border')} style={idx >= 0 ? { background: AZUL, opacity: OPACIDADES[idx % OPACIDADES.length] } : undefined} />
              <span className="min-w-0 flex-1 truncate text-foreground">{d.etiqueta}</span>
              <span className="tabular-nums text-foreground">{fmtEntero(d.valor)}</span>
              <span className="w-10 text-right tabular-nums text-muted-foreground">{fmtPct(pct(d.valor, total))}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

interface MiniProps {
  valores: number[];
  etiquetas: string[];
}

/** Sparkline de columnas para las tarjetas de detalle: sin ejes ni tooltip, solo la forma. */
export function MiniColumnas({ valores, etiquetas }: MiniProps): ReactNode {
  const datos = valores.map((v, i) => ({ etiqueta: etiquetas[i], valor: v }));
  const maximo = Math.max(0, ...valores);
  return (
    <div className="h-10 w-20 shrink-0" aria-hidden="true">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={datos} margin={{ top: 2, right: 0, left: 0, bottom: 0 }} barCategoryGap="18%">
          <Bar dataKey="valor" radius={[2, 2, 0, 0]} isAnimationActive animationDuration={800}>
            {datos.map((d) => (
              <Cell key={d.etiqueta} fill={AZUL} fillOpacity={d.valor === maximo && maximo > 0 ? 1 : 0.4} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

import { useMemo, useState } from 'react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Progress } from '@/components/ui/progress';
import { useData } from '@/contexts/DataContext';
import { Target, TrendingUp, DollarSign, Calendar, BarChart3 } from 'lucide-react';
import { formatCurrency } from '@/lib/utils';
import { MetricCard } from '@/components/shared/MetricCard';
import { ChartPanel } from '@/components/shared/ChartPanel';
import { EmptyState } from '@/components/shared/EmptyState';
import { CHART_COLORS } from '@/lib/chartColors';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell
} from 'recharts';

export default function MetricasCarteraPage() {
  const { facturas, proyectos, metas, empresas } = useData();
  const [empresaFilter, setEmpresaFilter] = useState<string>('all');
  const [anioFilter, setAnioFilter] = useState<string>(new Date().getFullYear().toString());

  const metricas = useMemo(() => {
    const facturasMap = new Map<string, { fecha: Date; valor: number; empresaId?: string }>();

    proyectos.forEach(p => {
      (p.facturas || []).forEach(f => {
        if (!f.numeroFactura) return;
        facturasMap.set(String(f.numeroFactura).trim().toLowerCase(), {
            fecha: f.fecha,
            valor: f.valor,
            empresaId: p.empresaId
        });
      });
    });

    facturas.forEach(f => {
      if (!f.numeroFactura) return;
      const key = String(f.numeroFactura).trim().toLowerCase();
      if (!facturasMap.has(key)) {
        facturasMap.set(key, {
            fecha: f.fecha,
            valor: f.valorTotal,
            empresaId: f.empresaId
        });
      }
    });

    const filtradas = Array.from(facturasMap.values()).filter(f => {
        const fecha = new Date(f.fecha);
        const matchEmpresa = empresaFilter === 'all' || f.empresaId === empresaFilter;
        const matchAnio = anioFilter === 'all' || fecha.getFullYear().toString() === anioFilter;
        return matchEmpresa && matchAnio;
    });

    const total = filtradas.reduce((sum, f) => sum + f.valor, 0);

    const porMesData = filtradas.reduce((acc, f) => {
      const fecha = new Date(f.fecha);
      const key = `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, '0')}`;
      if (!acc[key]) {
        acc[key] = { key, label: fecha.toLocaleDateString('es-CO', { month: 'short', year: '2-digit' }), facturado: 0, meta: 0 };
      }
      acc[key].facturado += f.valor;
      return acc;
    }, {} as Record<string, any>);

    // Solo mostrar metas si no hay filtro de empresa o si el filtro de empresa coincide?
    // Las metas son globales usualmente.
    metas.filter(m => m.tipo === 'facturacion').forEach(meta => {
      const key = `${meta.anio}-${String(parseInt(meta.mes) + 1).padStart(2, '0')}`;
      const matchAnioMeta = anioFilter === 'all' || meta.anio === anioFilter;
      if (matchAnioMeta) {
        if (porMesData[key]) {
            porMesData[key].meta = meta.valor;
        } else if (empresaFilter === 'all') { // Solo crear entradas de meta vacías si no estamos filtrando por empresa específica
            const date = new Date(parseInt(meta.anio), parseInt(meta.mes));
            porMesData[key] = { key, label: date.toLocaleDateString('es-CO', { month: 'short', year: '2-digit' }), facturado: 0, meta: meta.valor };
        }
      }
    });

    const chartData = Object.values(porMesData).sort((a: any, b: any) => a.key.localeCompare(b.key));

    const porAnio = Object.entries(
      filtradas.reduce((acc, f) => {
        const anio = new Date(f.fecha).getFullYear().toString();
        acc[anio] = (acc[anio] || 0) + f.valor;
        return acc;
      }, {} as Record<string, number>)
    ).map(([name, value]) => ({ name, value })).sort((a, b) => b.name.localeCompare(a.name));

    return { total, chartData, porAnio };
  }, [facturas, proyectos, metas, empresaFilter, anioFilter]);

  const aniosDisponibles = useMemo(() => {
    const years = new Set<string>([new Date().getFullYear().toString()]);
    facturas.forEach(f => years.add(new Date(f.fecha).getFullYear().toString()));
    proyectos.forEach(p => (p.facturas || []).forEach(f => years.add(new Date(f.fecha).getFullYear().toString())));
    return Array.from(years).sort((a, b) => b.localeCompare(a));
  }, [facturas, proyectos]);

  return (
    <div className="flex flex-col gap-3 lg:h-full lg:min-h-0">
      {/* Redistribución: 1) KPIs, 2) Filtros, 3) Gráficas — antes los filtros iban primero,
          agrupados con el título en MetricsHeader. El título "Métricas de Facturación" ya no
          se repite aquí: lo muestra la barra superior (TopNavbar). Los KPIs y los filtros ahora
          quedan siempre visibles (antes desaparecían junto con las gráficas si no había
          facturas) — solo el bloque de gráficas cae a un EmptyState cuando no hay datos. */}
      <div className="shrink-0 grid grid-cols-1 md:grid-cols-3 gap-2.5">
        <MetricCard
          title="Total Facturado"
          value={formatCurrency(metricas.total, { compact: true })}
          icon={<DollarSign />}
          description="Ventas totales consolidadas"
          color="text-blue-600"
        />

        {(() => {
          const now = new Date();
          const key = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
          const current = metricas.chartData.find((d: any) => d.key === key);

          if (!current || current.meta === 0) return (
            <div className="md:col-span-2 h-full">
              <MetricCard
                title="Cumplimiento del Mes"
                icon={<Target />}
                emptyState={{
                  icon: <Calendar className="h-4 w-4 shrink-0" />,
                  message: `Sin metas definidas para ${now.toLocaleDateString('es-CO', { month: 'long', year: 'numeric' })}`,
                }}
              />
            </div>
          );

          const porcentaje = Math.min(110, (current.facturado / current.meta) * 100);

          return (
            <div className="md:col-span-2 h-full">
              <MetricCard
                title="Cumplimiento del Mes"
                icon={<Target />}
                value={`${porcentaje.toFixed(1)}%`}
                description={`${formatCurrency(current.facturado)} de ${formatCurrency(current.meta)}`}
                color="text-primary"
              >
                <Progress value={Math.min(100, porcentaje)} className="h-2 mt-1 [&>div]:bg-primary" />
              </MetricCard>
            </div>
          );
        })()}
      </div>

      <div className="flex flex-wrap items-center gap-2 shrink-0">
        <Select value={empresaFilter} onValueChange={setEmpresaFilter}>
          <SelectTrigger className="w-[180px] bg-card shadow-sm">
            <SelectValue placeholder="Empresa" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas las Empresas</SelectItem>
            {empresas.map(e => (
              <SelectItem key={e.id} value={e.id}>{e.nombre}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={anioFilter} onValueChange={setAnioFilter}>
          <SelectTrigger className="w-[90px] bg-card shadow-sm">
            <SelectValue placeholder="Año" />
          </SelectTrigger>
          <SelectContent>
            {aniosDisponibles.map(anio => (
              <SelectItem key={anio} value={anio}>{anio}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {metricas.chartData.length === 0 ? (
        <EmptyState
          className="lg:flex-1 lg:min-h-0 min-h-[320px]"
          icon={<DollarSign />}
          title="Sin facturas registradas"
          description="Registra facturas o ajusta los filtros para ver la tendencia de facturación y el cumplimiento de metas."
        />
      ) : (
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 lg:flex-1 lg:min-h-0">
        <ChartPanel
          title="Tendencia de Facturación vs Metas"
          icon={<BarChart3 className="h-4 w-4 text-blue-500 shrink-0" />}
          description="Historial de ventas mensuales comparadas con objetivos"
          className="h-[340px] lg:h-full lg:max-h-[480px] lg:col-span-2 bg-white dark:bg-card/50"
        >
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={metricas.chartData} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
              <defs>
                <linearGradient id="colorFact" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#2ca1ff" stopOpacity={0.3}/>
                  <stop offset="95%" stopColor="#2ca1ff" stopOpacity={0}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
              <XAxis
                dataKey="label"
                axisLine={false}
                tickLine={false}
                tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11, fontWeight: 500 }}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }}
                tickFormatter={(value) => `$${(value / 1000000).toFixed(0)}M`}
                width={40}
                domain={[0, 'dataMax']}
              />
              <RechartsTooltip
                contentStyle={{ background: 'hsl(var(--popover))', color: 'hsl(var(--popover-foreground))', borderRadius: '12px', border: 'none', boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1)' }}
                formatter={(value: number) => [formatCurrency(value), '']}
              />
              <Area
                type="monotone"
                dataKey="facturado"
                stroke="#2ca1ff"
                strokeWidth={3}
                fillOpacity={1}
                fill="url(#colorFact)"
                name="Facturado"
              />
              <Area
                type="monotone"
                dataKey="meta"
                stroke="#72c0ff"
                strokeWidth={2}
                strokeDasharray="5 5"
                fill="transparent"
                name="Meta"
              />
            </AreaChart>
          </ResponsiveContainer>
        </ChartPanel>

        <ChartPanel title="Ventas Anuales" description="Cierre por año calendario" className="h-[340px] lg:h-full lg:max-h-[480px] bg-white dark:bg-card/50">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={metricas.porAnio} margin={{ top: 8, right: 4, left: -4, bottom: 0 }}>
              <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 11 }} />
              <RechartsTooltip
                cursor={{ fill: 'hsl(var(--muted))' }}
                contentStyle={{ background: 'hsl(var(--popover))', color: 'hsl(var(--popover-foreground))', borderRadius: '12px', border: 'none' }}
                formatter={(value: number) => formatCurrency(value)}
              />
              <Bar dataKey="value" radius={[6, 6, 0, 0]} barSize={30}>
                {metricas.porAnio.map((_, index) => (
                  <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartPanel>
      </div>
      )}
    </div>
  );
}

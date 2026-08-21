import { useMemo, useState } from 'react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { BarChart3, PieChart as PieChartIcon, Target, TrendingUp, Briefcase } from 'lucide-react';
import { useData } from '@/contexts/DataContext';
import { ESTADOS_PROYECTO_ORDENADOS } from '@/features/proyectos/data/estadosProyecto';
import { MetricsHeader } from '@/components/shared/MetricsHeader';
import { MetricCard } from '@/components/shared/MetricCard';
import { ChartPanel } from '@/components/shared/ChartPanel';
import { EmptyState } from '@/components/shared/EmptyState';
import { CHART_COLORS, getEstadoColorHex } from '@/lib/chartColors';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
  Cell,
  PieChart,
  Pie,
  Legend,
} from 'recharts';

export default function MetricasProyectosPage() {
  const { proyectos, estados } = useData();

  const [etapaFilter, setEtapaFilter] = useState<string>('all');
  const [estadoFilter, setEstadoFilter] = useState<string>('all');
  const [comercialFilter, setComercialFilter] = useState<string>('all');
  const [lineaFilter, setLineaFilter] = useState<string>('all');

  const stats = useMemo(() => {
    const filtrados = proyectos.filter(p => {
      const estado = p.estado?.toLowerCase() || '';
      const matchEtapa = etapaFilter === 'all' || p.etapaActual === etapaFilter;
      const matchEstado = estadoFilter === 'all'
        ? (!estado.includes('archivado') && !estado.includes('perdido') && !estado.includes('perdida') && !estado.includes('cancelado') && !estado.includes('cancelada'))
        : estado === estadoFilter.toLowerCase();
      const matchComercial = comercialFilter === 'all' || p.comercial === comercialFilter;
      const matchLinea = lineaFilter === 'all' || p.linea === lineaFilter;
      return matchEtapa && matchEstado && matchComercial && matchLinea;
    });

    const total = filtrados.length;
    const cerrados = filtrados.filter(p => p.estado === 'cerrado').length;
    const efectividad = total > 0 ? Math.round((cerrados / total) * 100) : 0;

    const valorTotal = filtrados.reduce((acc, p) => {
      const valor = p.valorFinal > 0 ? p.valorFinal : (p.valorAproximado || 0);
      return acc + valor;
    }, 0);

    const porEtapa = Object.entries(
      filtrados.reduce((acc, p) => {
        const key = p.etapaActual || 'N/A';
        acc[key] = (acc[key] || 0) + 1;
        return acc;
      }, {} as Record<string, number>)
    ).map(([name, value]) => ({ name: name.toUpperCase(), value }));

    const porFase = Object.entries(
      filtrados.reduce((acc, p) => {
        const key = p.faseActual || 'N/A';
        acc[key] = (acc[key] || 0) + 1;
        return acc;
      }, {} as Record<string, number>)
    ).map(([name, value]) => ({ name, value }));

    const porEstado = Object.entries(
      filtrados.reduce((acc, p) => {
        const key = p.estado || 'N/A';
        acc[key] = (acc[key] || 0) + 1;
        return acc;
      }, {} as Record<string, number>)
    ).map(([name, value]) => ({ name: name.charAt(0).toUpperCase() + name.slice(1).toLowerCase(), value }));

    return { total, cerrados, efectividad, valorTotal, porEtapa, porFase, porEstado };
  }, [proyectos, etapaFilter, estadoFilter, comercialFilter, lineaFilter]);

  const comerciales = useMemo(() =>
    Array.from(new Set(proyectos.map(p => p.comercial).filter(Boolean))),
  [proyectos]);

  const lineas = useMemo(() =>
    Array.from(new Set(proyectos.map(p => p.linea).filter(Boolean))),
  [proyectos]);

  const faseLabels: Record<string, string> = {
    trazabilidad: 'Trazabilidad',
    identificacion: 'Identificación',
    alcances: 'Alcances',
    propuesta: 'Propuesta',
    cierre: 'Cierre',
    kickoff: 'Kick Off',
    factura1: 'Factura 1',
    entrega1: 'Entrega 1',
  };

  const formattedFaseData = stats.porFase.map(item => ({
    ...item,
    displayName: faseLabels[item.name] || item.name
  }));

  return (
    <div className="flex flex-col gap-3 lg:h-full lg:min-h-0">
      <MetricsHeader
        icon={<Briefcase className="h-5 w-5 text-primary" />}
        title="Métricas de Proyectos"
        description="Panel de control estratégico y estados de avance."
        filters={
          <>
            <Select value={comercialFilter} onValueChange={setComercialFilter}>
              <SelectTrigger className="w-[130px] h-8 text-xs shadow-sm border-muted-foreground/20">
                <SelectValue placeholder="Comercial" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos</SelectItem>
                {comerciales.map(c => (
                  <SelectItem key={c} value={c!}>{c}</SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={lineaFilter} onValueChange={setLineaFilter}>
              <SelectTrigger className="w-[130px] h-8 text-xs shadow-sm border-muted-foreground/20">
                <SelectValue placeholder="Línea" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas</SelectItem>
                {lineas.map(l => (
                  <SelectItem key={l} value={l!}>{l}</SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={estadoFilter} onValueChange={setEstadoFilter}>
              <SelectTrigger className="w-[130px] h-8 text-xs shadow-sm border-muted-foreground/20">
                <SelectValue placeholder="Estado" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos los Estados</SelectItem>
                {ESTADOS_PROYECTO_ORDENADOS.map((e) => (
                  <SelectItem key={e.value} value={e.value}>
                    {e.label}
                  </SelectItem>
                ))}
                <SelectItem value="archivado">Archivado</SelectItem>
              </SelectContent>
            </Select>

            <Select value={etapaFilter} onValueChange={setEtapaFilter}>
              <SelectTrigger className="w-[110px] h-8 text-xs shadow-sm border-muted-foreground/20">
                <SelectValue placeholder="Etapa" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas</SelectItem>
                <SelectItem value="START">START</SelectItem>
                <SelectItem value="DEVELOP">DEVELOP</SelectItem>
              </SelectContent>
            </Select>
          </>
        }
      />

      <div className="shrink-0 grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        <MetricCard
          title="Proyectos Totales"
          value={stats.total}
          icon={<BarChart3 />}
          description="Bajo gestión"
          trend="+2.5%"
          trendColor="text-blue-500"
          color="text-primary"
        />
        <MetricCard
          title="Proyectos Cerrados"
          value={stats.cerrados}
          icon={<Target />}
          description="Objetivos completados"
          color="text-blue-400"
        />
        <MetricCard
          title="Efectividad Comercial"
          value={`${stats.efectividad}%`}
          icon={<TrendingUp />}
          description="Ratio de cierre exitoso"
          color="text-blue-500"
        />
        <MetricCard
          title="Cartera Proyectada"
          value={new Intl.NumberFormat('es-CO', {
            style: 'currency',
            currency: 'COP',
            maximumFractionDigits: 0,
            notation: 'compact'
          }).format(stats.valorTotal)}
          icon={<BarChart3 />}
          description="Monto total en pipeline"
          color="text-foreground"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 lg:flex-1 lg:min-h-0">
        <ChartPanel
          title="Distribución por Fase"
          icon={<TrendingUp className="h-4 w-4 text-primary shrink-0" />}
          description="Cantidad de proyectos en cada etapa operativa"
          className="h-[340px] lg:h-full lg:max-h-[500px] lg:col-span-2"
          headerExtra={
            stats.porEtapa.length > 0 && (
              <div className="flex flex-wrap justify-end gap-1">
                {stats.porEtapa.map(item => (
                  <span key={item.name} className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-muted text-foreground whitespace-nowrap">
                    {item.name}: {item.value}
                  </span>
                ))}
              </div>
            )
          }
        >
          {formattedFaseData.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={formattedFaseData} margin={{ top: 8, right: 16, left: -12, bottom: 12 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                <XAxis
                  dataKey="displayName"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11, fontWeight: 600 }}
                  angle={-15}
                  textAnchor="end"
                />
                <YAxis axisLine={false} tickLine={false} tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }} width={28} />
                <RechartsTooltip
                  cursor={{ fill: 'hsl(var(--muted))' }}
                  contentStyle={{ background: 'hsl(var(--popover))', color: 'hsl(var(--popover-foreground))', borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                />
                <Bar dataKey="value" radius={[6, 6, 0, 0]} barSize={34}>
                  {formattedFaseData.map((_, index) => (
                    <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <EmptyState
              icon={<BarChart3 />}
              title="No hay datos para mostrar"
              description="Ajusta los filtros para ver la distribución de proyectos por fase."
            />
          )}
        </ChartPanel>

        <ChartPanel
          title="Estado del Portafolio"
          icon={<PieChartIcon className="h-4 w-4 text-primary shrink-0" />}
          description="Resumen porcentual de estados"
          className="h-[340px] lg:h-full lg:max-h-[500px]"
        >
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={stats.porEstado}
                cx="50%"
                cy="50%"
                innerRadius="40%"
                outerRadius="65%"
                paddingAngle={5}
                dataKey="value"
                stroke="none"
              >
                {stats.porEstado.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={getEstadoColorHex(entry.name)} />
                ))}
              </Pie>
              <RechartsTooltip
                contentStyle={{ background: 'hsl(var(--popover))', color: 'hsl(var(--popover-foreground))', borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
              />
              <Legend verticalAlign="bottom" iconType="circle" iconSize={7} wrapperStyle={{ fontSize: 11 }} />
            </PieChart>
          </ResponsiveContainer>
        </ChartPanel>
      </div>
    </div>
  );
}

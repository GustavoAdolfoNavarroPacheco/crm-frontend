import { useMemo, useState } from 'react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useData } from '@/contexts/DataContext';
import { getLocationDisplayName } from '@/data/colombiaDivipola';
import { Building2, Globe, Laptop, Landmark, PieChart as PieChartIcon, TrendingUp } from 'lucide-react';
import { MetricCard } from '@/components/shared/MetricCard';
import { ChartPanel } from '@/components/shared/ChartPanel';
import { EmptyState } from '@/components/shared/EmptyState';
import { CHART_COLORS } from '@/lib/chartColors';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
  Cell,
  PieChart,
  Pie,
  Legend
} from 'recharts';

export default function MetricasEmpresasPage() {
  const { empresas, proyectos, sectores, ciudades } = useData();
  const [sectorFilter, setSectorFilter] = useState<string>('all');
  const [ciudadFilter, setCiudadFilter] = useState<string>('all');

  const metricas = useMemo(() => {
    const filtrados = empresas.filter(e => {
        const matchSector = sectorFilter === 'all' || e.sector === sectorFilter;
        const matchCiudad = ciudadFilter === 'all' || e.ciudad === ciudadFilter;
        return matchSector && matchCiudad;
    });

    const total = filtrados.length;

    // Por sector — top 5 con más empresas
    const porSector = Object.entries(
      filtrados.reduce((acc, e) => {
        const sector = sectores.find(s => s.id === e.sector)?.nombre || 'Sin sector';
        acc[sector] = (acc[sector] || 0) + 1;
        return acc;
      }, {} as Record<string, number>)
    ).map(([name, value]) => ({ name, value }))
     .sort((a, b) => b.value - a.value)
     .slice(0, 5);

    // Por ciudad — top 5 con más empresas
    const porCiudad = Object.entries(
      filtrados.reduce((acc, e) => {
        const ciudad = getLocationDisplayName(e.ciudad, e.departamento, ciudades, e.pais);
        acc[ciudad] = (acc[ciudad] || 0) + 1;
        return acc;
      }, {} as Record<string, number>)
    ).map(([name, value]) => ({ name, value }))
     .sort((a, b) => b.value - a.value)
     .slice(0, 5);

    // Facturación promedio
    const totalFacturacion = filtrados.reduce((acc, e) => acc + (e.facturacionAnual || 0), 0);
    const promedioFacturacion = total > 0 ? totalFacturacion / total : 0;

    // Tecnología promedio
    const empresasConTec = filtrados.filter(e => e.porcentajeTecnologia !== undefined);
    const promedioTec = empresasConTec.length > 0
        ? empresasConTec.reduce((acc, e) => acc + (e.porcentajeTecnologia || 0), 0) / empresasConTec.length
        : 0;

    // Por proyectos
    const filtradosIds = new Set(filtrados.map(e => e.id));
    const empresasConProyectos = new Set(proyectos.filter(p => {
        const estado = p.estado?.toLowerCase();
        return filtradosIds.has(p.empresaId) && estado !== 'archivado' && estado !== 'perdido';
    }).map(p => p.empresaId)).size;
    const empresasActivdadPct = total > 0 ? Math.round((empresasConProyectos / total) * 100) : 0;

    return {
      total,
      porSector,
      porCiudad,
      empresasConProyectos,
      promedioFacturacion,
      promedioTec,
      empresasActivdadPct
    };
  }, [empresas, proyectos, sectores, ciudades, sectorFilter, ciudadFilter]);

  return (
    <div className="flex flex-col gap-3 lg:h-full lg:min-h-0">
      {/* Redistribución: 1) KPIs, 2) Filtros, 3) Gráficas — antes los filtros iban primero,
          agrupados con el título en MetricsHeader. El título "Análisis de Empresas" ya no se
          repite aquí: lo muestra la barra superior (TopNavbar). */}
      <div className="shrink-0 grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        <MetricCard
          size="lg"
          title="Total Empresas"
          value={metricas.total}
          icon={<Landmark />}
          description="Entidades registradas"
          color="text-primary"
        />
        <MetricCard
          size="lg"
          title="Facturación Promedio"
          value={new Intl.NumberFormat('es-CO', {
              style: 'currency',
              currency: 'COP',
              maximumFractionDigits: 0,
              notation: 'compact'
          }).format(metricas.promedioFacturacion)}
          icon={<TrendingUp />}
          description="Ingreso anual estimado"
          color="text-blue-500"
        />
        <MetricCard
          size="lg"
          title="Nivel Tecnología"
          value={`${metricas.promedioTec.toFixed(1)}%`}
          icon={<Laptop />}
          description="Adopción digital promedio"
          color="text-blue-400"
        />
        <MetricCard
          size="lg"
          title="Con Proyectos"
          value={metricas.empresasConProyectos}
          icon={<Building2 />}
          description={`${metricas.empresasActivdadPct}% del total`}
          trend="Activas"
          color="text-blue-500"
        />
      </div>

      <div className="flex flex-wrap items-center gap-2 shrink-0">
        <Select value={sectorFilter} onValueChange={setSectorFilter}>
          <SelectTrigger className="w-[220px] bg-card shadow-sm">
            <SelectValue placeholder="Sector" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos los Sectores</SelectItem>
            {sectores.map(s => (
              <SelectItem key={s.id} value={s.id}>{s.nombre}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={ciudadFilter} onValueChange={setCiudadFilter}>
          <SelectTrigger className="w-[240px] bg-card shadow-sm">
            <SelectValue placeholder="Ciudad" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas las Ciudades</SelectItem>
            {ciudades.map(c => (
              <SelectItem key={c.id} value={c.id}>{c.nombre}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 lg:min-h-0 lg:max-h-[420px]">
        <ChartPanel
          title="Distribución por Ciudad"
          icon={<Globe className="h-4 w-4 text-primary shrink-0" />}
          description="Presencia geográfica de las empresas"
          className="h-[340px] lg:h-[420px] lg:col-span-2 bg-white dark:bg-card/50"
        >
          {metricas.porCiudad.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart layout="vertical" data={metricas.porCiudad} margin={{ top: 4, left: 8, right: 20, bottom: 4 }}>
                <XAxis type="number" hide />
                <YAxis
                  dataKey="name"
                  type="category"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11, fontWeight: 600 }}
                  width={90}
                />
                <RechartsTooltip
                  cursor={{ fill: 'transparent' }}
                  contentStyle={{ background: 'hsl(var(--popover))', color: 'hsl(var(--popover-foreground))', borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                />
                <Bar dataKey="value" radius={[0, 4, 4, 0]} barSize={18}>
                  {metricas.porCiudad.map((_, index) => (
                    <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <EmptyState
              icon={<Globe />}
              title="No hay datos para mostrar"
              description="Ajusta los filtros para ver la distribución de empresas por ciudad."
            />
          )}
        </ChartPanel>

        <ChartPanel
          title="Sectores Económicos"
          icon={<PieChartIcon className="h-4 w-4 text-primary shrink-0" />}
          description="Segmentación por tipo de industria"
          className="h-[340px] lg:h-[420px] bg-white dark:bg-card/50"
        >
          {metricas.porSector.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={metricas.porSector}
                  innerRadius="40%"
                  outerRadius="65%"
                  paddingAngle={5}
                  dataKey="value"
                  stroke="none"
                >
                  {metricas.porSector.map((_, index) => (
                    <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <RechartsTooltip
                  contentStyle={{ background: 'hsl(var(--popover))', color: 'hsl(var(--popover-foreground))', borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                />
                <Legend verticalAlign="bottom" iconType="circle" iconSize={7} wrapperStyle={{ fontSize: 11 }} />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <EmptyState
              icon={<PieChartIcon />}
              title="No hay datos para mostrar"
              description="Ajusta los filtros para ver la segmentación por sector económico."
            />
          )}
        </ChartPanel>
      </div>
    </div>
  );
}

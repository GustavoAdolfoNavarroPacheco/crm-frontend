import { useMemo, useState } from 'react';
import { Card } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { MetricCard } from '@/components/shared/MetricCard';
import { ChartPanel } from '@/components/shared/ChartPanel';
import { useData } from '@/contexts/DataContext';
import { SEGUIMIENTO_ETAPAS_ORDER, EtapaSeguimiento, getEtapaSeguimiento, ETAPA_COLORS } from '@/types/etapa';
import { CHART_COLORS } from '@/lib/chartColors';
import * as XLSX from 'xlsx';
import {
  Building2,
  CalendarCheck,
  CalendarDays,
  ChevronDown,
  Target,
  DollarSign,
  CheckCircle2,
  TrendingUp,
  Download,
  Activity,
  ClipboardList,
  SlidersHorizontal,
} from 'lucide-react';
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

const WEEKDAY_LABELS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

export default function MetricasComercialPage() {
  const { empresas, sectores } = useData();

  // Filters
  const [empresaFilter, setEmpresaFilter] = useState<string>('all');
  const [sectorFilter, setSectorFilter] = useState<string>('all');
  const [etapaFilter, setEtapaFilter] = useState<string>('all');
  const [fechaDesde, setFechaDesde] = useState<string>('');
  const [fechaHasta, setFechaHasta] = useState<string>('');

  const getSectorNombre = (sectorId: string) => sectores.find(s => s.id === sectorId)?.nombre || 'Sin Sector';

  // Datos enriquecidos con la etapa calculada
  const datos = useMemo(() => empresas.map(e => ({
    ...e,
    etapa: getEtapaSeguimiento(e) as EtapaSeguimiento,
    sectorNombre: getSectorNombre(e.sector),
  })), [empresas, sectores]);

  // Unique values for filter dropdowns
  const empresasUnicas = useMemo(() => [...new Set(datos.map(d => d.nombre))].sort(), [datos]);
  const sectoresUnicos = useMemo(() => [...new Set(datos.map(d => d.sectorNombre).filter(Boolean))].sort(), [datos]);

  // Filtered data
  const filteredData = useMemo(() => {
    return datos.filter(d => {
      if (empresaFilter !== 'all' && d.nombre !== empresaFilter) return false;
      if (sectorFilter !== 'all' && d.sectorNombre !== sectorFilter) return false;
      if (etapaFilter !== 'all' && d.etapa !== etapaFilter) return false;

      if (fechaDesde) {
        const desde = new Date(fechaDesde);
        const fecha = d.fecha instanceof Date ? d.fecha : d.fecha ? new Date(d.fecha) : undefined;
        if (!fecha || fecha < desde) return false;
      }
      if (fechaHasta) {
        const hasta = new Date(fechaHasta);
        hasta.setHours(23, 59, 59, 999);
        const fecha = d.fecha instanceof Date ? d.fecha : d.fecha ? new Date(d.fecha) : undefined;
        if (!fecha || fecha > hasta) return false;
      }

      return true;
    });
  }, [datos, empresaFilter, sectorFilter, etapaFilter, fechaDesde, fechaHasta]);

  // KPI calculations
  const kpis = useMemo(() => {
    const total = filteredData.length;

    const conContacto = filteredData.filter(d => d.etapa !== 'Sin Contacto').length;

    const reunionesAgendadas = filteredData.filter(d => d.reunion).length;

    const cotizados = filteredData.filter(d => d.cotizado);
    const cotizadosCount = cotizados.length;
    const valorCotizadoTotal = cotizados.reduce((sum, d) => sum + (d.montoCotizado || 0), 0);

    const tasaConversion = total > 0 ? (cotizadosCount / total) * 100 : 0;

    return {
      total,
      conContacto,
      reunionesAgendadas,
      cotizadosCount,
      valorCotizadoTotal,
      tasaConversion,
    };
  }, [filteredData]);

  // Weekly activity chart data (basado en la fecha de contacto)
  const weeklyActivity = useMemo(() => {
    const counts = [0, 0, 0, 0, 0, 0, 0]; // Mon-Sun

    filteredData.forEach(d => {
      if (!d.fecha) return;
      const fecha = d.fecha instanceof Date ? d.fecha : new Date(d.fecha);
      if (!isNaN(fecha.getTime())) {
        const dayIndex = (fecha.getDay() + 6) % 7; // Mon=0
        counts[dayIndex]++;
      }
    });

    return WEEKDAY_LABELS.map((label, i) => ({
      name: label,
      actividades: counts[i],
    }));
  }, [filteredData]);

  // Pipeline / funnel data
  const pipelineData = useMemo(() => {
    const countByEtapa: Record<string, number> = {};
    filteredData.forEach(d => {
      countByEtapa[d.etapa] = (countByEtapa[d.etapa] || 0) + 1;
    });

    return SEGUIMIENTO_ETAPAS_ORDER.map(etapa => ({
      name: etapa,
      value: countByEtapa[etapa] || 0,
      fill: ETAPA_COLORS[etapa] || '#94a3b8',
    }));
  }, [filteredData]);

  // Sector distribution for pie chart
  // Top 5 sectores con más empresas (mismo límite que "Sectores Económicos" en Métricas ·
  // Empresas) — mostrar los ~25 sectores posibles sin recortar volvía el anillo y su leyenda
  // ilegibles.
  const sectorDistribution = useMemo(() => {
    const countBySector: Record<string, number> = {};
    filteredData.forEach(d => {
      countBySector[d.sectorNombre] = (countBySector[d.sectorNombre] || 0) + 1;
    });

    return Object.entries(countBySector)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 5)
      .map((entry, i) => ({
        ...entry,
        fill: CHART_COLORS[i % CHART_COLORS.length],
      }));
  }, [filteredData]);

  const formatCurrency = (value: number) =>
    new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(value);

  const handleExportExcel = () => {
    const exportData = filteredData.map(d => ({
      'Empresa': d.nombre,
      'Sector': d.sectorNombre,
      'Fecha': d.fecha ? new Date(d.fecha).toLocaleDateString('es-CO') : '',
      'Etapa': d.etapa,
      'Contacto': d.contactos?.[0]?.nombre || d.contacto || '',
      'Cargo': d.cargo || '',
      'Reunión': d.reunion ? 'Sí' : 'No',
      'Cotizado': d.cotizado ? 'Sí' : 'No',
      'Monto Cotizado': d.montoCotizado || 0,
      'Observaciones': d.observaciones || '',
    }));

    const ws = XLSX.utils.json_to_sheet(exportData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Comercial');
    XLSX.writeFile(wb, `Dashboard_Comercial_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const filtersActive = empresaFilter !== 'all' || sectorFilter !== 'all' || etapaFilter !== 'all' || fechaDesde || fechaHasta;

  return (
    <div className="flex flex-col gap-3 lg:h-full lg:min-h-0">
      {/* ──────────────────── TOOLBAR ──────────────────── */}
      {/* El título "Dashboard Comercial" ya no se repite aquí: lo muestra la barra superior
          (TopNavbar). Antes había 7 controles sueltos (3 selects + 2 fechas + Limpiar +
          Exportar) en una sola fila — se agrupan en dos botones "Fecha" y "Filtros" (cada uno
          un Popover con su contenido), mismo patrón ya validado en Reportes de Tech Leap para
          el mismo problema ("muy alto" con demasiados controles sueltos). Un punto en el botón
          indica cuándo ese grupo tiene un filtro activo, ya que su contenido queda oculto por
          defecto. Filtros a la izquierda, Exportar a la derecha, mismo patrón que Empresas. */}
      <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex flex-wrap items-center gap-2">
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" className="bg-card gap-2">
                <CalendarDays className="h-4 w-4" />
                Fecha
                {(fechaDesde || fechaHasta) && <span className="h-1.5 w-1.5 rounded-full bg-primary" />}
                <ChevronDown className="h-3.5 w-3.5 opacity-60" />
              </Button>
            </PopoverTrigger>
            <PopoverContent align="start" className="w-auto p-3">
              {/* El ícono nativo del navegador (::-webkit-calendar-picker-indicator) no siempre
                  queda pegado al borde derecho — depende del render del navegador/SO. Se hace
                  invisible y del tamaño completo del input (sigue abriendo el selector al hacer
                  click en cualquier parte) y se dibuja un ícono propio, con position:absolute,
                  que sí queda esquinado a la derecha siempre (ver .date-input-icon-right en
                  index.css). */}
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <div className="relative shrink-0">
                  <Input
                    type="date"
                    value={fechaDesde}
                    onChange={e => setFechaDesde(e.target.value)}
                    max={fechaHasta || undefined}
                    className="date-input-icon-right w-[190px] px-2.5 pr-8 text-xs md:text-xs bg-card"
                  />
                  <CalendarDays className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                </div>
                <span className="shrink-0">—</span>
                <div className="relative shrink-0">
                  <Input
                    type="date"
                    value={fechaHasta}
                    onChange={e => setFechaHasta(e.target.value)}
                    min={fechaDesde || undefined}
                    className="date-input-icon-right w-[190px] px-2.5 pr-8 text-xs md:text-xs bg-card"
                  />
                  <CalendarDays className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                </div>
              </div>
            </PopoverContent>
          </Popover>

          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" className="bg-card gap-2">
                <SlidersHorizontal className="h-4 w-4" />
                Filtros
                {(empresaFilter !== 'all' || sectorFilter !== 'all' || etapaFilter !== 'all') && (
                  <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                )}
                <ChevronDown className="h-3.5 w-3.5 opacity-60" />
              </Button>
            </PopoverTrigger>
            <PopoverContent align="start" className="w-[220px] p-3 flex flex-col gap-2">
              <Select value={empresaFilter} onValueChange={setEmpresaFilter}>
                <SelectTrigger className="w-full shrink-0 text-xs bg-card">
                  <SelectValue placeholder="Empresa" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todas las Empresas</SelectItem>
                  {empresasUnicas.map(e => (
                    <SelectItem key={e} value={e}>{e}</SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={sectorFilter} onValueChange={setSectorFilter}>
                <SelectTrigger className="w-full shrink-0 text-xs bg-card">
                  <SelectValue placeholder="Sector" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos los Sectores</SelectItem>
                  {sectoresUnicos.map(s => (
                    <SelectItem key={s} value={s}>{s}</SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={etapaFilter} onValueChange={setEtapaFilter}>
                <SelectTrigger className="w-full shrink-0 text-xs bg-card">
                  <SelectValue placeholder="Etapa" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todas las Etapas</SelectItem>
                  {SEGUIMIENTO_ETAPAS_ORDER.map(e => (
                    <SelectItem key={e} value={e}>{e}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </PopoverContent>
          </Popover>

          {filtersActive && (
            <Button
              variant="ghost"
              onClick={() => {
                setEmpresaFilter('all');
                setSectorFilter('all');
                setEtapaFilter('all');
                setFechaDesde('');
                setFechaHasta('');
              }}
            >
              Limpiar
            </Button>
          )}
        </div>

        <Button
          variant="outline"
          onClick={handleExportExcel}
          disabled={filteredData.length === 0}
          className="bg-card gap-1.5"
        >
          <Download className="h-4 w-4" />
          Exportar
        </Button>
      </div>

      {datos.length === 0 ? (
        <Card className="min-h-[320px] lg:flex-1 lg:min-h-0 border-dashed flex flex-col items-center justify-center bg-muted/5">
          <ClipboardList className="h-12 w-12 text-muted-foreground/40 mb-4" />
          <p className="text-lg font-semibold text-muted-foreground mb-1">Sin empresas en seguimiento</p>
          <p className="text-sm text-muted-foreground/70 mb-4">
            Registra empresas en el módulo de Empresas para generar el dashboard automáticamente.
          </p>
          <Button variant="outline" asChild className="gap-2">
            <a href="/empresas">
              <ClipboardList className="h-4 w-4" />
              Ir a Empresas
            </a>
          </Button>
        </Card>
      ) : (
        <>
          {/* ──────────────────── KPI CARDS ──────────────────── */}
          <div className="shrink-0 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
            <MetricCard
              title="En Seguimiento"
              value={kpis.total}
              icon={<Building2 />}
              color="text-primary"
              description="Total filtrado"
            />
            <MetricCard
              title="Con Contacto"
              value={kpis.conContacto}
              icon={<Activity />}
              color="text-blue-600"
              description="Conexión o mensaje"
            />
            <MetricCard
              title="Reuniones"
              value={kpis.reunionesAgendadas}
              icon={<CalendarCheck />}
              color="text-blue-400"
              description="Agendadas"
            />
            <MetricCard
              title="Valor Cotizado"
              value={formatCurrency(kpis.valorCotizadoTotal)}
              icon={<DollarSign />}
              color="text-primary"
              description="Suma cotizada"
            />
            <MetricCard
              title="Cotizadas"
              value={kpis.cotizadosCount}
              icon={<CheckCircle2 />}
              color="text-blue-500"
              description="Con cotización"
            />
            <MetricCard
              title="Conversión"
              value={`${kpis.tasaConversion.toFixed(1)}%`}
              icon={<TrendingUp />}
              color="text-blue-300"
              description="Cotizado / Total"
            />
          </div>

          {/* ──────────────────── CHARTS ──────────────────── */}
          <div className="flex flex-col gap-3 lg:flex-1 lg:min-h-0">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 lg:flex-1 lg:min-h-0">
              {/* Weekly Activity */}
              <ChartPanel
                title="Actividad Semanal"
                icon={<Activity className="h-4 w-4 text-cyan-500 shrink-0" />}
                description="Contactos registrados por día de la semana"
                className="h-[340px] bg-white dark:bg-card/50"
              >
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={weeklyActivity} margin={{ top: 6, right: 8, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                    <XAxis
                      dataKey="name"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11, fontWeight: 600 }}
                    />
                    <YAxis
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }}
                      allowDecimals={false}
                      width={28}
                    />
                    <RechartsTooltip
                      cursor={{ fill: 'hsl(var(--muted))' }}
                      contentStyle={{ background: 'hsl(var(--popover))', color: 'hsl(var(--popover-foreground))', borderRadius: '12px', border: 'none', boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1)' }}
                      formatter={(value: number) => [`${value} contactos`, '']}
                    />
                    <Bar dataKey="actividades" radius={[6, 6, 0, 0]} barSize={30}>
                      {weeklyActivity.map((entry, index) => (
                        <Cell
                          key={`cell-${index}`}
                          fill={entry.actividades > 0 ? '#2ca1ff' : 'hsl(var(--muted))'}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </ChartPanel>

              {/* Pipeline / Funnel */}
              <ChartPanel
                title="Embudo de Seguimiento"
                icon={<Target className="h-4 w-4 text-cyan-500 shrink-0" />}
                description="Distribución de empresas por etapa"
                className="h-[340px] bg-white dark:bg-card/50"
              >
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={pipelineData} layout="vertical" margin={{ top: 0, right: 20, left: 8, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="hsl(var(--border))" />
                    <XAxis
                      type="number"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }}
                      allowDecimals={false}
                    />
                    <YAxis
                      dataKey="name"
                      type="category"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11, fontWeight: 500 }}
                      width={110}
                    />
                    <RechartsTooltip
                      cursor={{ fill: 'hsl(var(--muted))' }}
                      contentStyle={{ background: 'hsl(var(--popover))', color: 'hsl(var(--popover-foreground))', borderRadius: '12px', border: 'none', boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1)' }}
                      formatter={(value: number) => [`${value} empresas`, '']}
                    />
                    <Bar dataKey="value" radius={[0, 6, 6, 0]} barSize={20}>
                      {pipelineData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.fill} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </ChartPanel>
            </div>

            {/* ──────────────────── SECTOR DISTRIBUTION + SUMMARY ──────────────────── */}
            {/* Siempre se renderiza (aunque sectorDistribution esté vacío) para que el
                mensaje de "sin resultados" del Resumen de Empresas pueda mostrarse. */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 lg:flex-1 lg:min-h-0">
                <ChartPanel
                  title="Distribución por Sector"
                  description="Top 5 sectores con más empresas"
                  className="h-[340px] bg-white dark:bg-card/50"
                >
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={sectorDistribution}
                        cx="50%"
                        cy="50%"
                        innerRadius="40%"
                        outerRadius="65%"
                        dataKey="value"
                        paddingAngle={3}
                        stroke="none"
                      >
                        {sectorDistribution.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.fill} />
                        ))}
                      </Pie>
                      <RechartsTooltip
                        contentStyle={{ background: 'hsl(var(--popover))', color: 'hsl(var(--popover-foreground))', borderRadius: '12px', border: 'none', boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1)' }}
                        formatter={(value: number, name: string) => [`${value} empresas`, name]}
                      />
                      <Legend
                        verticalAlign="bottom"
                        iconType="circle"
                        iconSize={7}
                        wrapperStyle={{ fontSize: 11 }}
                        formatter={(value: string) => <span className="text-[11px] text-muted-foreground">{value}</span>}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </ChartPanel>

                {/* Summary Table */}
                <ChartPanel
                  title="Resumen de Empresas"
                  description={`${filteredData.length} empresas ${filteredData.length !== datos.length ? `(filtradas de ${datos.length})` : 'en total'}`}
                  className="h-[340px] md:col-span-2 bg-white dark:bg-card/50"
                  contentClassName="p-0"
                >
                  <div className="h-full overflow-y-auto custom-scrollbar">
                    <table className="w-full text-xs">
                      <thead className="sticky top-0 bg-card z-10">
                        <tr className="border-b border-border">
                          <th className="text-left px-3 py-1.5 font-bold text-foreground">Empresa</th>
                          <th className="text-left px-3 py-1.5 font-bold text-foreground">Sector</th>
                          <th className="text-left px-3 py-1.5 font-bold text-foreground">Etapa</th>
                          <th className="text-right px-3 py-1.5 font-bold text-foreground">Monto</th>
                          <th className="text-left px-3 py-1.5 font-bold text-foreground">Contacto</th>
                          <th className="text-left px-3 py-1.5 font-bold text-foreground">Fecha</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredData.slice(0, 50).map(d => {
                          const fecha = d.fecha ? (d.fecha instanceof Date ? d.fecha : new Date(d.fecha)) : undefined;
                          return (
                            <tr key={d.id} className="border-b border-border/50 hover:bg-muted/30 transition-colors">
                              <td className="px-3 py-1.5 font-medium truncate max-w-[140px]">{d.nombre}</td>
                              <td className="px-3 py-1.5 text-muted-foreground">{d.sectorNombre || '—'}</td>
                              <td className="px-3 py-1.5">
                                <Badge
                                  variant="outline"
                                  className="text-[10px] font-bold px-1.5 py-0"
                                  style={{ borderColor: ETAPA_COLORS[d.etapa] || '#94a3b8', color: ETAPA_COLORS[d.etapa] || '#94a3b8' }}
                                >
                                  {d.etapa}
                                </Badge>
                              </td>
                              <td className="px-3 py-1.5 text-right font-medium tabular-nums">
                                {d.cotizado ? formatCurrency(d.montoCotizado || 0) : '—'}
                              </td>
                              <td className="px-3 py-1.5 text-muted-foreground">{d.contactos?.[0]?.nombre || d.contacto || '—'}</td>
                              <td className="px-3 py-1.5 text-muted-foreground tabular-nums">
                                {fecha && !isNaN(fecha.getTime()) ? fecha.toLocaleDateString('es-CO') : '—'}
                              </td>
                            </tr>
                          );
                        })}
                        {filteredData.length > 50 && (
                          <tr>
                            <td colSpan={6} className="px-3 py-2 text-center text-[10px] text-muted-foreground">
                              Mostrando 50 de {filteredData.length}. Exporta el Excel para ver todas.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                    {filteredData.length === 0 && (
                      <div className="py-8 text-center text-sm text-muted-foreground">
                        No se encontraron empresas con los filtros actuales.
                      </div>
                    )}
                  </div>
                </ChartPanel>
              </div>
          </div>
        </>
      )}
    </div>
  );
}

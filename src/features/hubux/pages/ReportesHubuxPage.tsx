import { useMemo, useState } from 'react';
import { BarChart3, Download, Search, CalendarDays, ChevronDown } from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer, Cell,
} from 'recharts';
import * as XLSX from 'xlsx';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { ChartPanel } from '@/components/shared/ChartPanel';
import { EmptyState } from '@/components/shared/EmptyState';
import { CHART_COLORS } from '@/lib/chartColors';
import {
  ETAPAS_OPORTUNIDAD_HUBUX,
  calcularMetricasHubux,
  formatMonedaCop,
} from '../data/oportunidadesHubuxData';
import { useOportunidadesHubux } from '../data/oportunidadesHubuxStore';
import { useEspaciosHubux } from '../data/espaciosHubuxStore';
import { useAgendamientosHubux } from '../data/agendamientosHubuxStore';
import { calcularOcupacionEspacio } from '../data/agendamientosHubuxData';

const DIAS_OCUPACION = 7;

function fechaISO(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function dentroDeRango(fechaIso: string, desde: string, hasta: string): boolean {
  const fecha = new Date(fechaIso);
  if (desde && fecha < new Date(desde)) return false;
  if (hasta) {
    const hastaFin = new Date(hasta);
    hastaFin.setHours(23, 59, 59, 999);
    if (fecha > hastaFin) return false;
  }
  return true;
}

/**
 * Reportes de Hubux (§08 del plan) — a propósito, solo los 3 filtros que Paola pidió (fecha,
 * estado, cliente) y un único formato de exportación: "no hay valor en construir filtros por
 * responsable o por área cuando el área tiene una sola persona" (plan, §08). Sin KPIs propios:
 * ese "de un vistazo" ya lo cubre el Dashboard — esta pantalla es para el detalle y exportar.
 */
export default function ReportesHubuxPage() {
  const oportunidades = useOportunidadesHubux();
  const espacios = useEspaciosHubux();
  const agendamientos = useAgendamientosHubux();

  const [fechaDesde, setFechaDesde] = useState('');
  const [fechaHasta, setFechaHasta] = useState('');
  const [etapaFiltro, setEtapaFiltro] = useState('all');
  const [clienteFiltro, setClienteFiltro] = useState('');

  const oportunidadesFiltradas = useMemo(
    () =>
      oportunidades.filter(
        (op) =>
          (etapaFiltro === 'all' || op.etapa === etapaFiltro) &&
          (clienteFiltro.trim() === '' || op.cliente.toLowerCase().includes(clienteFiltro.trim().toLowerCase())) &&
          dentroDeRango(op.createdAt, fechaDesde, fechaHasta),
      ),
    [oportunidades, etapaFiltro, clienteFiltro, fechaDesde, fechaHasta],
  );

  const metricas = useMemo(() => calcularMetricasHubux(oportunidadesFiltradas), [oportunidadesFiltradas]);

  const pipelineChartData = useMemo(
    () =>
      ETAPAS_OPORTUNIDAD_HUBUX.map((etapa, i) => ({
        name: etapa,
        value: metricas.porEtapa[etapa]?.cantidad || 0,
        fill: CHART_COLORS[i % CHART_COLORS.length],
      })),
    [metricas],
  );

  const espaciosActivos = useMemo(() => espacios.filter((e) => e.activo), [espacios]);

  const ocupacionChartData = useMemo(() => {
    const hoy = new Date();
    return Array.from({ length: DIAS_OCUPACION }, (_, i) => {
      const dia = new Date(hoy);
      dia.setDate(dia.getDate() - (DIAS_OCUPACION - 1 - i));
      const iso = fechaISO(dia);
      const promedio =
        espaciosActivos.length === 0
          ? 0
          : Math.round(espaciosActivos.reduce((acc, e) => acc + calcularOcupacionEspacio(agendamientos, e.id, iso), 0) / espaciosActivos.length);
      return { name: dia.toLocaleDateString('es-CO', { weekday: 'short', day: 'numeric' }), value: promedio };
    });
  }, [espaciosActivos, agendamientos]);

  const filtrosActivos = fechaDesde || fechaHasta || etapaFiltro !== 'all' || clienteFiltro.trim() !== '';
  const sinDatos = oportunidades.length === 0;

  const handleExportExcel = () => {
    const dataToExport = oportunidadesFiltradas.map((op) => ({
      Cliente: op.cliente,
      Espacio: op.tipoEspacio,
      Etapa: op.etapa,
      Valor: op.valor,
      'Fecha Evento': op.fechaEvento || '',
      'Fecha Creación': new Date(op.createdAt).toLocaleDateString('es-CO'),
    }));
    const ws = XLSX.utils.json_to_sheet(dataToExport);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Reportes Hubux');
    XLSX.writeFile(wb, `Hubux_Reportes_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  return (
    <div className="flex flex-col gap-3">
      {/* El título "Reportes" ya no se repite aquí: lo muestra la barra superior (TopNavbar). */}
      <div className="flex flex-wrap items-center gap-2">
        {/* Mismo botón "Fecha" (Popover) que /tech-leap/reportes — un solo control en vez de dos
            inputs sueltos en la barra, con el punto azul de "filtro activo" y el mismo arreglo de
            ícono (::-webkit-calendar-picker-indicator no siempre queda pegado al borde derecho:
            se hace invisible y del tamaño completo del input, y se dibuja un ícono propio con
            position:absolute — ver .date-input-icon-right en index.css). */}
        <Popover>
          <PopoverTrigger asChild>
            <Button type="button" variant="outline" className="h-9 gap-2 text-xs bg-card">
              <CalendarDays className="h-3.5 w-3.5" />
              Fecha
              {(fechaDesde || fechaHasta) && <span className="h-1.5 w-1.5 rounded-full bg-primary" />}
              <ChevronDown className="h-3.5 w-3.5 opacity-60" />
            </Button>
          </PopoverTrigger>
          <PopoverContent align="start" className="w-auto p-3">
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <div className="relative shrink-0">
                <Input
                  type="date"
                  value={fechaDesde}
                  onChange={(e) => setFechaDesde(e.target.value)}
                  max={fechaHasta || undefined}
                  className="date-input-icon-right w-[150px] px-2.5 pr-7 text-xs md:text-xs bg-card"
                />
                <CalendarDays className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              </div>
              <span className="shrink-0">—</span>
              <div className="relative shrink-0">
                <Input
                  type="date"
                  value={fechaHasta}
                  onChange={(e) => setFechaHasta(e.target.value)}
                  min={fechaDesde || undefined}
                  className="date-input-icon-right w-[150px] px-2.5 pr-7 text-xs md:text-xs bg-card"
                />
                <CalendarDays className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              </div>
            </div>
          </PopoverContent>
        </Popover>

        <Select value={etapaFiltro} onValueChange={setEtapaFiltro}>
          <SelectTrigger className="h-9 w-[170px] text-xs bg-card border-border shadow-sm">
            <SelectValue placeholder="Etapa" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas las etapas</SelectItem>
            {ETAPAS_OPORTUNIDAD_HUBUX.map((et) => <SelectItem key={et} value={et}>{et}</SelectItem>)}
          </SelectContent>
        </Select>

        <div className="relative w-full sm:w-[220px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={clienteFiltro}
            onChange={(e) => setClienteFiltro(e.target.value)}
            placeholder="Buscar cliente..."
            className="h-9 pl-9 text-xs md:text-xs bg-card"
          />
        </div>

        {filtrosActivos && (
          <Button variant="ghost" size="sm" className="text-xs" onClick={() => { setFechaDesde(''); setFechaHasta(''); setEtapaFiltro('all'); setClienteFiltro(''); }}>
            Limpiar filtros
          </Button>
        )}

        <Button type="button" variant="outline" size="sm" className="ml-auto h-9 gap-1.5 text-xs bg-card" onClick={handleExportExcel} disabled={oportunidadesFiltradas.length === 0}>
          <Download className="h-3.5 w-3.5" />
          Exportar Excel
        </Button>
      </div>

      {sinDatos ? (
        <EmptyState icon={<BarChart3 />} title="Todavía no hay datos de Hubux" description="Los reportes se generan a medida que registres oportunidades." />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          <ChartPanel
            title="Oportunidades por etapa"
            icon={<BarChart3 className="h-4 w-4 text-primary shrink-0" />}
            description={`${oportunidadesFiltradas.length} oportunidad(es) en el periodo · ${formatMonedaCop(metricas.totalPipelineActivo)} en pipeline activo`}
            className="h-[380px] bg-white dark:bg-card/50"
          >
            {oportunidadesFiltradas.length === 0 ? (
              <EmptyState icon={<BarChart3 />} title="Sin oportunidades" description="No hay oportunidades con los filtros actuales." />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={pipelineChartData} margin={{ top: 16, right: 16, left: -8, bottom: 40 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border) / 0.5)" />
                  <XAxis
                    dataKey="name"
                    axisLine={{ stroke: 'hsl(var(--border))' }}
                    tickLine={false}
                    tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11, fontWeight: 500 }}
                    interval={0}
                    angle={-25}
                    textAnchor="end"
                    height={40}
                  />
                  <YAxis axisLine={false} tickLine={false} tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }} allowDecimals={false} width={28} />
                  <RechartsTooltip
                    cursor={{ fill: 'hsl(var(--muted) / 0.2)' }}
                    contentStyle={{ background: 'hsl(var(--popover))', color: 'hsl(var(--popover-foreground))', borderRadius: '12px', border: 'none', boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1)' }}
                    itemStyle={{ color: 'hsl(var(--popover-foreground))' }}
                    formatter={(value: number) => [`${value} oportunidad(es)`, 'Total']}
                    labelStyle={{ fontWeight: 600, color: 'hsl(var(--foreground))' }}
                  />
                  <Bar dataKey="value" radius={[6, 6, 0, 0]} maxBarSize={48}>
                    {pipelineChartData.map((entry, index) => <Cell key={`cell-${index}`} fill={entry.fill} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </ChartPanel>

          <ChartPanel
            title="Ocupación promedio"
            icon={<CalendarDays className="h-4 w-4 text-primary shrink-0" />}
            description={`Últimos ${DIAS_OCUPACION} días · promedio de ${espaciosActivos.length} espacio(s) activo(s)`}
            className="h-[380px] bg-white dark:bg-card/50"
          >
            {espaciosActivos.length === 0 ? (
              <EmptyState icon={<CalendarDays />} title="Sin espacios activos" description="Activa espacios en Agendamiento para ver su ocupación." />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={ocupacionChartData} margin={{ top: 16, right: 16, left: 0, bottom: 40 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border) / 0.5)" />
                  <XAxis
                    dataKey="name"
                    axisLine={{ stroke: 'hsl(var(--border))' }}
                    tickLine={false}
                    tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11, fontWeight: 500 }}
                    interval={0}
                    angle={-25}
                    textAnchor="end"
                    height={40}
                  />
                  <YAxis axisLine={false} tickLine={false} tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }} unit="%" width={44} domain={[0, 100]} />
                  <RechartsTooltip
                    cursor={{ fill: 'hsl(var(--muted) / 0.2)' }}
                    contentStyle={{ background: 'hsl(var(--popover))', color: 'hsl(var(--popover-foreground))', borderRadius: '12px', border: 'none', boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1)' }}
                    itemStyle={{ color: 'hsl(var(--popover-foreground))' }}
                    formatter={(value: number) => [`${value}%`, 'Ocupación']}
                    labelStyle={{ fontWeight: 600, color: 'hsl(var(--foreground))' }}
                  />
                  <Bar dataKey="value" radius={[6, 6, 0, 0]} maxBarSize={48} fill={CHART_COLORS[0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </ChartPanel>
        </div>
      )}
    </div>
  );
}

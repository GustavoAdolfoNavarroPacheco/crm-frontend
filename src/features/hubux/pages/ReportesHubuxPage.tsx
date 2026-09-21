import { useMemo, useState } from 'react';
import {
  BarChart3, Download, Search, CalendarDays, ChevronDown, Wallet, Receipt, FileCheck2, TrendingUp,
  DollarSign, Users, DoorOpen, type LucideIcon,
} from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer, Cell,
} from 'recharts';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { ChartPanel } from '@/components/shared/ChartPanel';
import { EmptyState } from '@/components/shared/EmptyState';
import { CHART_COLORS } from '@/lib/chartColors';
import { construirHojaEstilizada, descargarLibroEstilizado } from '@/lib/excelExport';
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
 * responsable o por área cuando el área tiene una sola persona" (plan, §08, sigue vigente: no
 * hay filtro ni agrupación por responsable).
 *
 * Los KPIs y las dos secciones nuevas (Top Clientes, Espacios más solicitados) SÍ se agregaron
 * después: el Dashboard cubre "qué necesita mi atención HOY" (snapshot fijo, sin filtros — ver
 * DashboardHubuxPage), mientras que esto cubre el análisis histórico/comparativo del periodo que
 * la propia usuaria elija con los filtros de arriba — no son redundantes entre sí.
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

  const ocupacionPromedio = useMemo(() => {
    if (ocupacionChartData.length === 0) return 0;
    return Math.round(ocupacionChartData.reduce((acc, d) => acc + d.value, 0) / ocupacionChartData.length);
  }, [ocupacionChartData]);

  // Tasa de cierre y ticket promedio (KPIs, respetan los 3 filtros de arriba): a diferencia de
  // "Ocupación promedio" (siempre últimos DIAS_OCUPACION días, operativo/rodante), estos dos SÍ
  // varían con el periodo elegido — son el "análisis histórico" que distingue esta pantalla del
  // Dashboard (ver comentario de la función).
  const cerradasOFacturadas = useMemo(
    () => oportunidadesFiltradas.filter((op) => op.etapa === 'Cerrado' || op.etapa === 'Facturado'),
    [oportunidadesFiltradas],
  );
  const tasaCierre = oportunidadesFiltradas.length > 0
    ? Math.round((cerradasOFacturadas.length / oportunidadesFiltradas.length) * 100)
    : 0;
  const ticketPromedio = cerradasOFacturadas.length > 0
    ? Math.round(cerradasOFacturadas.reduce((acc, op) => acc + (op.valor || 0), 0) / cerradasOFacturadas.length)
    : 0;

  // "Top Clientes" (nuevo): a quién le vale la pena prestarle más atención — ranking por valor
  // total en el periodo filtrado, no por cantidad de oportunidades (un solo cliente grande pesa
  // más que varios pequeños). Top 8: suficiente para ver patrones sin que la tabla compita en
  // alto con las gráficas de al lado.
  const topClientes = useMemo(() => {
    const mapa = new Map<string, { cliente: string; cantidad: number; valorTotal: number }>();
    oportunidadesFiltradas.forEach((op) => {
      if (!mapa.has(op.cliente)) mapa.set(op.cliente, { cliente: op.cliente, cantidad: 0, valorTotal: 0 });
      const entry = mapa.get(op.cliente)!;
      entry.cantidad += 1;
      entry.valorTotal += op.valor || 0;
    });
    return Array.from(mapa.values()).sort((a, b) => b.valorTotal - a.valorTotal).slice(0, 8);
  }, [oportunidadesFiltradas]);

  // "Espacios más solicitados" (nuevo): a diferencia de "Ocupación promedio" (últimos 7 días
  // fijos, sobre espacios activos), esto cuenta AGENDAMIENTOS reales dentro del rango de fecha
  // elegido arriba — le da uso real al filtro de fecha más allá de la tabla de Oportunidades, y
  // responde una pregunta distinta ("¿qué espacio piden más?" en vez de "¿qué tan lleno está?").
  // Bloqueado no cuenta: es un uso interno, no una solicitud de cliente.
  const espaciosMasSolicitados = useMemo(() => {
    const nombrePorId = new Map(espacios.map((e) => [e.id, e.nombre]));
    const conteo = new Map<string, number>();
    agendamientos
      .filter((a) => a.estado !== 'Bloqueado' && dentroDeRango(a.fecha, fechaDesde, fechaHasta))
      .forEach((a) => conteo.set(a.espacioId, (conteo.get(a.espacioId) || 0) + 1));
    return Array.from(conteo.entries())
      .map(([espacioId, cantidad], i) => ({
        name: nombrePorId.get(espacioId) || 'Espacio eliminado',
        value: cantidad,
        fill: CHART_COLORS[i % CHART_COLORS.length],
      }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 8);
  }, [agendamientos, espacios, fechaDesde, fechaHasta]);

  const filtrosActivos = fechaDesde || fechaHasta || etapaFiltro !== 'all' || clienteFiltro.trim() !== '';
  const sinDatos = oportunidades.length === 0;

  const handleExportExcel = () => {
    const wsResumen = construirHojaEstilizada([
      {
        titulo: 'Indicadores Clave',
        headers: ['Indicador', 'Valor'],
        rows: [
          ['Pipeline activo', formatMonedaCop(metricas.totalPipelineActivo)],
          ['Por facturar', formatMonedaCop(metricas.totalPorFacturar)],
          ['Facturado', formatMonedaCop(metricas.totalFacturado)],
          ['Tasa de cierre', `${tasaCierre}%`],
          ['Ticket promedio (Cerrado/Facturado)', ticketPromedio > 0 ? formatMonedaCop(ticketPromedio) : '—'],
          [`Ocupación promedio (últimos ${DIAS_OCUPACION} días)`, `${ocupacionPromedio}%`],
        ],
        aligns: ['left', 'center'],
      },
      {
        titulo: 'Top Clientes (por valor)',
        headers: ['Cliente', 'Oportunidades', 'Valor Total'],
        rows: topClientes.length > 0
          ? topClientes.map((c) => [c.cliente, c.cantidad, formatMonedaCop(c.valorTotal)])
          : [['Sin datos en el periodo filtrado', '', '']],
        aligns: ['left', 'center', 'right'],
      },
      {
        titulo: 'Espacios más solicitados',
        headers: ['Espacio', 'Agendamientos'],
        rows: espaciosMasSolicitados.length > 0
          ? espaciosMasSolicitados.map((e) => [e.name, e.value])
          : [['Sin agendamientos en el periodo filtrado', '']],
        aligns: ['left', 'center'],
      },
    ]);

    const wsDetalle = construirHojaEstilizada([
      {
        headers: ['Cliente', 'Espacio', 'Etapa', 'Valor', 'Fecha Evento', 'Fecha Creación'],
        rows: oportunidadesFiltradas.map((op) => [
          op.cliente,
          op.tipoEspacio,
          op.etapa,
          op.valor,
          op.fechaEvento || '—',
          new Date(op.createdAt).toLocaleDateString('es-CO'),
        ]),
        aligns: ['left', 'center', 'center', 'right', 'center', 'center'],
      },
    ]);

    descargarLibroEstilizado(`Hubux_Reportes_${new Date().toISOString().split('T')[0]}.xlsx`, [
      { nombre: 'Resumen', ws: wsResumen },
      { nombre: 'Reportes Hubux', ws: wsDetalle },
    ]);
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
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <ReporteKpiTile icon={Wallet} label="Pipeline Activo" value={formatMonedaCop(metricas.totalPipelineActivo)} description={`${metricas.cantidadActivas} activa(s)`} />
            <ReporteKpiTile icon={Receipt} label="Por Facturar" value={formatMonedaCop(metricas.totalPorFacturar)} description="En etapa Cerrado" />
            <ReporteKpiTile icon={FileCheck2} label="Facturado" value={formatMonedaCop(metricas.totalFacturado)} description="En el periodo" />
            <ReporteKpiTile icon={TrendingUp} label="Tasa de Cierre" value={`${tasaCierre}%`} description={`${cerradasOFacturadas.length} de ${oportunidadesFiltradas.length} oportunidad(es)`} />
            <ReporteKpiTile icon={DollarSign} label="Ticket Promedio" value={ticketPromedio > 0 ? formatMonedaCop(ticketPromedio) : '—'} description="Cerrado/Facturado" />
            <ReporteKpiTile icon={CalendarDays} label="Ocupación Prom." value={`${ocupacionPromedio}%`} description={`Últimos ${DIAS_OCUPACION} días`} />
          </div>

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

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            <ChartPanel
              title="Espacios más solicitados"
              icon={<DoorOpen className="h-4 w-4 text-primary shrink-0" />}
              description="Agendamientos (Reservado/Confirmado) en el periodo filtrado"
              className="h-[340px] bg-white dark:bg-card/50"
            >
              {espaciosMasSolicitados.length === 0 ? (
                <EmptyState icon={<DoorOpen />} title="Sin agendamientos" description="No hay agendamientos con los filtros de fecha actuales." />
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={espaciosMasSolicitados} margin={{ top: 16, right: 16, left: -8, bottom: 40 }}>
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
                      formatter={(value: number) => [`${value} agendamiento(s)`, 'Total']}
                      labelStyle={{ fontWeight: 600, color: 'hsl(var(--foreground))' }}
                    />
                    <Bar dataKey="value" radius={[6, 6, 0, 0]} maxBarSize={48}>
                      {espaciosMasSolicitados.map((entry, index) => <Cell key={`cell-${index}`} fill={entry.fill} />)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </ChartPanel>

            <ChartPanel
              title="Top Clientes"
              icon={<Users className="h-4 w-4 text-primary shrink-0" />}
              description="Por valor total en el periodo filtrado"
              className="h-[340px] bg-white dark:bg-card/50"
              contentClassName="p-0 overflow-y-auto"
            >
              {topClientes.length === 0 ? (
                <EmptyState icon={<Users />} title="Sin datos" description="No hay oportunidades con los filtros actuales." />
              ) : (
                <table className="w-full text-sm">
                  <thead className="bg-card sticky top-0">
                    <tr className="border-b border-border">
                      <th className="text-left px-3 py-2 font-bold text-foreground">Cliente</th>
                      <th className="text-right px-3 py-2 font-bold text-foreground">Oport.</th>
                      <th className="text-right px-3 py-2 font-bold text-foreground">Valor Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {topClientes.map((c) => (
                      <tr key={c.cliente} className="border-b border-border/50 hover:bg-muted/30 transition-colors">
                        <td className="px-3 py-2 font-medium truncate max-w-[160px]">{c.cliente}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{c.cantidad}</td>
                        <td className="px-3 py-2 text-right tabular-nums font-semibold">{formatMonedaCop(c.valorTotal)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </ChartPanel>
          </div>
        </>
      )}
    </div>
  );
}

interface ReporteKpiTileProps {
  icon: LucideIcon;
  label: string;
  value: string | number;
  description: string;
}

/** Tarjeta de indicador local a Reportes Hubux — mismo patrón (altura fija, descripción truncada
 * a una línea) que KpiTile en Tech Leap, sin promoverlo a un componente compartido: hoy es el
 * único otro consumidor y "Cambios Limitados" pesa más que evitar esta pequeña duplicación. */
function ReporteKpiTile({ icon: Icon, label, value, description }: ReporteKpiTileProps) {
  return (
    <div className="flex h-[76px] items-center gap-2.5 rounded-xl border border-border bg-card px-3 shadow-sm">
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/15">
        <Icon className="h-4 w-4 text-primary" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[10px] font-bold uppercase tracking-wide text-muted-foreground">{label}</p>
        <p className="truncate text-base font-extrabold leading-tight tabular-nums text-foreground">{value}</p>
        <p className="truncate text-[10px] text-muted-foreground">{description}</p>
      </div>
    </div>
  );
}

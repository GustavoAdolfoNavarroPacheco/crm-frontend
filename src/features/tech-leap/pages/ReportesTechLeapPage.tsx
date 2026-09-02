import { useMemo, useState } from 'react';
import {
  BarChart3, Building2, Handshake, UserSearch, IdCard, UserCheck, TrendingUp, Clock, Download,
} from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer, Cell,
  PieChart, Pie, Legend,
} from 'recharts';
import { MetricsHeader } from '@/components/shared/MetricsHeader';
import { MetricCard } from '@/components/shared/MetricCard';
import { ChartPanel } from '@/components/shared/ChartPanel';
import { EmptyState } from '@/components/shared/EmptyState';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { useData } from '@/contexts/DataContext';
import { CHART_COLORS } from '@/lib/chartColors';
import { cn } from '@/lib/utils';
import {
  ETAPAS_OPORTUNIDAD_TECH_LEAP,
  ModalidadVinculacion,
  MODALIDADES_VINCULACION,
  calcularMetricasTechLeap,
  formatMonedaCop,
} from '../data/oportunidadesData';
import { useOportunidadesTechLeap, exportarOportunidadesTechLeapCSV } from '../data/oportunidadesStore';
import { useVacantesTechLeap } from '../data/vacantesStore';
import { usePostulacionesTechLeap } from '../data/postulacionesStore';
import { useVinculacionesTechLeap, exportarVinculacionesTechLeapCSV } from '../data/vinculacionesStore';
import { ESTADO_VINCULACION_STYLES } from '../data/vinculacionesData';

const DIAS_SIN_MOVIMIENTO = 7;
const ETAPAS_OPORTUNIDAD_ACTIVAS = new Set(['Identificada', 'Requerimiento levantado', 'En gestión', 'Perfiles enviados', 'En entrevistas', 'En negociación']);
const ESTADOS_VACANTE_ACTIVOS = new Set(['Abierta', 'En búsqueda de perfiles', 'Perfiles presentados', 'En evaluación por la empresa']);
const ESTADOS_POSTULACION_PRESENTADO_O_MAS = new Set(['Presentado a empresa', 'En entrevista', 'En prueba técnica', 'Seleccionado', 'Vinculado', 'No seleccionado']);
const ESTADOS_POSTULACION_SELECCIONADO_O_MAS = new Set(['Seleccionado', 'Vinculado']);
const ESTADOS_VINCULACION_EFECTIVOS = new Set(['Vinculado', 'Finalizado']);

function diasDesde(fechaIso: string): number {
  return Math.floor((Date.now() - new Date(fechaIso).getTime()) / (24 * 60 * 60 * 1000));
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
 * Reportes e Indicadores de Tech Leap (§5.10 de la especificación). Cubre los KPIs y gráficas
 * que se pueden calcular con los datos que YA existen en el módulo (Oportunidades, Vacantes,
 * Postulaciones, Vinculaciones, Empresas). Deliberadamente NO incluye — porque no hay campo
 * que los respalde todavía — "tiempo de respuesta de empresas/candidatos", "resultados por
 * responsable" (Oportunidad/Vacante no tienen un dueño asignado, solo quien hizo el último
 * cambio) ni "desempeño por canal de prospección" (no existe ese campo); "facturación
 * pendiente" depende del módulo de Facturación propio de Tech Leap, todavía no construido
 * (§6.3). Los filtros de fecha/modalidad son un subconjunto de los 12 que pide §8.3 — el resto
 * (candidato, región/ciudad, fuente de prospección, prioridad, "sin seguimiento reciente" como
 * filtro explícito) requeriría modelar esos campos primero.
 */
export default function ReportesTechLeapPage() {
  const { empresas } = useData();
  const oportunidades = useOportunidadesTechLeap();
  const vacantes = useVacantesTechLeap();
  const postulaciones = usePostulacionesTechLeap();
  const vinculaciones = useVinculacionesTechLeap();

  const [fechaDesde, setFechaDesde] = useState('');
  const [fechaHasta, setFechaHasta] = useState('');
  const [modalidadFiltro, setModalidadFiltro] = useState<'all' | ModalidadVinculacion>('all');

  const vacantesPorId = useMemo(() => new Map(vacantes.map((v) => [v.id, v])), [vacantes]);

  const oportunidadesFiltradas = useMemo(
    () => oportunidades.filter((op) => (modalidadFiltro === 'all' || op.modalidad === modalidadFiltro) && dentroDeRango(op.createdAt, fechaDesde, fechaHasta)),
    [oportunidades, modalidadFiltro, fechaDesde, fechaHasta],
  );
  const vacantesFiltradas = useMemo(
    () => vacantes.filter((v) => (modalidadFiltro === 'all' || v.tipoVinculacion === modalidadFiltro) && dentroDeRango(v.createdAt, fechaDesde, fechaHasta)),
    [vacantes, modalidadFiltro, fechaDesde, fechaHasta],
  );
  const postulacionesFiltradas = useMemo(
    () => postulaciones.filter((p) => {
      const vacante = vacantesPorId.get(p.vacanteId);
      if (modalidadFiltro !== 'all' && vacante?.tipoVinculacion !== modalidadFiltro) return false;
      return dentroDeRango(p.fechaPostulacion, fechaDesde, fechaHasta);
    }),
    [postulaciones, vacantesPorId, modalidadFiltro, fechaDesde, fechaHasta],
  );
  const vinculacionesFiltradas = useMemo(
    () => vinculaciones.filter((v) => (modalidadFiltro === 'all' || v.modalidad === modalidadFiltro) && dentroDeRango(v.createdAt, fechaDesde, fechaHasta)),
    [vinculaciones, modalidadFiltro, fechaDesde, fechaHasta],
  );

  const metricasPipeline = useMemo(() => calcularMetricasTechLeap(oportunidadesFiltradas), [oportunidadesFiltradas]);

  const kpis = useMemo(() => {
    const empresasContactadas = empresas.filter((e) => !!e.estadoTechLeap).length;
    const vacantesActivas = vacantesFiltradas.filter((v) => ESTADOS_VACANTE_ACTIVOS.has(v.estado)).length;
    const candidatosPresentados = postulacionesFiltradas.filter((p) => ESTADOS_POSTULACION_PRESENTADO_O_MAS.has(p.estado)).length;
    const candidatosSeleccionados = postulacionesFiltradas.filter((p) => ESTADOS_POSTULACION_SELECCIONADO_O_MAS.has(p.estado)).length;
    const vinculacionesEfectivas = vinculacionesFiltradas.filter((v) => ESTADOS_VINCULACION_EFECTIVOS.has(v.estado)).length;
    const tasaConversion = metricasPipeline.cantidadGanadas > 0 ? Math.round((vinculacionesEfectivas / metricasPipeline.cantidadGanadas) * 100) : 0;

    const opSinMovimiento = oportunidadesFiltradas.filter((op) => ETAPAS_OPORTUNIDAD_ACTIVAS.has(op.etapa) && diasDesde(op.updatedAt || op.createdAt) >= DIAS_SIN_MOVIMIENTO).length;
    const vacSinMovimiento = vacantesFiltradas.filter((v) => ESTADOS_VACANTE_ACTIVOS.has(v.estado) && diasDesde(v.updatedAt || v.createdAt) >= DIAS_SIN_MOVIMIENTO).length;

    return {
      empresasContactadas,
      oportunidadesGeneradas: oportunidadesFiltradas.length,
      vacantesActivas,
      candidatosPresentados,
      candidatosSeleccionados,
      vinculacionesEfectivas,
      tasaConversion,
      procesosSinMovimiento: opSinMovimiento + vacSinMovimiento,
    };
  }, [empresas, oportunidadesFiltradas, vacantesFiltradas, postulacionesFiltradas, vinculacionesFiltradas, metricasPipeline]);

  const pipelineChartData = useMemo(
    () => ETAPAS_OPORTUNIDAD_TECH_LEAP.map((etapa, i) => ({
      name: etapa,
      value: metricasPipeline.porEtapa[etapa]?.cantidad || 0,
      fill: CHART_COLORS[i % CHART_COLORS.length],
    })),
    [metricasPipeline],
  );

  const vinculacionesPorModalidad = useMemo(() => {
    const conteo = new Map<ModalidadVinculacion, number>();
    MODALIDADES_VINCULACION.forEach((m) => conteo.set(m, 0));
    vinculacionesFiltradas.forEach((v) => conteo.set(v.modalidad, (conteo.get(v.modalidad) || 0) + 1));
    return MODALIDADES_VINCULACION.map((m, i) => ({ name: m, value: conteo.get(m) || 0, fill: CHART_COLORS[i % CHART_COLORS.length] }));
  }, [vinculacionesFiltradas]);

  const filtrosActivos = fechaDesde || fechaHasta || modalidadFiltro !== 'all';
  const sinDatos = oportunidades.length === 0 && vacantes.length === 0 && postulaciones.length === 0 && vinculaciones.length === 0;

  return (
    <div className="flex flex-col gap-3 lg:h-full lg:min-h-0">
      <MetricsHeader
        icon={<BarChart3 className="h-5 w-5 text-primary" />}
        title="Reportes Tech Leap"
        description="Indicadores del pipeline de empleabilidad: empresas, oportunidades, vacantes, candidatos y vinculaciones."
        filters={
          <>
            <Select value={modalidadFiltro} onValueChange={(v) => setModalidadFiltro(v as 'all' | ModalidadVinculacion)}>
              <SelectTrigger className="h-8 w-[150px] gap-1.5 px-2.5 text-xs shadow-sm border-muted-foreground/20">
                <SelectValue placeholder="Modalidad" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas las modalidades</SelectItem>
                {MODALIDADES_VINCULACION.map((m) => <SelectItem key={m} value={m}>{m}</SelectItem>)}
              </SelectContent>
            </Select>
            <Input type="date" value={fechaDesde} onChange={(e) => setFechaDesde(e.target.value)} className="w-[150px] h-8 px-2.5 text-xs shadow-sm border-muted-foreground/20" />
            <Input type="date" value={fechaHasta} onChange={(e) => setFechaHasta(e.target.value)} className="w-[150px] h-8 px-2.5 text-xs shadow-sm border-muted-foreground/20" />
            {filtrosActivos && (
              <Button variant="ghost" size="sm" className="h-8 text-xs" onClick={() => { setFechaDesde(''); setFechaHasta(''); setModalidadFiltro('all'); }}>
                Limpiar
              </Button>
            )}
          </>
        }
        actions={
          <>
            <Button variant="outline" size="sm" className="h-8 gap-1.5 text-xs" disabled={oportunidadesFiltradas.length === 0} onClick={() => exportarOportunidadesTechLeapCSV(oportunidadesFiltradas)}>
              <Download className="h-3.5 w-3.5" /> Oportunidades
            </Button>
            <Button variant="outline" size="sm" className="h-8 gap-1.5 text-xs" disabled={vinculacionesFiltradas.length === 0} onClick={() => exportarVinculacionesTechLeapCSV(vinculacionesFiltradas)}>
              <Download className="h-3.5 w-3.5" /> Vinculaciones
            </Button>
          </>
        }
      />

      {sinDatos ? (
        <EmptyState icon={<BarChart3 />} title="Todavía no hay datos de Tech Leap" description="Los reportes se generan automáticamente a medida que se registran oportunidades, vacantes, candidatos y vinculaciones." />
      ) : (
        <>
          <div className="shrink-0 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <MetricCard title="Empresas contactadas" value={kpis.empresasContactadas} icon={<Building2 />} color="text-primary" description="Con estado Tech Leap" />
            <MetricCard title="Oportunidades" value={kpis.oportunidadesGeneradas} icon={<Handshake />} color="text-blue-500" description={`${metricasPipeline.cantidadGanadas} ganadas · ${metricasPipeline.cantidadPerdidas} perdidas`} />
            <MetricCard title="Vacantes activas" value={kpis.vacantesActivas} icon={<UserSearch />} color="text-sky-500" description={`De ${vacantesFiltradas.length} en el periodo`} />
            <MetricCard title="Candidatos presentados" value={kpis.candidatosPresentados} icon={<IdCard />} color="text-indigo-500" description="Postulaciones presentadas a empresa" />
            <MetricCard title="Candidatos seleccionados" value={kpis.candidatosSeleccionados} icon={<IdCard />} color="text-emerald-500" description="Seleccionados o vinculados" />
            <MetricCard title="Vinculaciones efectivas" value={kpis.vinculacionesEfectivas} icon={<UserCheck />} color="text-emerald-600" description="Vinculado o Finalizado" />
            <MetricCard title="Conversión" value={`${kpis.tasaConversion}%`} icon={<TrendingUp />} color="text-violet-500" description="Vinculaciones / Oportunidades ganadas" />
            <MetricCard title="Sin movimiento" value={kpis.procesosSinMovimiento} icon={<Clock />} color="text-amber-500" description={`Oportunidad/Vacante activa, ${DIAS_SIN_MOVIMIENTO}+ días quieta`} />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 lg:flex-1 lg:min-h-0">
            <ChartPanel title="Pipeline de Oportunidades" icon={<Handshake className="h-4 w-4 text-primary shrink-0" />} description="Cantidad por etapa" className="h-[280px] lg:h-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={pipelineChartData} layout="vertical" margin={{ top: 0, right: 20, left: 8, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="hsl(var(--border))" />
                  <XAxis type="number" axisLine={false} tickLine={false} tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }} allowDecimals={false} />
                  <YAxis dataKey="name" type="category" axisLine={false} tickLine={false} tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 10, fontWeight: 500 }} width={120} />
                  <RechartsTooltip
                    cursor={{ fill: 'hsl(var(--muted))' }}
                    contentStyle={{ background: 'hsl(var(--popover))', color: 'hsl(var(--popover-foreground))', borderRadius: '12px', border: 'none', boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1)' }}
                    formatter={(value: number) => [`${value} oportunidades`, '']}
                  />
                  <Bar dataKey="value" radius={[0, 6, 6, 0]} barSize={18}>
                    {pipelineChartData.map((entry, index) => <Cell key={`cell-${index}`} fill={entry.fill} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </ChartPanel>

            <ChartPanel title="Vinculaciones por Modalidad" icon={<UserCheck className="h-4 w-4 text-primary shrink-0" />} description="Aprendiz SENA / Talent Pool / Staffing" className="h-[280px] lg:h-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={vinculacionesPorModalidad} cx="50%" cy="50%" innerRadius="40%" outerRadius="65%" dataKey="value" paddingAngle={3} stroke="none">
                    {vinculacionesPorModalidad.map((entry, index) => <Cell key={`cell-${index}`} fill={entry.fill} />)}
                  </Pie>
                  <RechartsTooltip
                    contentStyle={{ background: 'hsl(var(--popover))', color: 'hsl(var(--popover-foreground))', borderRadius: '12px', border: 'none', boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1)' }}
                    formatter={(value: number, name: string) => [`${value} vinculaciones`, name]}
                  />
                  <Legend verticalAlign="bottom" iconType="circle" iconSize={7} wrapperStyle={{ fontSize: 11 }} formatter={(value: string) => <span className="text-[11px] text-muted-foreground">{value}</span>} />
                </PieChart>
              </ResponsiveContainer>
            </ChartPanel>
          </div>

          <ChartPanel
            title="Resumen de Vinculaciones"
            description={`${vinculacionesFiltradas.length} vinculaciones ${vinculacionesFiltradas.length !== vinculaciones.length ? `(filtradas de ${vinculaciones.length})` : 'en total'}`}
            className="h-[280px] lg:h-[260px]"
            contentClassName="p-0"
          >
            <div className="h-full overflow-y-auto custom-scrollbar">
              <table className="w-full text-xs">
                <thead className="sticky top-0 bg-card z-10">
                  <tr className="border-b border-border">
                    <th className="text-left px-3 py-1.5 font-bold text-foreground">Candidato</th>
                    <th className="text-left px-3 py-1.5 font-bold text-foreground">Empresa / Vacante</th>
                    <th className="text-left px-3 py-1.5 font-bold text-foreground">Modalidad</th>
                    <th className="text-left px-3 py-1.5 font-bold text-foreground">Estado</th>
                    <th className="text-right px-3 py-1.5 font-bold text-foreground">Valor Acordado</th>
                  </tr>
                </thead>
                <tbody>
                  {vinculacionesFiltradas.slice(0, 50).map((v) => {
                    const estilo = ESTADO_VINCULACION_STYLES[v.estado];
                    return (
                      <tr key={v.id} className="border-b border-border/50 hover:bg-muted/30 transition-colors">
                        <td className="px-3 py-1.5 font-medium truncate max-w-[140px]">{v.candidatoNombre}</td>
                        <td className="px-3 py-1.5 text-muted-foreground truncate max-w-[180px]">{v.empresaNombre} · {v.vacanteTitulo}</td>
                        <td className="px-3 py-1.5 text-muted-foreground">{v.modalidad}</td>
                        <td className="px-3 py-1.5">
                          <Badge variant="outline" className={cn('text-[10px] font-bold px-1.5 py-0', estilo.badge)}>{v.estado}</Badge>
                        </td>
                        <td className="px-3 py-1.5 text-right font-medium tabular-nums">{v.valorAcordado ? formatMonedaCop(v.valorAcordado) : '—'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {vinculacionesFiltradas.length === 0 && (
                <div className="py-8 text-center text-sm text-muted-foreground">No se encontraron vinculaciones con los filtros actuales.</div>
              )}
              {vinculacionesFiltradas.length > 50 && (
                <p className="px-3 py-2 text-center text-[10px] text-muted-foreground">Mostrando 50 de {vinculacionesFiltradas.length}. Exporta el CSV para ver todas.</p>
              )}
            </div>
          </ChartPanel>
        </>
      )}
    </div>
  );
}

import { useMemo, useState } from 'react';
import {
  BarChart3, Building2, Handshake, UserSearch, IdCard, UserCheck, TrendingUp, Download, Users, Radar,
} from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer, Cell,
  PieChart, Pie,
} from 'recharts';
import { KpiTile } from '../components/KpiTile';
import { ChartPanel } from '@/components/shared/ChartPanel';
import { PaginationBar } from '@/components/ui/pagination-bar';
import { EmptyState } from '@/components/shared/EmptyState';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { CHART_COLORS } from '@/lib/chartColors';
import { cn } from '@/lib/utils';
import {
  ETAPAS_OPORTUNIDAD_TECH_LEAP,
  ETAPAS_OPORTUNIDAD_ACTIVAS,
  DIAS_SIN_MOVIMIENTO_TECH_LEAP,
  ModalidadVinculacion,
  MODALIDADES_VINCULACION,
  calcularMetricasTechLeap,
  formatMonedaCop,
} from '../data/oportunidadesData';
import { useOportunidadesTechLeap, exportarOportunidadesTechLeapCSV } from '../data/oportunidadesStore';
import { useVacantesTechLeap } from '../data/vacantesStore';
import { ESTADOS_VACANTE_ACTIVOS } from '../data/vacantesData';
import { usePostulacionesTechLeap } from '../data/postulacionesStore';
import { ESTADOS_POSTULACION_PRESENTADO_O_MAS } from '../data/postulacionesData';
import { useVinculacionesTechLeap, exportarVinculacionesTechLeapCSV } from '../data/vinculacionesStore';
import { ESTADO_VINCULACION_STYLES } from '../data/vinculacionesData';

const DIAS_SIN_MOVIMIENTO = DIAS_SIN_MOVIMIENTO_TECH_LEAP;
const VINCULACIONES_POR_PAGINA = 5;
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
 * Postulaciones, Vinculaciones, Empresas), más "resultados por responsable" y "desempeño por
 * canal de prospección" desde que Oportunidad tiene `responsable`/`canalProspeccion` (ver
 * oportunidadesData.ts). Deliberadamente NO incluye "tiempo de respuesta de empresas/
 * candidatos" (no hay campo que lo respalde) ni "facturación pendiente" (depende de datos que
 * el módulo de Facturación propio de Tech Leap, §6.3, todavía no expone agregados aquí). Los
 * filtros de fecha/modalidad son un subconjunto de los 12 que pide §8.3 — el resto (candidato,
 * región/ciudad, prioridad, "sin seguimiento reciente" como filtro explícito) requeriría
 * modelar esos campos primero.
 */
export default function ReportesTechLeapPage() {
  const oportunidades = useOportunidadesTechLeap();
  const vacantes = useVacantesTechLeap();
  const postulaciones = usePostulacionesTechLeap();
  const vinculaciones = useVinculacionesTechLeap();

  const [fechaDesde, setFechaDesde] = useState('');
  const [fechaHasta, setFechaHasta] = useState('');
  const [modalidadFiltro, setModalidadFiltro] = useState<'all' | ModalidadVinculacion>('all');
  const [paginaVinculaciones, setPaginaVinculaciones] = useState(1);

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
    // "Empresas contactadas" = empresas distintas con al menos una Oportunidad con estado
    // Tech Leap asignado — ese estado vive en la Oportunidad, no en Empresa (ver §13: Empresa
    // es el apartado general, no exclusivo de Tech Leap).
    const empresasContactadas = new Set(oportunidadesFiltradas.filter((op) => !!op.estadoTechLeap).map((op) => op.empresaId)).size;
    const vacantesActivas = vacantesFiltradas.filter((v) => ESTADOS_VACANTE_ACTIVOS.has(v.estado)).length;
    const candidatosPresentados = postulacionesFiltradas.filter((p) => ESTADOS_POSTULACION_PRESENTADO_O_MAS.has(p.estado)).length;
    const candidatosSeleccionados = postulacionesFiltradas.filter((p) => ESTADOS_POSTULACION_SELECCIONADO_O_MAS.has(p.estado)).length;
    const vinculacionesEfectivas = vinculacionesFiltradas.filter((v) => ESTADOS_VINCULACION_EFECTIVOS.has(v.estado)).length;
    // % de oportunidades GANADAS que ya tienen al menos una vinculación efectiva — no
    // "vinculaciones ÷ ganadas": una sola oportunidad ganada puede generar varias vacantes y por
    // lo tanto varias vinculaciones (§5.4), así que esa división simple podía superar el 100% (se
    // vio en vivo "200%" con 4 vinculaciones y 2 ganadas) para algo etiquetado como "Conversión".
    const idsGanadasFiltradas = new Set(oportunidadesFiltradas.filter((op) => op.etapa === 'Ganada').map((op) => op.id));
    const idsGanadasConVinculacion = new Set(
      vinculacionesFiltradas
        .filter((v) => ESTADOS_VINCULACION_EFECTIVOS.has(v.estado) && idsGanadasFiltradas.has(v.oportunidadId))
        .map((v) => v.oportunidadId),
    );
    const tasaConversion = metricasPipeline.cantidadGanadas > 0 ? Math.round((idsGanadasConVinculacion.size / metricasPipeline.cantidadGanadas) * 100) : 0;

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
  }, [oportunidadesFiltradas, vacantesFiltradas, postulacionesFiltradas, vinculacionesFiltradas, metricasPipeline]);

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

  // "Resultados por responsable" (§8.2) — agrupa Oportunidades por quién las tiene asignadas.
  // No incluye Vinculaciones: esa entidad no tiene su propio `responsable` (nace de una
  // Postulación, no de una asignación directa), así que el desempeño comercial se mide sobre
  // Oportunidades, que es donde vive el campo.
  const resultadosPorResponsable = useMemo(() => {
    const mapa = new Map<string, { responsable: string; total: number; ganadas: number; perdidas: number; valorGanado: number }>();
    oportunidadesFiltradas.forEach((op) => {
      const key = op.responsable || 'Sin asignar';
      if (!mapa.has(key)) mapa.set(key, { responsable: key, total: 0, ganadas: 0, perdidas: 0, valorGanado: 0 });
      const entry = mapa.get(key)!;
      entry.total += 1;
      if (op.etapa === 'Ganada') { entry.ganadas += 1; entry.valorGanado += op.valorEstimado || 0; }
      if (op.etapa === 'Perdida') entry.perdidas += 1;
    });
    return Array.from(mapa.values()).sort((a, b) => b.total - a.total);
  }, [oportunidadesFiltradas]);

  // "Desempeño por canal de prospección" (§8.2) — agrupa Oportunidades por cómo llegó el
  // contacto inicial. `canalProspeccion` es opcional (oportunidades creadas antes de este
  // campo, o donde no se registró), así que esas caen en "Sin especificar" en vez de perderse.
  const desempenoPorCanal = useMemo(() => {
    const mapa = new Map<string, { canal: string; total: number; ganadas: number }>();
    oportunidadesFiltradas.forEach((op) => {
      const key = op.canalProspeccion || 'Sin especificar';
      if (!mapa.has(key)) mapa.set(key, { canal: key, total: 0, ganadas: 0 });
      const entry = mapa.get(key)!;
      entry.total += 1;
      if (op.etapa === 'Ganada') entry.ganadas += 1;
    });
    return Array.from(mapa.values()).sort((a, b) => b.total - a.total);
  }, [oportunidadesFiltradas]);

  const filtrosActivos = fechaDesde || fechaHasta || modalidadFiltro !== 'all';
  const sinDatos = oportunidades.length === 0 && vacantes.length === 0 && postulaciones.length === 0 && vinculaciones.length === 0;

  const totalPaginasVinculaciones = Math.max(1, Math.ceil(vinculacionesFiltradas.length / VINCULACIONES_POR_PAGINA));
  const paginaVinculacionesClamped = Math.min(paginaVinculaciones, totalPaginasVinculaciones);
  const inicioVinculaciones = (paginaVinculacionesClamped - 1) * VINCULACIONES_POR_PAGINA;
  const finVinculaciones = Math.min(inicioVinculaciones + VINCULACIONES_POR_PAGINA, vinculacionesFiltradas.length);
  const vinculacionesPaginadas = vinculacionesFiltradas.slice(inicioVinculaciones, finVinculaciones);

  return (
    <div className="flex flex-col gap-3">
      {/* El título "Reportes Tech Leap" ya no se repite aquí: lo muestra la barra superior
          (TopNavbar). Filtros (izquierda) y acciones de exportar (derecha) quedan en una sola
          fila, mismo patrón que Empresas: controles blancos, alto por defecto h-10. Se quitó
          el recuadro (bg-card/60) que envolvía los filtros. */}
      <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex flex-wrap items-center gap-2">
          <Select value={modalidadFiltro} onValueChange={(v) => { setModalidadFiltro(v as 'all' | ModalidadVinculacion); setPaginaVinculaciones(1); }}>
            <SelectTrigger className="w-[190px] shrink-0 text-xs bg-card">
              <SelectValue placeholder="Modalidad" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas las modalidades</SelectItem>
              {MODALIDADES_VINCULACION.map((m) => <SelectItem key={m} value={m}>{m}</SelectItem>)}
            </SelectContent>
          </Select>
          {/* max/min cruzados: el selector nativo no deja elegir un rango invertido (fecha
              "desde" posterior a "hasta"), que antes producía un filtro silenciosamente vacío
              sin ningún aviso. */}
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Input
              type="date"
              value={fechaDesde}
              onChange={(e) => { setFechaDesde(e.target.value); setPaginaVinculaciones(1); }}
              max={fechaHasta || undefined}
              className="w-[190px] shrink-0 px-2.5 text-xs md:text-xs bg-card"
            />
            <span className="shrink-0">—</span>
            <Input
              type="date"
              value={fechaHasta}
              onChange={(e) => { setFechaHasta(e.target.value); setPaginaVinculaciones(1); }}
              min={fechaDesde || undefined}
              className="w-[190px] shrink-0 px-2.5 text-xs md:text-xs bg-card"
            />
          </div>
          {filtrosActivos && (
            <Button variant="ghost" onClick={() => { setFechaDesde(''); setFechaHasta(''); setModalidadFiltro('all'); setPaginaVinculaciones(1); }}>
              Limpiar filtros
            </Button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" className="bg-card" disabled={oportunidadesFiltradas.length === 0} onClick={() => exportarOportunidadesTechLeapCSV(oportunidadesFiltradas)}>
            <Download className="h-4 w-4 mr-2" /> Oportunidades
          </Button>
          <Button variant="outline" className="bg-card" disabled={vinculacionesFiltradas.length === 0} onClick={() => exportarVinculacionesTechLeapCSV(vinculacionesFiltradas)}>
            <Download className="h-4 w-4 mr-2" /> Vinculaciones
          </Button>
        </div>
      </div>

      {sinDatos ? (
        <EmptyState icon={<BarChart3 />} title="Todavía no hay datos de Tech Leap" description="Los reportes se generan automáticamente a medida que se registran oportunidades, vacantes, candidatos y vinculaciones." />
      ) : (
        <>
          {/* xl (no lg): a 1024-1279px el sidebar colapsado + padding dejan ~146px por
              tarjeta en 6 columnas — insuficiente para etiquetas como "Vinculaciones
              efectivas" sin recortarse. 3 columnas hasta xl y 6 desde ahí evita ese punto
              muerto (confirmado midiendo el ancho real disponible en ese rango). */}
          <div className="shrink-0 grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3">
            <KpiTile label="Empresas" value={kpis.empresasContactadas} icon={Building2} description="Contactadas, con estado Tech Leap" />
            <KpiTile label="Oportunidades" value={kpis.oportunidadesGeneradas} icon={Handshake} description={`${metricasPipeline.cantidadGanadas} ganadas · ${metricasPipeline.cantidadPerdidas} perdidas`} />
            <KpiTile label="Vacantes activas" value={kpis.vacantesActivas} icon={UserSearch} description={`De ${vacantesFiltradas.length} en el periodo`} />
            <KpiTile label="Candidatos" value={kpis.candidatosPresentados} icon={IdCard} description="Presentados a empresa" />
            <KpiTile label="Vinculaciones" value={kpis.vinculacionesEfectivas} icon={UserCheck} description="Vinculado o Finalizado" />
            <KpiTile label="Conversión" value={`${kpis.tasaConversion}%`} icon={TrendingUp} description="Ganadas con vinculación efectiva" />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-start">
            <ChartPanel title="Pipeline de Oportunidades" icon={<Handshake className="h-4 w-4 text-primary shrink-0" />} description="Cantidad por etapa" className="h-[460px] bg-white dark:bg-card/50">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={pipelineChartData} layout="vertical" margin={{ top: 0, right: 20, left: 8, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="hsl(var(--border))" />
                  <XAxis type="number" axisLine={false} tickLine={false} tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }} allowDecimals={false} />
                  <YAxis dataKey="name" type="category" axisLine={false} tickLine={false} tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 10.5, fontWeight: 500 }} width={168} interval={0} />
                  <RechartsTooltip
                    cursor={{ fill: 'hsl(var(--muted))' }}
                    contentStyle={{ background: 'hsl(var(--popover))', color: 'hsl(var(--popover-foreground))', borderRadius: '12px', border: 'none', boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1)' }}
                    formatter={(value: number) => [`${value} oportunidades`, '']}
                  />
                  <Bar dataKey="value" radius={[0, 6, 6, 0]} barSize={20}>
                    {pipelineChartData.map((entry, index) => <Cell key={`cell-${index}`} fill={entry.fill} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </ChartPanel>

            <ChartPanel title="Vinculaciones por Modalidad" icon={<UserCheck className="h-4 w-4 text-primary shrink-0" />} description="Aprendiz SENA / Talent Pool / Staffing" className="h-[460px] bg-white dark:bg-card/50" contentClassName="flex flex-col items-center gap-2">
              {/* Caja 1:1 — el ancho se deriva del alto disponible (aspect-square sobre un
                  flex-1 con altura ya definida por el flex column) en vez de estirarse con el
                  alto arbitrario que le tocara a la fila. La leyenda vive FUERA de esta caja
                  (fila propia debajo) para que no le quite espacio al donut y su centro real
                  coincida siempre con el centro del total superpuesto. */}
              <div className="relative mx-auto aspect-square max-h-full min-h-0 w-auto flex-1">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={vinculacionesPorModalidad} cx="50%" cy="50%" innerRadius="55%" outerRadius="80%" dataKey="value" paddingAngle={3} stroke="none">
                      {vinculacionesPorModalidad.map((entry, index) => <Cell key={`cell-${index}`} fill={entry.fill} />)}
                    </Pie>
                    <RechartsTooltip
                      contentStyle={{ background: 'hsl(var(--popover))', color: 'hsl(var(--popover-foreground))', borderRadius: '12px', border: 'none', boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1)' }}
                      formatter={(value: number, name: string) => [`${value} vinculaciones`, name]}
                    />
                  </PieChart>
                </ResponsiveContainer>
                {/* Total al centro de la dona — mejora aplicada por iniciativa propia: con el
                    cuadro ahora 1:1 el centro queda con espacio de sobra, y un total es lo
                    primero que se espera leer en una dona. */}
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <p className="text-2xl font-extrabold leading-tight text-foreground">{vinculacionesFiltradas.length}</p>
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Vinculaciones</p>
                </div>
              </div>

              <div className="flex shrink-0 flex-wrap items-center justify-center gap-x-4 gap-y-1">
                {vinculacionesPorModalidad.map((entry) => (
                  <span key={entry.name} className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                    <span className="h-2 w-2 rounded-full" style={{ background: entry.fill }} />
                    {entry.name}
                  </span>
                ))}
              </div>
            </ChartPanel>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-start">
            <ChartPanel title="Resultados por Responsable" icon={<Users className="h-4 w-4 text-primary shrink-0" />} description="Oportunidades ganadas/perdidas por quién las tiene asignadas" className="bg-white dark:bg-card/50" contentClassName="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-card">
                    <tr className="border-b border-border">
                      <th className="text-left px-3 py-1.5 font-bold text-foreground">Responsable</th>
                      <th className="text-right px-3 py-1.5 font-bold text-foreground">Total</th>
                      <th className="text-right px-3 py-1.5 font-bold text-foreground">Ganadas</th>
                      <th className="text-right px-3 py-1.5 font-bold text-foreground">Perdidas</th>
                      <th className="text-right px-3 py-1.5 font-bold text-foreground">Valor Ganado</th>
                    </tr>
                  </thead>
                  <tbody>
                    {resultadosPorResponsable.map((r) => (
                      <tr key={r.responsable} className="border-b border-border/50 hover:bg-muted/30 transition-colors">
                        <td className="px-3 py-1.5 font-medium truncate max-w-[160px]">{r.responsable}</td>
                        <td className="px-3 py-1.5 text-right tabular-nums">{r.total}</td>
                        <td className="px-3 py-1.5 text-right tabular-nums text-emerald-600 dark:text-emerald-400">{r.ganadas}</td>
                        <td className="px-3 py-1.5 text-right tabular-nums text-rose-600 dark:text-rose-400">{r.perdidas}</td>
                        <td className="px-3 py-1.5 text-right tabular-nums font-medium">{formatMonedaCop(r.valorGanado)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {resultadosPorResponsable.length === 0 && (
                  <div className="py-8 text-center text-sm text-muted-foreground">No hay oportunidades con los filtros actuales.</div>
                )}
              </div>
            </ChartPanel>

            <ChartPanel title="Desempeño por Canal de Prospección" icon={<Radar className="h-4 w-4 text-primary shrink-0" />} description="Cómo llegó el contacto inicial con la empresa" className="bg-white dark:bg-card/50" contentClassName="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-card">
                    <tr className="border-b border-border">
                      <th className="text-left px-3 py-1.5 font-bold text-foreground">Canal</th>
                      <th className="text-right px-3 py-1.5 font-bold text-foreground">Oportunidades</th>
                      <th className="text-right px-3 py-1.5 font-bold text-foreground">Ganadas</th>
                      <th className="text-right px-3 py-1.5 font-bold text-foreground">Tasa</th>
                    </tr>
                  </thead>
                  <tbody>
                    {desempenoPorCanal.map((c) => (
                      <tr key={c.canal} className="border-b border-border/50 hover:bg-muted/30 transition-colors">
                        <td className="px-3 py-1.5 font-medium truncate max-w-[160px]">{c.canal}</td>
                        <td className="px-3 py-1.5 text-right tabular-nums">{c.total}</td>
                        <td className="px-3 py-1.5 text-right tabular-nums text-emerald-600 dark:text-emerald-400">{c.ganadas}</td>
                        <td className="px-3 py-1.5 text-right tabular-nums font-medium">{c.total > 0 ? Math.round((c.ganadas / c.total) * 100) : 0}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {desempenoPorCanal.length === 0 && (
                  <div className="py-8 text-center text-sm text-muted-foreground">No hay oportunidades con los filtros actuales.</div>
                )}
              </div>
            </ChartPanel>
          </div>

          <ChartPanel
            title="Resumen de Vinculaciones"
            description={`${vinculacionesFiltradas.length} vinculaciones ${vinculacionesFiltradas.length !== vinculaciones.length ? `(filtradas de ${vinculaciones.length})` : 'en total'}`}
            className="bg-white dark:bg-card/50"
            contentClassName="flex flex-col p-0"
          >
            <div className="flex-1 overflow-y-auto custom-scrollbar">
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
                  {vinculacionesPaginadas.map((v) => {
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
            </div>
            <PaginationBar
              page={paginaVinculacionesClamped}
              totalPages={totalPaginasVinculaciones}
              totalItems={vinculacionesFiltradas.length}
              startIndex={inicioVinculaciones}
              endIndex={finVinculaciones}
              onPageChange={setPaginaVinculaciones}
              itemLabel="vinculaciones"
              compact
            />
          </ChartPanel>
        </>
      )}
    </div>
  );
}

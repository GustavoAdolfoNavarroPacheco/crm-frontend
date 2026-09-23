import { useMemo, useState } from 'react';
import { BarChart3, CalendarDays, DoorOpen, Download, FileCheck2, Filter, TrendingUp, Users, Wallet } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/shared/EmptyState';
import { KpiCard } from '@/components/shared/metricas/KpiCard';
import { KpiGrid } from '@/components/shared/metricas/KpiGrid';
import { MetricPanel, Destacado } from '@/components/shared/metricas/MetricPanel';
import { RankingBarras, type RankingItem } from '@/components/shared/metricas/RankingBarras';
import { ColumnasSerie } from '@/components/shared/metricas/ColumnasSerie';
import { FiltrosMetricas, FILTRO_TODOS } from '@/components/shared/metricas/FiltrosMetricas';
import {
  RANGO_VACIO,
  dentroDeRango,
  fechaISO,
  fmtCOP,
  fmtPct,
  pct,
  plural,
  rangoAnterior,
  variacion,
  type RangoFechas,
} from '@/components/shared/metricas/formatos';
import { construirHojaEstilizada, descargarLibroEstilizado } from '@/lib/excelExport';
import { ETAPAS_OPORTUNIDAD_HUBUX, calcularMetricasHubux, formatMonedaCop, type OportunidadHubux } from '../data/oportunidadesHubuxData';
import { useOportunidadesHubux } from '../data/oportunidadesHubuxStore';
import { useEspaciosHubux } from '../data/espaciosHubuxStore';
import { useAgendamientosHubux } from '../data/agendamientosHubuxStore';
import { calcularOcupacionEspacio } from '../data/agendamientosHubuxData';

const DIAS_OCUPACION = 7;

const esCerradaOFacturada = (op: OportunidadHubux) => op.etapa === 'Cerrado' || op.etapa === 'Facturado';

/**
 * Reportes de Hubux (§08 del plan) — a propósito, solo los 3 filtros que Paola pidió (período,
 * etapa, cliente) y un único formato de exportación: "no hay valor en construir filtros por
 * responsable o por área cuando el área tiene una sola persona" (plan, §08, sigue vigente).
 *
 * El Dashboard cubre "qué necesita mi atención HOY" (snapshot fijo, sin filtros — ver
 * DashboardHubuxPage); esto cubre el análisis histórico/comparativo del período elegido. La
 * ocupación es la excepción: siempre los últimos DIAS_OCUPACION días (dato operativo rodante).
 */
export default function ReportesHubuxPage() {
  const oportunidades = useOportunidadesHubux();
  const espacios = useEspaciosHubux();
  const agendamientos = useAgendamientosHubux();

  const [periodo, setPeriodo] = useState<RangoFechas>(RANGO_VACIO);
  const [etapaFiltro, setEtapaFiltro] = useState<string>(FILTRO_TODOS);
  const [clienteFiltro, setClienteFiltro] = useState('');

  const filtrarPor = useMemo(
    () => (rango: RangoFechas) => {
      const q = clienteFiltro.trim().toLowerCase();
      return oportunidades.filter(
        (op) =>
          (etapaFiltro === FILTRO_TODOS || op.etapa === etapaFiltro) &&
          (q === '' || op.cliente.toLowerCase().includes(q)) &&
          dentroDeRango(op.createdAt, rango),
      );
    },
    [oportunidades, etapaFiltro, clienteFiltro],
  );

  const filtradas = useMemo(() => filtrarPor(periodo), [filtrarPor, periodo]);
  const metricas = useMemo(() => calcularMetricasHubux(filtradas), [filtradas]);
  const previas = useMemo(() => {
    const rango = rangoAnterior(periodo);
    return rango ? filtrarPor(rango) : null;
  }, [filtrarPor, periodo]);

  const cerradas = filtradas.filter(esCerradaOFacturada);
  const tasaCierre = pct(cerradas.length, filtradas.length);
  const ticketPromedio = cerradas.length > 0 ? cerradas.reduce((a, op) => a + (op.valor || 0), 0) / cerradas.length : 0;
  const metricasPrevias = previas ? calcularMetricasHubux(previas) : null;

  const embudo: RankingItem[] = ETAPAS_OPORTUNIDAD_HUBUX.map((etapa) => ({
    etiqueta: etapa,
    valor: metricas.porEtapa[etapa]?.cantidad || 0,
    detalle: metricas.porEtapa[etapa]?.totalValor ? fmtCOP(metricas.porEtapa[etapa].totalValor) : undefined,
  }));

  const espaciosActivos = useMemo(() => espacios.filter((e) => e.activo), [espacios]);
  const ocupacion = useMemo(() => {
    const hoy = new Date();
    return Array.from({ length: DIAS_OCUPACION }, (_, i) => {
      const dia = new Date(hoy);
      dia.setDate(dia.getDate() - (DIAS_OCUPACION - 1 - i));
      const iso = fechaISO(dia);
      const valor =
        espaciosActivos.length === 0
          ? 0
          : Math.round(espaciosActivos.reduce((a, e) => a + calcularOcupacionEspacio(agendamientos, e.id, iso), 0) / espaciosActivos.length);
      return { etiqueta: dia.toLocaleDateString('es-CO', { weekday: 'short', day: 'numeric' }), valor };
    });
  }, [espaciosActivos, agendamientos]);
  const ocupacionPromedio = Math.round(ocupacion.reduce((a, d) => a + d.valor, 0) / DIAS_OCUPACION);

  // Ranking por valor total en el período (no por cantidad): un cliente grande pesa más que
  // varios pequeños.
  const clientes = useMemo(() => {
    const mapa = new Map<string, { valor: number; n: number }>();
    filtradas.forEach((op) => {
      const actual = mapa.get(op.cliente) ?? { valor: 0, n: 0 };
      mapa.set(op.cliente, { valor: actual.valor + (op.valor || 0), n: actual.n + 1 });
    });
    return [...mapa].map(([cliente, v]) => ({ cliente, ...v })).sort((a, b) => b.valor - a.valor);
  }, [filtradas]);
  const topClientes: RankingItem[] = clientes.map((c) => ({ etiqueta: c.cliente, valor: c.valor, detalle: plural(c.n, 'oport.', 'oport.') }));
  const valorClientes = topClientes.reduce((a, c) => a + c.valor, 0);

  // Agendamientos reales dentro del período ("¿qué espacio piden más?"); Bloqueado no cuenta:
  // es uso interno, no una solicitud de cliente.
  const espaciosSolicitados: RankingItem[] = useMemo(() => {
    const nombre = new Map(espacios.map((e) => [e.id, e.nombre]));
    const conteo = new Map<string, number>();
    agendamientos
      .filter((a) => a.estado !== 'Bloqueado' && dentroDeRango(a.fecha, periodo))
      .forEach((a) => conteo.set(a.espacioId, (conteo.get(a.espacioId) ?? 0) + 1));
    return [...conteo].map(([id, valor]) => ({ etiqueta: nombre.get(id) || 'Espacio eliminado', valor }));
  }, [agendamientos, espacios, periodo]);
  const totalAgendamientos = espaciosSolicitados.reduce((a, e) => a + e.valor, 0);

  const handleExportExcel = () => {
    const ordenEspacios = [...espaciosSolicitados].sort((a, b) => b.valor - a.valor).slice(0, 8);
    const wsResumen = construirHojaEstilizada([
      {
        titulo: 'Indicadores Clave',
        headers: ['Indicador', 'Valor'],
        rows: [
          ['Pipeline activo', formatMonedaCop(metricas.totalPipelineActivo)],
          ['Por facturar', formatMonedaCop(metricas.totalPorFacturar)],
          ['Facturado', formatMonedaCop(metricas.totalFacturado)],
          ['Tasa de cierre', `${Math.round(tasaCierre)}%`],
          ['Ticket promedio (Cerrado/Facturado)', ticketPromedio > 0 ? formatMonedaCop(Math.round(ticketPromedio)) : '—'],
          [`Ocupación promedio (últimos ${DIAS_OCUPACION} días)`, `${ocupacionPromedio}%`],
        ],
        aligns: ['left', 'center'],
      },
      {
        titulo: 'Top Clientes (por valor)',
        headers: ['Cliente', 'Oportunidades', 'Valor Total'],
        rows: clientes.length > 0
          ? clientes.slice(0, 8).map((c) => [c.cliente, c.n, formatMonedaCop(c.valor)])
          : [['Sin datos en el periodo filtrado', '', '']],
        aligns: ['left', 'center', 'right'],
      },
      {
        titulo: 'Espacios más solicitados',
        headers: ['Espacio', 'Agendamientos'],
        rows: ordenEspacios.length > 0 ? ordenEspacios.map((e) => [e.etiqueta, e.valor]) : [['Sin agendamientos en el periodo filtrado', '']],
        aligns: ['left', 'center'],
      },
    ]);
    const wsDetalle = construirHojaEstilizada([
      {
        headers: ['Cliente', 'Espacio', 'Etapa', 'Valor', 'Fecha Evento', 'Fecha Creación'],
        rows: filtradas.map((op) => [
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

  if (oportunidades.length === 0) {
    return (
      <EmptyState
        icon={<BarChart3 />}
        title="Todavía no hay datos de Hubux"
        description="Los reportes se generan a medida que registres oportunidades."
        className="min-h-[360px] rounded-xl"
      />
    );
  }

  const etapaLider = embudo.filter((e) => e.valor > 0).sort((a, b) => b.valor - a.valor)[0];
  const diaPico = ocupacion.reduce((a, d) => (d.valor > a.valor ? d : a), ocupacion[0]);
  const espacioLider = [...espaciosSolicitados].sort((a, b) => b.valor - a.valor)[0];
  const clienteLider = [...topClientes].sort((a, b) => b.valor - a.valor)[0];

  return (
    <div className="flex min-w-fit flex-col gap-4">
      <FiltrosMetricas
        periodo={{ valor: periodo, onChange: setPeriodo }}
        busqueda={{ valor: clienteFiltro, onChange: setClienteFiltro, placeholder: 'Buscar cliente…' }}
        resumen={plural(filtradas.length, 'oportunidad', 'oportunidades')}
        acciones={
          <Button variant="outline" onClick={handleExportExcel} disabled={filtradas.length === 0} className="h-9 gap-1.5 bg-card px-3 text-xs">
            <Download className="!size-3.5" />
            Exportar Excel
          </Button>
        }
        filtros={[
          {
            id: 'etapa',
            label: 'Etapa',
            valor: etapaFiltro,
            todos: 'Todas las etapas',
            opciones: ETAPAS_OPORTUNIDAD_HUBUX.map((e) => ({ value: e, label: e })),
            onChange: setEtapaFiltro,
          },
        ]}
      />

      <KpiGrid>
        <KpiCard
          indice={0}
          icon={Wallet}
          label="Pipeline activo"
          value={metricas.totalPipelineActivo}
          formato={fmtCOP}
          variacion={metricasPrevias ? { porcentaje: variacion(metricas.totalPipelineActivo, metricasPrevias.totalPipelineActivo) } : undefined}
          contexto={`${plural(metricas.cantidadActivas, 'activa')} · ${fmtCOP(metricas.totalPorFacturar)} por facturar`}
        />
        <KpiCard
          indice={1}
          icon={FileCheck2}
          label="Facturado"
          value={metricas.totalFacturado}
          formato={fmtCOP}
          variacion={metricasPrevias ? { porcentaje: variacion(metricas.totalFacturado, metricasPrevias.totalFacturado) } : undefined}
          contexto={ticketPromedio > 0 ? `Ticket promedio ${fmtCOP(ticketPromedio)}` : 'Sin cierres en el período'}
        />
        <KpiCard
          indice={2}
          icon={TrendingUp}
          label="Tasa de cierre"
          value={tasaCierre}
          formato={fmtPct}
          progreso={{ porcentaje: tasaCierre, etiqueta: `${cerradas.length} de ${filtradas.length}` }}
        />
        <KpiCard
          indice={3}
          icon={CalendarDays}
          label="Ocupación promedio"
          value={espaciosActivos.length > 0 ? ocupacionPromedio : '—'}
          formato={fmtPct}
          tendencia={espaciosActivos.length > 0 ? ocupacion.map((d) => d.valor) : undefined}
          contexto={espaciosActivos.length > 0 ? `Últimos ${DIAS_OCUPACION} días · ${plural(espaciosActivos.length, 'espacio')}` : 'Sin espacios activos'}
        />
      </KpiGrid>

      {filtradas.length === 0 ? (
        <EmptyState
          icon={<Filter />}
          title="No hay oportunidades con estos filtros"
          description="Quita o cambia los filtros o el período para ver los reportes."
          className="min-h-[320px] rounded-xl"
        />
      ) : (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
          <MetricPanel
            indice={0}
            icon={Filter}
            title="Oportunidades por etapa"
            description="Cantidad y valor en cada etapa del pipeline"
            resumen={fmtCOP(metricas.totalPipelineActivo + metricas.totalPorFacturar + metricas.totalFacturado)}
            className="lg:col-span-7"
            hallazgo={
              etapaLider && (
                <>
                  <Destacado>{etapaLider.etiqueta}</Destacado> concentra{' '}
                  <Destacado>{plural(etapaLider.valor, 'oportunidad', 'oportunidades')}</Destacado> (
                  {fmtPct(pct(etapaLider.valor, filtradas.length))}).
                </>
              )
            }
          >
            {(modo) => (
              <RankingBarras
                items={embudo}
                modo={modo}
                ordenar={false}
                maxFilas={embudo.length}
                unidad="oportunidades"
                resaltar={etapaFiltro === FILTRO_TODOS ? undefined : etapaFiltro}
              />
            )}
          </MetricPanel>

          <MetricPanel
            indice={1}
            icon={CalendarDays}
            title="Ocupación diaria"
            description={`Promedio de ${plural(espaciosActivos.length, 'espacio activo', 'espacios activos')} · últimos ${DIAS_OCUPACION} días`}
            resumen={`Prom. ${ocupacionPromedio}\u00a0%`}
            className="lg:col-span-5"
            vacio={espaciosActivos.length === 0 ? { titulo: 'Sin espacios activos', descripcion: 'Activa espacios en Agendamiento para ver su ocupación.' } : undefined}
            hallazgo={
              diaPico && diaPico.valor > 0 && (
                <>
                  Pico de <Destacado>{diaPico.valor}&nbsp;%</Destacado> el <Destacado>{diaPico.etiqueta}</Destacado>
                  {ocupacionPromedio > 0 ? '; la línea punteada marca el promedio.' : '.'}
                </>
              )
            }
          >
            {(modo) => (
              <ColumnasSerie
                items={ocupacion}
                modo={modo}
                maximo={100}
                formatoValor={(v) => `${v}\u00a0%`}
                referencia={{ valor: ocupacionPromedio, etiqueta: `Prom. ${ocupacionPromedio}\u00a0%` }}
              />
            )}
          </MetricPanel>

          <MetricPanel
            indice={2}
            icon={DoorOpen}
            title="Espacios más solicitados"
            description="Agendamientos reservados o confirmados en el período"
            resumen={plural(totalAgendamientos, 'agendamiento')}
            className="lg:col-span-7"
            vacio={espaciosSolicitados.length === 0 ? { titulo: 'Sin agendamientos', descripcion: 'No hay agendamientos en el período elegido.' } : undefined}
            hallazgo={
              espacioLider && (
                <>
                  <Destacado>{espacioLider.etiqueta}</Destacado> recibe el <Destacado>{fmtPct(pct(espacioLider.valor, totalAgendamientos))}</Destacado>{' '}
                  de las solicitudes.
                </>
              )
            }
          >
            {(modo) => <RankingBarras items={espaciosSolicitados} modo={modo} unidad="agendamientos" />}
          </MetricPanel>

          <MetricPanel
            indice={3}
            icon={Users}
            title="Top clientes"
            description="Por valor total de oportunidades en el período"
            resumen={fmtCOP(valorClientes)}
            className="lg:col-span-5"
            vacio={valorClientes === 0 ? { titulo: 'Sin valores registrados' } : undefined}
            hallazgo={
              clienteLider && clienteLider.valor > 0 && (
                <>
                  <Destacado>{clienteLider.etiqueta}</Destacado> representa el <Destacado>{fmtPct(pct(clienteLider.valor, valorClientes))}</Destacado> del
                  valor.
                </>
              )
            }
          >
            {(modo) => <RankingBarras items={topClientes} modo={modo} total={valorClientes} formatoValor={fmtCOP} />}
          </MetricPanel>
        </div>
      )}
    </div>
  );
}

import { useCallback, useMemo, useState } from 'react';
import { BarChart3, Clock, Filter, Handshake, TrendingUp, UserCheck, UserSearch, Users, Wallet } from 'lucide-react';
import { EmptyState } from '@/components/shared/EmptyState';
import { KpiCard } from '@/components/shared/metricas/KpiCard';
import { KpiGrid } from '@/components/shared/metricas/KpiGrid';
import { MetricPanel, Destacado } from '@/components/shared/metricas/MetricPanel';
import type { RankingItem } from '@/components/shared/metricas/RankingBarras';
import { GraficaBarrasH, GraficaDonut, MiniColumnas } from '@/components/shared/metricas/GraficasMetrica';
import { FilaDetalleMetrica } from '@/components/shared/metricas/PanelLateralMetrica';
import { FILTRO_TODOS } from '@/components/shared/metricas/FiltrosMetricas';
import { RANGO_VACIO, dentroDeRango, fmtCOP, fmtDias, fmtPct, pct, plural, rangoAnterior, variacion } from '@/components/shared/metricas/formatos';
import { useData } from '@/contexts/DataContext';
import { getLocationDisplayName } from '@/data/colombiaDivipola';
import {
  ETAPAS_OPORTUNIDAD_TECH_LEAP, DIAS_SIN_MOVIMIENTO_TECH_LEAP, MODALIDADES_VINCULACION, calcularMetricasTechLeap,
} from '../data/oportunidadesData';
import { useOportunidadesTechLeap } from '../data/oportunidadesStore';
import { useVacantesTechLeap } from '../data/vacantesStore';
import { ESTADOS_VACANTE } from '../data/vacantesData';
import { usePostulacionesTechLeap } from '../data/postulacionesStore';
import { ESTADOS_POSTULACION, tiempoRespuestaCandidatoDias } from '../data/postulacionesData';
import { ESTADOS_VINCULACION } from '../data/vinculacionesData';
import { useVinculacionesTechLeap } from '../data/vinculacionesStore';
import { useCandidatosTechLeap } from '../data/candidatosStore';
import { useFechasVacanteCubierta, useTiempoRespuestaEmpresaPorOportunidad } from '../data/historialStore';
import { useDocumentosFormalizacionEnRevision } from '../data/documentosFormalizacionStore';
import { useFacturasTechLeap } from '../data/facturasTechLeapStore';
import { useRecaudosTechLeap } from '../data/recaudosTechLeapStore';
import { calcularFacturacionTechLeap } from '../data/reportesFacturacionTechLeap';
import { exportarReportesTechLeapPDF } from '../data/reportesTechLeapExport';
import {
  ESTADOS_VINCULACION_EFECTIVOS, calcularKpisReportes, crearFiltroReportes, desempenoPorCanal, pendientesPorFuncion,
  promedioDeDias, resultadosPorResponsable, tiempoCubrirVacante,
} from '../data/reportesTechLeapCalculos';
import { useFiltrosReportesTechLeap } from '../hooks/useFiltrosReportesTechLeap';
import { useNombreResponsable } from '../hooks/useNombreResponsable';
import { usePermisosSensiblesTechLeap } from '../hooks/usePermisosSensiblesTechLeap';
import { FiltrosReportesTechLeap } from '../components/reportes/FiltrosReportesTechLeap';
import { DescargasReportesTechLeap } from '../components/reportes/DescargasReportesTechLeap';
import { conjuntosExportablesReportes, type OpcionesExportacionTechLeap } from '../components/reportes/conjuntosExportablesReportes';
import { PanelDesgloseEquipo, PanelFacturacionClientes, PanelTiemposCiclo } from '../components/reportes/PanelesLateralesReportes';

type DetalleLateral = 'tiempos' | 'facturacion' | 'equipo';

/**
 * Reportes e Indicadores de Tech Leap (§5.10 de la especificación): KPIs, gráficas y paneles de
 * detalle calculados con los datos que ya existen en el módulo. Esta página solo ARMA la vista:
 * los cálculos viven en data/reportesTechLeapCalculos.ts (con pruebas), el estado de los filtros
 * en hooks/useFiltrosReportesTechLeap.ts y las piezas en components/reportes/.
 *
 * Distribución: 4 KPIs de resultado, pipeline + modalidad, proceso de selección y tres análisis
 * (tiempos, facturación, equipo) que se abren en paneles laterales. Los montos solo se muestran a
 * quien puede ver valores.
 */
export default function ReportesTechLeapPage() {
  // Dinero (valor ganado, valores del pipeline, columnas de valor en CSV/PDF) solo con permiso — §4.3.
  const permisos = usePermisosSensiblesTechLeap();
  const { valoresComerciales: puedeVerValores, valoresVinculacion: puedeVerValoresVinculacion } = permisos;

  const oportunidades = useOportunidadesTechLeap();
  const vacantes = useVacantesTechLeap();
  const postulaciones = usePostulacionesTechLeap();
  const vinculaciones = useVinculacionesTechLeap();
  const candidatos = useCandidatosTechLeap();
  // Facturas, recaudos y documentos de formalización se leen solo con su permiso: sin él no se suscribe.
  const facturas = useFacturasTechLeap(puedeVerValoresVinculacion);
  const recaudos = useRecaudosTechLeap(puedeVerValoresVinculacion);
  const documentosEnRevision = useDocumentosFormalizacionEnRevision(permisos.documentosFormalizacion);
  const fechasCubrimiento = useFechasVacanteCubierta();
  const tiempoRespuestaEmpresaPorOportunidad = useTiempoRespuestaEmpresaPorOportunidad();
  const { empresas, ciudades } = useData();
  const nombreResponsable = useNombreResponsable();

  const filtros = useFiltrosReportesTechLeap();
  const { periodo } = filtros;
  const [detalle, setDetalle] = useState<DetalleLateral | null>(null);

  const ciudadLabel = useCallback((codigo: string) => {
    const empresaConEsaCiudad = empresas.find((e) => e.ciudad === codigo);
    return getLocationDisplayName(codigo, empresaConEsaCiudad?.departamento, ciudades, empresaConEsaCiudad?.pais);
  }, [empresas, ciudades]);

  // Opciones de los desplegables derivadas de TODOS los datos (no de los ya filtrados), para que no
  // cambien mientras la persona ajusta otros filtros.
  const opciones = useMemo(() => {
    const ciudadPorEmpresa = new Map(empresas.map((e) => [e.id, e.ciudad]));
    const correos = new Set<string>();
    oportunidades.forEach((o) => { if (o.responsable) correos.add(o.responsable); });
    vacantes.forEach((v) => { if (v.responsable) correos.add(v.responsable); });
    const responsables = Array.from(correos)
      .map((r) => ({ value: r, label: nombreResponsable(r) }))
      .sort((a, b) => a.label.localeCompare(b.label));
    const codigosCiudad = new Set<string>();
    oportunidades.forEach((o) => { const c = ciudadPorEmpresa.get(o.empresaId); if (c) codigosCiudad.add(c); });
    const empresasMapa = new Map<string, string>();
    oportunidades.forEach((o) => { if (o.empresaId) empresasMapa.set(o.empresaId, o.empresaNombre); });
    vacantes.forEach((v) => { if (v.empresaId) empresasMapa.set(v.empresaId, v.empresaNombre); });
    const estados = Array.from(new Set<string>([...ETAPAS_OPORTUNIDAD_TECH_LEAP, ...ESTADOS_VACANTE, ...ESTADOS_POSTULACION, ...ESTADOS_VINCULACION])).map((e) => ({ value: e, label: e }));
    return {
      ciudadPorEmpresa,
      responsables,
      ciudades: Array.from(codigosCiudad).map((c) => ({ value: c, label: ciudadLabel(c) })),
      empresas: Array.from(empresasMapa, ([value, label]) => ({ value, label })).sort((a, b) => a.label.localeCompare(b.label)),
      estados,
    };
  }, [oportunidades, vacantes, empresas, nombreResponsable, ciudadLabel]);

  const filtrar = useMemo(
    () => crearFiltroReportes({ oportunidades, vacantes, postulaciones, vinculaciones, candidatos, ciudadPorEmpresa: opciones.ciudadPorEmpresa }, filtros.criterios, FILTRO_TODOS),
    [oportunidades, vacantes, postulaciones, vinculaciones, candidatos, opciones.ciudadPorEmpresa, filtros.criterios],
  );
  const f = useMemo(() => filtrar(periodo), [filtrar, periodo]);
  const previo = useMemo(() => {
    const rango = rangoAnterior(periodo);
    return rango ? filtrar(rango) : null;
  }, [filtrar, periodo]);

  const metricasPipeline = useMemo(() => calcularMetricasTechLeap(f.oportunidades), [f.oportunidades]);
  const kpis = useMemo(() => calcularKpisReportes(f, metricasPipeline), [f, metricasPipeline]);
  const tiempoCubrir = useMemo(() => tiempoCubrirVacante(f.vacantes, fechasCubrimiento), [f.vacantes, fechasCubrimiento]);
  const tiempoRespuestaEmpresa = useMemo(
    () => promedioDeDias(f.oportunidades.map((op) => tiempoRespuestaEmpresaPorOportunidad.get(op.id)).filter((d): d is number => d !== undefined)),
    [f.oportunidades, tiempoRespuestaEmpresaPorOportunidad],
  );
  const tiempoRespuestaCandidato = useMemo(
    () => promedioDeDias(f.postulaciones.map(tiempoRespuestaCandidatoDias).filter((d): d is number => d !== null)),
    [f.postulaciones],
  );
  // La facturación por cobrar es «lo que hay ahora»: respeta modalidad/responsable/ciudad pero no el
  // período; los ingresos sí son los del período.
  const facturacion = useMemo(() => {
    const sinPeriodo = filtrar(RANGO_VACIO);
    return calcularFacturacionTechLeap({
      facturas, recaudos, vinculaciones: sinPeriodo.vinculaciones, oportunidades: sinPeriodo.oportunidades, enPeriodo: (fecha) => dentroDeRango(fecha, periodo),
    });
  }, [facturas, recaudos, filtrar, periodo]);
  const porResponsable = useMemo(() => resultadosPorResponsable(f.oportunidades), [f.oportunidades]);
  const porCanal = useMemo(() => desempenoPorCanal(f.oportunidades), [f.oportunidades]);
  const pendientes = useMemo(() => pendientesPorFuncion({ oportunidades, vacantes, documentosEnRevision, facturas }), [oportunidades, vacantes, documentosEnRevision, facturas]);
  const totalPendientes = pendientes.reduce((a, p) => a + p.pendientes, 0);

  const opcionesExportacion: OpcionesExportacionTechLeap = {
    puedeVerValores,
    puedeVerValoresVinculacion,
    puedeVerSalario: permisos.salarioVacante,
    puedeVerDatosPersonales: permisos.datosPersonalesCandidato,
  };
  const conjuntos = conjuntosExportablesReportes({
    f, empresas, candidatos, facturas, recaudos, periodo, hayFiltros: filtros.hayFiltros, opciones: opcionesExportacion,
    nombreDe: nombreResponsable, ciudadDe: ciudadLabel,
  });

  const handleExportarPDF = () => {
    exportarReportesTechLeapPDF({
      kpis,
      cantidadGanadas: metricasPipeline.cantidadGanadas,
      cantidadPerdidas: metricasPipeline.cantidadPerdidas,
      tiempoPromedioCubrirVacante: tiempoCubrir.promedio,
      muestraTiempoCubrimiento: tiempoCubrir.muestra,
      tiempoRespuestaEmpresa,
      tiempoRespuestaCandidato,
      porEtapa: metricasPipeline.porEtapa,
      resultadosPorResponsable: porResponsable,
      desempenoPorCanal: porCanal,
      facturacion,
      mostrarValoresVinculacion: puedeVerValoresVinculacion,
      mostrarValores: puedeVerValores,
      filtros: {
        fechaDesde: periodo.desde,
        fechaHasta: periodo.hasta,
        modalidad: filtros.modalidad === FILTRO_TODOS ? 'Todas' : filtros.modalidad,
        responsable: filtros.responsable === FILTRO_TODOS ? 'Todos' : nombreResponsable(filtros.responsable),
        ciudad: filtros.ciudad === FILTRO_TODOS ? 'Todas' : ciudadLabel(filtros.ciudad),
      },
    });
  };

  const sinDatos = oportunidades.length === 0 && vacantes.length === 0 && postulaciones.length === 0 && vinculaciones.length === 0;
  if (sinDatos) {
    return (
      <EmptyState
        icon={<BarChart3 />}
        title="Todavía no hay datos de Tech Leap"
        description="Los reportes se generan automáticamente a medida que se registran oportunidades, vacantes, candidatos y vinculaciones."
        className="min-h-[360px] rounded-xl"
      />
    );
  }

  const varDe = (actual: number, anterior: number | undefined) => (anterior === undefined ? undefined : { porcentaje: variacion(actual, anterior) });
  const pipeline: RankingItem[] = ETAPAS_OPORTUNIDAD_TECH_LEAP.map((etapa) => ({ etiqueta: etapa, valor: metricasPipeline.porEtapa[etapa]?.cantidad || 0 }));
  const embudoSeleccion: RankingItem[] = [
    { etiqueta: 'Presentados a empresa', valor: kpis.candidatosPresentados },
    { etiqueta: 'Entrevistados', valor: kpis.entrevistasRealizadas },
    { etiqueta: 'En prueba técnica', valor: kpis.pruebasTecnicas },
    { etiqueta: 'Seleccionados', valor: kpis.candidatosSeleccionados },
    { etiqueta: 'Vinculados', valor: kpis.candidatosVinculados },
  ];
  const porModalidad: RankingItem[] = MODALIDADES_VINCULACION.map((m) => ({ etiqueta: m, valor: f.vinculaciones.filter((v) => v.modalidad === m).length }));
  const etapaLider = pipeline.filter((e) => e.valor > 0).sort((a, b) => b.valor - a.valor)[0];
  const modalidadLider = [...porModalidad].sort((a, b) => b.valor - a.valor)[0];
  const tiempos = [
    { etiqueta: 'Tiempo para cubrir una vacante', valor: tiempoCubrir.promedio, muestra: tiempoCubrir.muestra, unidad: 'vacante' },
    { etiqueta: 'Respuesta de la empresa', valor: tiempoRespuestaEmpresa.promedio, muestra: tiempoRespuestaEmpresa.muestra, unidad: 'oportunidad' },
    { etiqueta: 'Respuesta del candidato', valor: tiempoRespuestaCandidato.promedio, muestra: tiempoRespuestaCandidato.muestra, unidad: 'postulación' },
  ];

  const hallazgoTiempos = kpis.procesosSinMovimiento > 0
    ? <><Destacado>{plural(kpis.procesosSinMovimiento, 'proceso')}</Destacado> sin movimiento en {DIAS_SIN_MOVIMIENTO_TECH_LEAP}+ días.</>
    : 'Ningún proceso activo lleva más de una semana quieto.';
  const hallazgoFacturacion = facturacion.facturasConNovedad > 0
    ? <><Destacado>{plural(facturacion.facturasConNovedad, 'factura')}</Destacado> con novedad por resolver.</>
    : facturacion.empresasConVinculacion > 0
      ? <><Destacado>{fmtPct(pct(facturacion.empresasRecurrentes, facturacion.empresasConVinculacion))}</Destacado> de las empresas con vinculaciones ya repitió.</>
      : 'Sin novedades de facturación.';
  const hallazgoEquipo = totalPendientes > 0
    ? <>Hay <Destacado>{plural(totalPendientes, 'pendiente')}</Destacado> repartidos entre las funciones del área.</>
    : 'Todas las funciones del área están al día.';
  const cerrarDetalle = (abierto: boolean) => { if (!abierto) setDetalle(null); };

  return (
    <div className="flex min-w-fit flex-col gap-4">
      <FiltrosReportesTechLeap
        filtros={filtros}
        totalOportunidades={f.oportunidades.length}
        responsables={opciones.responsables}
        ciudades={opciones.ciudades}
        empresas={opciones.empresas}
        estados={opciones.estados}
        acciones={<DescargasReportesTechLeap conjuntos={conjuntos} onExportarPDF={handleExportarPDF} />}
      />

      <KpiGrid>
        <KpiCard
          indice={0}
          icon={Handshake}
          label="Oportunidades"
          value={kpis.oportunidadesGeneradas}
          variacion={varDe(kpis.oportunidadesGeneradas, previo?.oportunidades.length)}
          contexto={`${plural(metricasPipeline.cantidadGanadas, 'ganada')} · ${plural(metricasPipeline.cantidadPerdidas, 'perdida')} · ${plural(kpis.empresasContactadas, 'empresa')}`}
        />
        <KpiCard
          indice={1}
          icon={UserSearch}
          label="Vacantes activas"
          value={kpis.vacantesActivas}
          contexto={`De ${f.vacantes.length} en el período · ${plural(kpis.candidatosPresentados, 'candidato presentado', 'candidatos presentados')}`}
        />
        <KpiCard
          indice={2}
          icon={UserCheck}
          label="Vinculaciones efectivas"
          value={kpis.vinculacionesEfectivas}
          variacion={previo ? varDe(kpis.vinculacionesEfectivas, previo.vinculaciones.filter((v) => ESTADOS_VINCULACION_EFECTIVOS.has(v.estado)).length) : undefined}
          contexto="Vinculado o Finalizado"
        />
        <KpiCard
          indice={3}
          icon={TrendingUp}
          label="Conversión"
          value={kpis.tasaConversion}
          formato={fmtPct}
          progreso={{ porcentaje: kpis.tasaConversion, etiqueta: `${kpis.ganadasConVinculacion} de ${plural(metricasPipeline.cantidadGanadas, 'ganada')}` }}
        />
      </KpiGrid>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        <MetricPanel
          indice={0}
          icon={Filter}
          title="Pipeline de oportunidades"
          description="Cantidad por etapa, en orden de avance"
          resumen={plural(f.oportunidades.length, 'oportunidad', 'oportunidades')}
          className="lg:col-span-7"
          vacio={f.oportunidades.length === 0 ? { titulo: 'Sin oportunidades', descripcion: 'No hay oportunidades con los filtros actuales.' } : undefined}
          hallazgo={etapaLider && <><Destacado>{etapaLider.etiqueta}</Destacado> concentra el <Destacado>{fmtPct(pct(etapaLider.valor, f.oportunidades.length))}</Destacado> de las oportunidades.</>}
        >
          {(modo) => <GraficaBarrasH datos={pipeline} modo={modo} nombreValor="Oportunidades" anchoEtiqueta={170} altoFila={34} />}
        </MetricPanel>

        <MetricPanel
          indice={1}
          icon={UserCheck}
          title="Vinculaciones por modalidad"
          description="Aprendiz SENA / Talent Pool / Staffing"
          resumen={plural(f.vinculaciones.length, 'vinculación', 'vinculaciones')}
          className="lg:col-span-5"
          vacio={f.vinculaciones.length === 0 ? { titulo: 'Sin vinculaciones', descripcion: 'No hay vinculaciones con los filtros actuales.' } : undefined}
          hallazgo={modalidadLider && modalidadLider.valor > 0 && <><Destacado>{modalidadLider.etiqueta}</Destacado> es la modalidad principal: <Destacado>{fmtPct(pct(modalidadLider.valor, f.vinculaciones.length))}</Destacado>.</>}
        >
          {(modo) => <GraficaDonut datos={porModalidad} modo={modo} etiquetaTotal="vinculaciones" />}
        </MetricPanel>

        <MetricPanel
          indice={2}
          icon={UserSearch}
          title="Proceso de selección"
          description="Candidatos que llegaron a cada etapa (según su historial), sobre los presentados"
          resumen={plural(f.postulaciones.length, 'postulación', 'postulaciones')}
          className="lg:col-span-7"
          vacio={f.postulaciones.length === 0 ? { titulo: 'Sin postulaciones', descripcion: 'No hay candidatos postulados con los filtros actuales.' } : undefined}
          hallazgo={
            kpis.entrevistasRealizadas > 0 ? (
              <>
                <Destacado>{plural(kpis.entrevistasRealizadas, 'entrevista realizada', 'entrevistas realizadas')}</Destacado> y{' '}
                <Destacado>{plural(kpis.candidatosSeleccionados, 'candidato seleccionado', 'candidatos seleccionados')}</Destacado>
                {kpis.candidatosPresentados > 0 && <> ({fmtPct(pct(kpis.candidatosSeleccionados, kpis.candidatosPresentados))} de los presentados)</>}.
              </>
            ) : 'Todavía no hay entrevistas registradas en el período.'
          }
        >
          {(modo) => <GraficaBarrasH datos={embudoSeleccion} modo={modo} nombreValor="Candidatos" anchoEtiqueta={130} />}
        </MetricPanel>

        <section
          aria-label="Análisis detallado"
          className="flex min-w-0 flex-col rounded-xl border border-border bg-card lg:col-span-5 animate-in fade-in-0 slide-in-from-bottom-2 fill-mode-backwards motion-reduce:animate-none"
          style={{ animationDelay: '330ms', animationDuration: '500ms' }}
        >
          <header className="px-5 pb-1 pt-4">
            <h2 className="text-sm font-semibold tracking-tight text-foreground">Análisis detallado</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">Se abre en un panel lateral</p>
          </header>
          <div className="flex flex-1 flex-col justify-around gap-1 px-2 pb-3 pt-1">
            <FilaDetalleMetrica
              icon={Clock}
              title="Tiempos de ciclo"
              resumen={tiempoCubrir.promedio !== null ? `Cubrir una vacante: ${fmtDias(tiempoCubrir.promedio)}` : 'Sin datos suficientes'}
              visual={<MiniColumnas valores={tiempos.map((t) => t.valor ?? 0)} etiquetas={tiempos.map((t) => t.etiqueta)} />}
              onClick={() => setDetalle('tiempos')}
            />
            <FilaDetalleMetrica
              icon={Wallet}
              title="Facturación y clientes"
              resumen={puedeVerValoresVinculacion ? `${fmtCOP(facturacion.valorPorCobrar)} por cobrar` : plural(facturacion.clientesActivos, 'cliente activo', 'clientes activos')}
              visual={puedeVerValoresVinculacion ? <MiniColumnas valores={facturacion.ingresosPorModalidad.map((m) => m.valor)} etiquetas={facturacion.ingresosPorModalidad.map((m) => m.modalidad)} /> : undefined}
              onClick={() => setDetalle('facturacion')}
            />
            <FilaDetalleMetrica
              icon={Users}
              title="Desglose del equipo"
              resumen={totalPendientes > 0 ? plural(totalPendientes, 'pendiente') : 'Todo al día'}
              visual={<MiniColumnas valores={pendientes.map((p) => p.pendientes)} etiquetas={pendientes.map((p) => p.funcion)} />}
              onClick={() => setDetalle('equipo')}
            />
          </div>
        </section>
      </div>

      <PanelTiemposCiclo open={detalle === 'tiempos'} onOpenChange={cerrarDetalle} hallazgo={hallazgoTiempos} tiempos={tiempos} />
      <PanelFacturacionClientes open={detalle === 'facturacion'} onOpenChange={cerrarDetalle} hallazgo={hallazgoFacturacion} facturacion={facturacion} puedeVerValores={puedeVerValoresVinculacion} />
      <PanelDesgloseEquipo
        open={detalle === 'equipo'}
        onOpenChange={cerrarDetalle}
        hallazgo={hallazgoEquipo}
        porResponsable={porResponsable}
        porCanal={porCanal}
        pendientes={pendientes}
        totalPendientes={totalPendientes}
        puedeVerValores={puedeVerValores}
        nombreResponsable={nombreResponsable}
      />
    </div>
  );
}

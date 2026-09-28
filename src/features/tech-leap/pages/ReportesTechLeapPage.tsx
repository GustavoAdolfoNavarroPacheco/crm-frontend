import { useMemo, useState } from 'react';
import {
  BarChart3, Check, ChevronDown, ClipboardList, Clock, Download, FileDown, Filter, Handshake, Radar, TrendingUp, UserCheck,
  UserSearch, Users,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { EmptyState } from '@/components/shared/EmptyState';
import { KpiCard } from '@/components/shared/metricas/KpiCard';
import { KpiGrid } from '@/components/shared/metricas/KpiGrid';
import { MetricPanel, Destacado } from '@/components/shared/metricas/MetricPanel';
import { RankingBarras, type RankingItem } from '@/components/shared/metricas/RankingBarras';
import { PestanasMetrica } from '@/components/shared/metricas/PestanasMetrica';
import { TablaMetrica } from '@/components/shared/metricas/TablaMetrica';
import { FiltrosMetricas, FILTRO_TODOS } from '@/components/shared/metricas/FiltrosMetricas';
import {
  RANGO_VACIO, dentroDeRango, fmtCOP, fmtDias, fmtPct, pct, plural, promedio, rangoAnterior, variacion, type RangoFechas,
} from '@/components/shared/metricas/formatos';
import { useData } from '@/contexts/DataContext';
import { getLocationDisplayName } from '@/data/colombiaDivipola';
import {
  ETAPAS_OPORTUNIDAD_TECH_LEAP,
  ETAPAS_OPORTUNIDAD_ACTIVAS,
  DIAS_SIN_MOVIMIENTO_TECH_LEAP,
  ModalidadVinculacion,
  MODALIDADES_VINCULACION,
  calcularMetricasTechLeap,
} from '../data/oportunidadesData';
import { useOportunidadesTechLeap, exportarOportunidadesTechLeapCSV } from '../data/oportunidadesStore';
import { useVacantesTechLeap } from '../data/vacantesStore';
import { ESTADOS_VACANTE_ACTIVOS } from '../data/vacantesData';
import { usePostulacionesTechLeap } from '../data/postulacionesStore';
import { resumirEmbudoSeleccion, tiempoRespuestaCandidatoDias } from '../data/postulacionesData';
import { useVinculacionesTechLeap, exportarVinculacionesTechLeapCSV } from '../data/vinculacionesStore';
import { useFechasVacanteCubierta, useTiempoRespuestaEmpresaPorOportunidad } from '../data/historialStore';
import { exportarReportesTechLeapPDF } from '../data/reportesTechLeapExport';
import { useDocumentosFormalizacionEnRevision } from '../data/documentosFormalizacionStore';
import { AREA_APROBADORA_POR_TIPO } from '../data/documentosFormalizacionData';
import { useFacturasTechLeap } from '../data/facturasTechLeapStore';
import { FuncionTechLeap, FUNCIONES_TECH_LEAP, puedeVerValoresComercialesTechLeap, puedeVerValoresVinculacionTechLeap } from '@/lib/permissions';
import { useAuth } from '@/contexts/AuthContext';

const DIAS_SIN_MOVIMIENTO = DIAS_SIN_MOVIMIENTO_TECH_LEAP;
const ESTADOS_VINCULACION_EFECTIVOS = new Set(['Vinculado', 'Finalizado']);

type PestanaDesglose = 'responsable' | 'canal' | 'pendientes';

function diasDesde(fechaIso: string): number {
  return Math.floor((Date.now() - new Date(fechaIso).getTime()) / (24 * 60 * 60 * 1000));
}

const redondearProm = (dias: number[]) => {
  const p = promedio(dias);
  return p === null ? null : Math.round(p);
};

/**
 * Reportes e Indicadores de Tech Leap (§5.10 de la especificación). Cubre los KPIs y gráficas
 * que se pueden calcular con los datos que YA existen en el módulo (Oportunidades, Vacantes,
 * Postulaciones, Vinculaciones, Empresas): resultados por responsable, desempeño por canal,
 * tiempo para cubrir vacante (historial de estados de Vacante), tiempo de respuesta de la
 * empresa (Perfiles enviados → siguiente etapa) y del candidato (Presentado → En entrevista) —
 * ambas definiciones confirmadas con el área — más filtros de período/modalidad/responsable/
 * ciudad (§8.3) y exportación CSV + PDF ejecutivo (§8.4). Deliberadamente NO incluye
 * "facturación pendiente": el módulo de Facturación propio (§6.3) todavía no expone agregados.
 *
 * Distribución (rediseño de Métricas): 4 KPIs de resultado, pipeline + modalidad, tiempos de
 * ciclo agrupados en un panel propio y el desglose por responsable/canal/pendientes en UN panel
 * con pestañas (antes era un dock flotante al pie de la pantalla).
 */
export default function ReportesTechLeapPage() {
  const oportunidades = useOportunidadesTechLeap();
  const vacantes = useVacantesTechLeap();
  const postulaciones = usePostulacionesTechLeap();
  const vinculaciones = useVinculacionesTechLeap();
  const fechasCubrimiento = useFechasVacanteCubierta();
  const tiempoRespuestaEmpresaPorOportunidad = useTiempoRespuestaEmpresaPorOportunidad();
  const documentosEnRevision = useDocumentosFormalizacionEnRevision();
  const facturas = useFacturasTechLeap();
  const { empresas, allowedUsers, ciudades } = useData();
  const { currentUser, roles } = useAuth();
  const miFuncion = allowedUsers.find((u) => u.email.toLowerCase() === (currentUser?.email || '').toLowerCase())?.funcionTechLeap;
  // Dinero (valor ganado, valores del pipeline, columnas de valor en CSV/PDF) solo con permiso — §4.3.
  const puedeVerValores = puedeVerValoresComercialesTechLeap(roles, miFuncion);
  const puedeVerValoresVinculacion = puedeVerValoresVinculacionTechLeap(roles, miFuncion);

  const [periodo, setPeriodo] = useState<RangoFechas>(RANGO_VACIO);
  const [modalidadFiltro, setModalidadFiltro] = useState<string>(FILTRO_TODOS);
  const [responsableFiltro, setResponsableFiltro] = useState<string>(FILTRO_TODOS);
  const [ciudadFiltro, setCiudadFiltro] = useState<string>(FILTRO_TODOS);
  const [pestana, setPestana] = useState<PestanaDesglose>('responsable');

  const vacantesPorId = useMemo(() => new Map(vacantes.map((v) => [v.id, v])), [vacantes]);
  const empresasPorId = useMemo(() => new Map(empresas.map((e) => [e.id, e])), [empresas]);
  const nombrePorEmail = useMemo(() => new Map(allowedUsers.map((u) => [u.email, u.nombre || u.email])), [allowedUsers]);

  // Opciones de Responsable/Ciudad derivadas de TODOS los datos del módulo (no de los ya
  // filtrados) para que no cambien mientras el usuario ajusta otros filtros.
  const responsablesDisponibles = useMemo(() => {
    const set = new Set<string>();
    oportunidades.forEach((op) => { if (op.responsable) set.add(op.responsable); });
    vacantes.forEach((v) => { if (v.responsable) set.add(v.responsable); });
    return Array.from(set).sort((a, b) => (nombrePorEmail.get(a) || a).localeCompare(nombrePorEmail.get(b) || b));
  }, [oportunidades, vacantes, nombrePorEmail]);

  const ciudadesDisponibles = useMemo(() => {
    const set = new Set<string>();
    oportunidades.forEach((op) => { const c = empresasPorId.get(op.empresaId)?.ciudad; if (c) set.add(c); });
    return Array.from(set);
  }, [oportunidades, empresasPorId]);

  const ciudadLabel = (ciudadCodigo: string) => {
    const empresaConEsaCiudad = empresas.find((e) => e.ciudad === ciudadCodigo);
    return getLocationDisplayName(ciudadCodigo, empresaConEsaCiudad?.departamento, ciudades, empresaConEsaCiudad?.pais);
  };

  // Todas las entidades filtradas para un rango dado (el del período elegido o el anterior, para
  // la variación de los KPIs). Ciudad y Responsable de Postulaciones/Vinculaciones se resuelven
  // vía su Vacante (ninguna tiene esos campos propios), salvo la empresa de Vinculación, que sí
  // trae `empresaId` propio y se usa ese por si difiere del de la vacante.
  const filtrar = useMemo(() => {
    const coincideCiudad = (empresaId: string | undefined) =>
      ciudadFiltro === FILTRO_TODOS || (empresaId ? empresasPorId.get(empresaId)?.ciudad === ciudadFiltro : false);
    const coincideModalidad = (m: string | undefined) => modalidadFiltro === FILTRO_TODOS || m === modalidadFiltro;
    const coincideResponsable = (r: string | undefined) => responsableFiltro === FILTRO_TODOS || r === responsableFiltro;

    return (rango: RangoFechas) => ({
      oportunidades: oportunidades.filter((op) =>
        coincideModalidad(op.modalidad) && coincideResponsable(op.responsable) && coincideCiudad(op.empresaId) && dentroDeRango(op.createdAt, rango)),
      vacantes: vacantes.filter((v) =>
        coincideModalidad(v.tipoVinculacion) && coincideResponsable(v.responsable) && coincideCiudad(v.empresaId) && dentroDeRango(v.createdAt, rango)),
      postulaciones: postulaciones.filter((p) => {
        const vacante = vacantesPorId.get(p.vacanteId);
        return coincideModalidad(vacante?.tipoVinculacion) && coincideResponsable(vacante?.responsable)
          && coincideCiudad(vacante?.empresaId) && dentroDeRango(p.fechaPostulacion, rango);
      }),
      vinculaciones: vinculaciones.filter((v) =>
        coincideModalidad(v.modalidad) && coincideResponsable(vacantesPorId.get(v.vacanteId)?.responsable)
        && coincideCiudad(v.empresaId) && dentroDeRango(v.createdAt, rango)),
    });
  }, [oportunidades, vacantes, postulaciones, vinculaciones, vacantesPorId, empresasPorId, modalidadFiltro, responsableFiltro, ciudadFiltro]);

  const f = useMemo(() => filtrar(periodo), [filtrar, periodo]);
  const previo = useMemo(() => {
    const rango = rangoAnterior(periodo);
    return rango ? filtrar(rango) : null;
  }, [filtrar, periodo]);

  // Tiempo promedio para cubrir una vacante (§8.2): de las vacantes filtradas ya "Cubierta",
  // cuánto pasó entre su creación y la primera vez que llegó a ese estado. Las que no tienen
  // evento de historial (anteriores al mecanismo o migradas) se excluyen, no cuentan como 0.
  const tiempoCubrirVacante = useMemo(() => {
    const dias: number[] = [];
    f.vacantes.forEach((v) => {
      if (v.estado !== 'Cubierta') return;
      const fechaCubierta = fechasCubrimiento.get(v.id);
      if (!fechaCubierta) return;
      const dif = (fechaCubierta.getTime() - new Date(v.createdAt).getTime()) / (24 * 60 * 60 * 1000);
      if (dif >= 0) dias.push(dif);
    });
    return { promedio: redondearProm(dias), muestra: dias.length };
  }, [f.vacantes, fechasCubrimiento]);

  const tiempoRespuestaEmpresa = useMemo(() => {
    const dias = f.oportunidades.map((op) => tiempoRespuestaEmpresaPorOportunidad.get(op.id)).filter((d): d is number => d !== undefined);
    return { promedio: redondearProm(dias), muestra: dias.length };
  }, [f.oportunidades, tiempoRespuestaEmpresaPorOportunidad]);

  const tiempoRespuestaCandidato = useMemo(() => {
    const dias = f.postulaciones.map(tiempoRespuestaCandidatoDias).filter((d): d is number => d !== null);
    return { promedio: redondearProm(dias), muestra: dias.length };
  }, [f.postulaciones]);

  const metricasPipeline = useMemo(() => calcularMetricasTechLeap(f.oportunidades), [f.oportunidades]);

  const kpis = useMemo(() => {
    // "Empresas contactadas" = empresas distintas con al menos una Oportunidad con estado Tech
    // Leap asignado (ese estado vive en la Oportunidad, no en Empresa — ver §13).
    const empresasContactadas = new Set(f.oportunidades.filter((op) => !!op.estadoTechLeap).map((op) => op.empresaId)).size;
    const vinculacionesEfectivas = f.vinculaciones.filter((v) => ESTADOS_VINCULACION_EFECTIVOS.has(v.estado)).length;
    // % de oportunidades GANADAS que ya tienen al menos una vinculación efectiva — no
    // "vinculaciones ÷ ganadas", que podía superar el 100 % (una ganada genera varias vacantes).
    const idsGanadas = new Set(f.oportunidades.filter((op) => op.etapa === 'Ganada').map((op) => op.id));
    const idsGanadasConVinculacion = new Set(
      f.vinculaciones.filter((v) => ESTADOS_VINCULACION_EFECTIVOS.has(v.estado) && idsGanadas.has(v.oportunidadId)).map((v) => v.oportunidadId),
    );
    const tasaConversion = metricasPipeline.cantidadGanadas > 0 ? Math.round((idsGanadasConVinculacion.size / metricasPipeline.cantidadGanadas) * 100) : 0;
    const opSinMovimiento = f.oportunidades.filter((op) => ETAPAS_OPORTUNIDAD_ACTIVAS.has(op.etapa) && diasDesde(op.updatedAt || op.createdAt) >= DIAS_SIN_MOVIMIENTO).length;
    const vacSinMovimiento = f.vacantes.filter((v) => ESTADOS_VACANTE_ACTIVOS.has(v.estado) && diasDesde(v.updatedAt || v.createdAt) >= DIAS_SIN_MOVIMIENTO).length;
    // Proceso de selección contado por historial: quien pasó por una etapa sigue contando aunque
    // después haya salido del proceso (entrevistado y luego no seleccionado, etc.).
    const embudo = resumirEmbudoSeleccion(f.postulaciones);

    return {
      empresasContactadas,
      oportunidadesGeneradas: f.oportunidades.length,
      vacantesActivas: f.vacantes.filter((v) => ESTADOS_VACANTE_ACTIVOS.has(v.estado)).length,
      candidatosPresentados: embudo.presentados,
      entrevistasRealizadas: embudo.entrevistados,
      pruebasTecnicas: embudo.enPruebaTecnica,
      candidatosSeleccionados: embudo.seleccionados,
      candidatosVinculados: embudo.vinculados,
      vinculacionesEfectivas,
      tasaConversion,
      procesosSinMovimiento: opSinMovimiento + vacSinMovimiento,
      ganadasConVinculacion: idsGanadasConVinculacion.size,
    };
  }, [f, metricasPipeline]);

  // Embudo de selección, en orden de avance (Presentados → Vinculados).
  const embudoSeleccion: RankingItem[] = [
    { etiqueta: 'Presentados a empresa', valor: kpis.candidatosPresentados },
    { etiqueta: 'Entrevistados', valor: kpis.entrevistasRealizadas },
    { etiqueta: 'En prueba técnica', valor: kpis.pruebasTecnicas },
    { etiqueta: 'Seleccionados', valor: kpis.candidatosSeleccionados },
    { etiqueta: 'Vinculados', valor: kpis.candidatosVinculados },
  ];

  const pipeline: RankingItem[] = ETAPAS_OPORTUNIDAD_TECH_LEAP.map((etapa) => ({
    etiqueta: etapa,
    valor: metricasPipeline.porEtapa[etapa]?.cantidad || 0,
  }));

  const porModalidad: RankingItem[] = MODALIDADES_VINCULACION.map((m) => ({
    etiqueta: m,
    valor: f.vinculaciones.filter((v) => v.modalidad === m).length,
  }));

  // "Resultados por responsable" (§8.2): sobre Oportunidades, que es donde vive `responsable`.
  const resultadosPorResponsable = useMemo(() => {
    const mapa = new Map<string, { responsable: string; total: number; ganadas: number; perdidas: number; valorGanado: number }>();
    f.oportunidades.forEach((op) => {
      const key = op.responsable || 'Sin asignar';
      const entry = mapa.get(key) ?? { responsable: key, total: 0, ganadas: 0, perdidas: 0, valorGanado: 0 };
      entry.total += 1;
      if (op.etapa === 'Ganada') { entry.ganadas += 1; entry.valorGanado += op.valorEstimado || 0; }
      if (op.etapa === 'Perdida') entry.perdidas += 1;
      mapa.set(key, entry);
    });
    return Array.from(mapa.values()).sort((a, b) => b.total - a.total);
  }, [f.oportunidades]);

  // "Desempeño por canal de prospección" (§8.2): sin canal registrado cae en "Sin especificar".
  const desempenoPorCanal = useMemo(() => {
    const mapa = new Map<string, { canal: string; total: number; ganadas: number }>();
    f.oportunidades.forEach((op) => {
      const key = op.canalProspeccion || 'Sin especificar';
      const entry = mapa.get(key) ?? { canal: key, total: 0, ganadas: 0 };
      entry.total += 1;
      if (op.etapa === 'Ganada') entry.ganadas += 1;
      mapa.set(key, entry);
    });
    return Array.from(mapa.values()).sort((a, b) => b.total - a.total);
  }, [f.oportunidades]);

  // "Pendientes por Función" (§13.3): qué le falta a cada función AHORA MISMO — a propósito NO
  // respeta los filtros (filtrar por fecha ocultaría trabajo pendiente real). Comercial =
  // oportunidades activas sin movimiento; Operativo = vacantes activas sin movimiento;
  // Administrativa/Jurídica y Líderes = documentos "En revisión" que les toca aprobar;
  // Financiera = facturas que requieren gestión.
  const pendientesPorFuncion = useMemo(() => {
    const oportunidadesSinMovimiento = oportunidades.filter(
      (op) => ETAPAS_OPORTUNIDAD_ACTIVAS.has(op.etapa) && diasDesde(op.updatedAt || op.createdAt) >= DIAS_SIN_MOVIMIENTO,
    ).length;
    const vacantesSinMovimiento = vacantes.filter(
      (v) => ESTADOS_VACANTE_ACTIVOS.has(v.estado) && diasDesde(v.updatedAt || v.createdAt) >= DIAS_SIN_MOVIMIENTO,
    ).length;
    const documentosPorFuncion = new Map<FuncionTechLeap, number>();
    documentosEnRevision.forEach((d) => {
      const funcion = AREA_APROBADORA_POR_TIPO[d.tipo];
      documentosPorFuncion.set(funcion, (documentosPorFuncion.get(funcion) || 0) + 1);
    });
    const facturasPendientes = facturas.filter(
      (fa) => fa.estado === 'Pendiente de habilitación' || fa.estado === 'Pendiente de facturar' || fa.estado === 'Con novedad',
    ).length;
    const docsAdmin = documentosPorFuncion.get('Administrativa/Jurídica') || 0;
    const docsLideres = documentosPorFuncion.get('Líderes') || 0;

    const detalle: Record<FuncionTechLeap, { pendientes: number; detalle: string }> = {
      Comercial: { pendientes: oportunidadesSinMovimiento, detalle: `Oportunidades sin movimiento en ${DIAS_SIN_MOVIMIENTO}+ días` },
      Operativo: { pendientes: vacantesSinMovimiento, detalle: `Vacantes sin movimiento en ${DIAS_SIN_MOVIMIENTO}+ días` },
      'Administrativa/Jurídica': { pendientes: docsAdmin, detalle: 'Documentos esperando su aprobación' },
      Financiera: { pendientes: facturasPendientes, detalle: 'Facturas por gestionar' },
      Líderes: { pendientes: docsLideres, detalle: 'Documentos tipo "Otro" esperando aprobación' },
    };
    return FUNCIONES_TECH_LEAP.map((funcion) => ({ funcion, ...detalle[funcion] }));
  }, [oportunidades, vacantes, documentosEnRevision, facturas]);

  const totalPendientes = pendientesPorFuncion.reduce((a, p) => a + p.pendientes, 0);
  const sinDatos = oportunidades.length === 0 && vacantes.length === 0 && postulaciones.length === 0 && vinculaciones.length === 0;

  const handleExportarPDF = () => {
    exportarReportesTechLeapPDF({
      kpis,
      cantidadGanadas: metricasPipeline.cantidadGanadas,
      cantidadPerdidas: metricasPipeline.cantidadPerdidas,
      tiempoPromedioCubrirVacante: tiempoCubrirVacante.promedio,
      muestraTiempoCubrimiento: tiempoCubrirVacante.muestra,
      tiempoRespuestaEmpresa,
      tiempoRespuestaCandidato,
      porEtapa: metricasPipeline.porEtapa,
      resultadosPorResponsable,
      desempenoPorCanal,
      mostrarValores: puedeVerValores,
      filtros: {
        fechaDesde: periodo.desde,
        fechaHasta: periodo.hasta,
        modalidad: modalidadFiltro === FILTRO_TODOS ? 'Todas' : modalidadFiltro,
        responsable: responsableFiltro === FILTRO_TODOS ? 'Todos' : (nombrePorEmail.get(responsableFiltro) || responsableFiltro),
        ciudad: ciudadFiltro === FILTRO_TODOS ? 'Todas' : ciudadLabel(ciudadFiltro),
      },
    });
  };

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

  const varDe = (actual: number, anterior: number | undefined) =>
    anterior === undefined ? undefined : { porcentaje: variacion(actual, anterior) };
  const etapaLider = pipeline.filter((e) => e.valor > 0).sort((a, b) => b.valor - a.valor)[0];
  const modalidadLider = [...porModalidad].sort((a, b) => b.valor - a.valor)[0];
  const nombreResponsable = (r: string) => nombrePorEmail.get(r) || r;

  const tiempos = [
    { etiqueta: 'Tiempo para cubrir una vacante', valor: tiempoCubrirVacante.promedio, muestra: tiempoCubrirVacante.muestra, unidad: 'vacante' },
    { etiqueta: 'Respuesta de la empresa', valor: tiempoRespuestaEmpresa.promedio, muestra: tiempoRespuestaEmpresa.muestra, unidad: 'oportunidad' },
    { etiqueta: 'Respuesta del candidato', valor: tiempoRespuestaCandidato.promedio, muestra: tiempoRespuestaCandidato.muestra, unidad: 'postulación' },
  ];

  return (
    <div className="flex min-w-fit flex-col gap-4">
      <FiltrosMetricas
        periodo={{ valor: periodo, onChange: setPeriodo }}
        resumen={plural(f.oportunidades.length, 'oportunidad', 'oportunidades')}
        filtros={[
          {
            id: 'modalidad',
            label: 'Modalidad',
            valor: modalidadFiltro,
            todos: 'Todas las modalidades',
            opciones: MODALIDADES_VINCULACION.map((m: ModalidadVinculacion) => ({ value: m, label: m })),
            onChange: setModalidadFiltro,
          },
          {
            id: 'responsable',
            label: 'Responsable',
            valor: responsableFiltro,
            todos: 'Todos los responsables',
            opciones: responsablesDisponibles.map((r) => ({ value: r, label: nombreResponsable(r) })),
            onChange: setResponsableFiltro,
          },
          {
            id: 'ciudad',
            label: 'Ciudad',
            valor: ciudadFiltro,
            todos: 'Todas las ciudades',
            opciones: ciudadesDisponibles.map((c) => ({ value: c, label: ciudadLabel(c) })),
            onChange: setCiudadFiltro,
          },
        ]}
        acciones={
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" className="h-9 gap-1.5 bg-card px-3 text-xs">
                <Download className="!size-3.5" />
                Descargas
                <ChevronDown className="!size-3.5 opacity-60" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52">
              <DropdownMenuItem disabled={f.oportunidades.length === 0} onSelect={() => exportarOportunidadesTechLeapCSV(f.oportunidades, puedeVerValores)}>
                <Download className="mr-2 h-4 w-4" /> Oportunidades (CSV)
              </DropdownMenuItem>
              <DropdownMenuItem disabled={f.vinculaciones.length === 0} onSelect={() => exportarVinculacionesTechLeapCSV(f.vinculaciones, puedeVerValoresVinculacion)}>
                <Download className="mr-2 h-4 w-4" /> Vinculaciones (CSV)
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={handleExportarPDF}>
                <FileDown className="mr-2 h-4 w-4" /> PDF ejecutivo
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        }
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
          variacion={
            previo ? varDe(kpis.vinculacionesEfectivas, previo.vinculaciones.filter((v) => ESTADOS_VINCULACION_EFECTIVOS.has(v.estado)).length) : undefined
          }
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
          hallazgo={
            etapaLider && (
              <>
                <Destacado>{etapaLider.etiqueta}</Destacado> concentra el <Destacado>{fmtPct(pct(etapaLider.valor, f.oportunidades.length))}</Destacado>{' '}
                de las oportunidades.
              </>
            )
          }
        >
          {(modo) => <RankingBarras items={pipeline} modo={modo} ordenar={false} maxFilas={pipeline.length} unidad="oportunidades" />}
        </MetricPanel>

        <MetricPanel
          indice={1}
          icon={UserSearch}
          title="Proceso de selección"
          description="Candidatos que llegaron a cada etapa (según su historial), sobre los presentados"
          resumen={plural(f.postulaciones.length, 'postulación', 'postulaciones')}
          className="lg:col-span-5"
          vacio={f.postulaciones.length === 0 ? { titulo: 'Sin postulaciones', descripcion: 'No hay candidatos postulados con los filtros actuales.' } : undefined}
          hallazgo={
            kpis.entrevistasRealizadas > 0 ? (
              <>
                <Destacado>{plural(kpis.entrevistasRealizadas, 'entrevista realizada', 'entrevistas realizadas')}</Destacado> y{' '}
                <Destacado>{plural(kpis.candidatosSeleccionados, 'candidato seleccionado', 'candidatos seleccionados')}</Destacado>
                {kpis.candidatosPresentados > 0 && <> ({fmtPct(pct(kpis.candidatosSeleccionados, kpis.candidatosPresentados))} de los presentados)</>}.
              </>
            ) : (
              'Todavía no hay entrevistas registradas en el período.'
            )
          }
        >
          {(modo) => <RankingBarras items={embudoSeleccion} modo={modo} ordenar={false} maxFilas={embudoSeleccion.length} total={kpis.candidatosPresentados} unidad="candidatos" />}
        </MetricPanel>

        <MetricPanel
          indice={2}
          icon={UserCheck}
          title="Vinculaciones por modalidad"
          description="Aprendiz SENA / Talent Pool / Staffing"
          resumen={plural(f.vinculaciones.length, 'vinculación', 'vinculaciones')}
          className="lg:col-span-5"
          vacio={f.vinculaciones.length === 0 ? { titulo: 'Sin vinculaciones', descripcion: 'No hay vinculaciones con los filtros actuales.' } : undefined}
          hallazgo={
            modalidadLider && modalidadLider.valor > 0 && (
              <>
                <Destacado>{modalidadLider.etiqueta}</Destacado> es la modalidad principal:{' '}
                <Destacado>{fmtPct(pct(modalidadLider.valor, f.vinculaciones.length))}</Destacado>.
              </>
            )
          }
        >
          {(modo) => <RankingBarras items={porModalidad} modo={modo} ordenar={false} unidad="vinculaciones" />}
        </MetricPanel>

        <MetricPanel
          indice={3}
          icon={Clock}
          title="Tiempos de ciclo"
          description="Promedios en días calendario, sobre los procesos con historial"
          className="lg:col-span-7"
          hallazgo={
            kpis.procesosSinMovimiento > 0 ? (
              <>
                <Destacado>{plural(kpis.procesosSinMovimiento, 'proceso')}</Destacado> sin movimiento en {DIAS_SIN_MOVIMIENTO}+ días.
              </>
            ) : (
              'Ningún proceso activo lleva más de una semana quieto.'
            )
          }
        >
          {() => (
            <dl className="flex flex-1 flex-col justify-around divide-y divide-border/60">
              {tiempos.map((t) => (
                <div key={t.etiqueta} className="flex items-baseline justify-between gap-3 py-3 first:pt-1 last:pb-1">
                  <dt className="min-w-0">
                    <p className="truncate text-xs text-foreground">{t.etiqueta}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {t.muestra > 0 ? `Promedio de ${plural(t.muestra, t.unidad, t.unidad === 'postulación' ? 'postulaciones' : `${t.unidad}s`)}` : 'Sin datos suficientes'}
                    </p>
                  </dt>
                  <dd className="shrink-0 text-xl font-semibold tabular-nums text-foreground">{t.valor !== null ? fmtDias(t.valor) : '—'}</dd>
                </div>
              ))}
            </dl>
          )}
        </MetricPanel>

        <MetricPanel
          indice={4}
          icon={Users}
          title="Desglose del equipo"
          description="Por responsable y canal respetan los filtros; Pendientes muestra lo que hay ahora mismo"
          className="lg:col-span-12"
          hallazgo={
            totalPendientes > 0 ? (
              <>
                Hay <Destacado>{plural(totalPendientes, 'pendiente')}</Destacado> repartidos entre las funciones del área.
              </>
            ) : (
              'Todas las funciones del área están al día.'
            )
          }
        >
          {() => (
            <PestanasMetrica<PestanaDesglose>
              activa={pestana}
              onChange={setPestana}
              pestanas={[
                { clave: 'responsable', etiqueta: 'Por responsable', icon: Users },
                { clave: 'canal', etiqueta: 'Por canal', icon: Radar },
                { clave: 'pendientes', etiqueta: 'Pendientes', icon: ClipboardList, contador: totalPendientes },
              ]}
            >
              {pestana === 'responsable' && (
                <TablaMetrica
                  filas={resultadosPorResponsable}
                  clave={(r) => r.responsable}
                  vacio="No hay oportunidades con los filtros actuales."
                  columnas={[
                    { titulo: 'Responsable', celda: (r) => <span className="font-medium">{nombreResponsable(r.responsable)}</span> },
                    { titulo: 'Total', alinear: 'derecha', celda: (r) => r.total },
                    { titulo: 'Ganadas', alinear: 'derecha', celda: (r) => r.ganadas },
                    { titulo: 'Perdidas', alinear: 'derecha', celda: (r) => r.perdidas, secundaria: true },
                    ...(puedeVerValores ? [{ titulo: 'Valor ganado', alinear: 'derecha' as const, celda: (r: (typeof resultadosPorResponsable)[number]) => fmtCOP(r.valorGanado) }] : []),
                  ]}
                />
              )}
              {pestana === 'canal' && (
                <TablaMetrica
                  filas={desempenoPorCanal}
                  clave={(c) => c.canal}
                  vacio="No hay oportunidades con los filtros actuales."
                  columnas={[
                    { titulo: 'Canal', celda: (c) => <span className="font-medium">{c.canal}</span> },
                    { titulo: 'Oportunidades', alinear: 'derecha', celda: (c) => c.total },
                    { titulo: 'Ganadas', alinear: 'derecha', celda: (c) => c.ganadas },
                    { titulo: 'Tasa', alinear: 'derecha', celda: (c) => fmtPct(pct(c.ganadas, c.total)) },
                  ]}
                />
              )}
              {pestana === 'pendientes' && (
                <TablaMetrica
                  filas={pendientesPorFuncion}
                  clave={(p) => p.funcion}
                  vacio="Sin funciones configuradas."
                  columnas={[
                    { titulo: 'Función', celda: (p) => <span className="font-medium">{p.funcion}</span> },
                    { titulo: 'Qué falta', celda: (p) => <span className="text-muted-foreground">{p.detalle}</span>, secundaria: true },
                    {
                      titulo: 'Pendientes',
                      alinear: 'derecha',
                      celda: (p) =>
                        p.pendientes > 0 ? (
                          <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
                            <span className="h-1.5 w-1.5 rounded-full bg-primary" aria-hidden="true" />
                            {p.pendientes}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-muted-foreground">
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            Al día
                          </span>
                        ),
                    },
                  ]}
                />
              )}
            </PestanasMetrica>
          )}
        </MetricPanel>
      </div>
    </div>
  );
}

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3, Building2, Handshake, UserSearch, IdCard, UserCheck, TrendingUp, Download, Users, Radar, Clock, FileDown, ClipboardList,
  CalendarDays, SlidersHorizontal, ChevronDown, ChevronUp,
} from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer, Cell,
  PieChart, Pie,
} from 'recharts';
import { KpiTile } from '../components/KpiTile';
import { ChartPanel } from '@/components/shared/ChartPanel';
import { EmptyState } from '@/components/shared/EmptyState';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { CHART_COLORS } from '@/lib/chartColors';
import { cn } from '@/lib/utils';
import { useData } from '@/contexts/DataContext';
import { getLocationDisplayName } from '@/data/colombiaDivipola';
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
import { ESTADOS_POSTULACION_PRESENTADO_O_MAS, tiempoRespuestaCandidatoDias } from '../data/postulacionesData';
import { useVinculacionesTechLeap, exportarVinculacionesTechLeapCSV } from '../data/vinculacionesStore';
import { useFechasVacanteCubierta, useTiempoRespuestaEmpresaPorOportunidad } from '../data/historialStore';
import { exportarReportesTechLeapPDF } from '../data/reportesTechLeapExport';
import { useDocumentosFormalizacionEnRevision } from '../data/documentosFormalizacionStore';
import { AREA_APROBADORA_POR_TIPO } from '../data/documentosFormalizacionData';
import { useFacturasTechLeap } from '../data/facturasTechLeapStore';
import { FuncionTechLeap, FUNCIONES_TECH_LEAP } from '@/lib/permissions';

const DIAS_SIN_MOVIMIENTO = DIAS_SIN_MOVIMIENTO_TECH_LEAP;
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
 * oportunidadesData.ts), "tiempo promedio para cubrir vacante" desde el historial de cambios de
 * estado de Vacante (ver `useFechasVacanteCubierta`), filtros de Responsable y Ciudad (§8.3), y
 * exportación a PDF ejecutivo (§8.4) además del CSV ya existente. Deliberadamente NO incluye
 * "tiempo de respuesta de la empresa" (Perfiles enviados → siguiente cambio de etapa, ver
 * `useTiempoRespuestaEmpresaPorOportunidad`) y "tiempo de respuesta del candidato" (Presentado a
 * empresa → En entrevista, ver `tiempoRespuestaCandidatoDias`) — ambas definiciones confirmadas
 * con el área. Deliberadamente NO incluye "facturación pendiente" (depende de datos que el
 * módulo de Facturación propio de Tech Leap, §6.3, todavía no expone agregados aquí). Los
 * filtros de fecha/modalidad/responsable/ciudad cubren 4 de los 12 que pide §8.3 — candidato,
 * prioridad y "sin seguimiento reciente" como filtro explícito quedan pendientes.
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

  const [fechaDesde, setFechaDesde] = useState('');
  const [fechaHasta, setFechaHasta] = useState('');
  const [modalidadFiltro, setModalidadFiltro] = useState<'all' | ModalidadVinculacion>('all');
  const [responsableFiltro, setResponsableFiltro] = useState<'all' | string>('all');
  const [ciudadFiltro, setCiudadFiltro] = useState<'all' | string>('all');

  const vacantesPorId = useMemo(() => new Map(vacantes.map((v) => [v.id, v])), [vacantes]);
  const empresasPorId = useMemo(() => new Map(empresas.map((e) => [e.id, e])), [empresas]);
  const nombrePorEmail = useMemo(() => new Map(allowedUsers.map((u) => [u.email, u.nombre || u.email])), [allowedUsers]);

  // Listas de opciones de los filtros de Responsable/Ciudad: se derivan de TODOS los datos del
  // módulo (no de los ya filtrados) para que las opciones disponibles no cambien mientras el
  // usuario ajusta otros filtros — mismo criterio que MODALIDADES_VINCULACION, que es una lista
  // fija en vez de calculada.
  const responsablesDisponibles = useMemo(() => {
    const set = new Set<string>();
    oportunidades.forEach((op) => { if (op.responsable) set.add(op.responsable); });
    vacantes.forEach((v) => { if (v.responsable) set.add(v.responsable); });
    return Array.from(set).sort((a, b) => (nombrePorEmail.get(a) || a).localeCompare(nombrePorEmail.get(b) || b));
  }, [oportunidades, vacantes, nombrePorEmail]);

  const ciudadesDisponibles = useMemo(() => {
    const set = new Set<string>();
    oportunidades.forEach((op) => { if (empresasPorId.get(op.empresaId)?.ciudad) set.add(empresasPorId.get(op.empresaId)!.ciudad); });
    return Array.from(set);
  }, [oportunidades, empresasPorId]);

  const ciudadLabel = (ciudadCodigo: string) => {
    const empresaConEsaCiudad = empresas.find((e) => e.ciudad === ciudadCodigo);
    return getLocationDisplayName(ciudadCodigo, empresaConEsaCiudad?.departamento, ciudades, empresaConEsaCiudad?.pais);
  };

  // Ciudad y Responsable de Postulaciones/Vinculaciones se resuelven vía su Vacante (ambas
  // "heredan" de dónde/quién trabajó esa vacante) — ninguna de las dos entidades tiene su
  // propio campo de responsable o de empresa/ciudad directo salvo Vinculación (que sí trae
  // `empresaId` propio, se usa ese en vez del de la vacante por si difieren).
  const empresaCoincideCiudad = (empresaId: string | undefined) =>
    ciudadFiltro === 'all' || (empresaId ? empresasPorId.get(empresaId)?.ciudad === ciudadFiltro : false);

  const oportunidadesFiltradas = useMemo(
    () => oportunidades.filter((op) =>
      (modalidadFiltro === 'all' || op.modalidad === modalidadFiltro)
      && (responsableFiltro === 'all' || op.responsable === responsableFiltro)
      && empresaCoincideCiudad(op.empresaId)
      && dentroDeRango(op.createdAt, fechaDesde, fechaHasta)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [oportunidades, modalidadFiltro, responsableFiltro, ciudadFiltro, empresasPorId, fechaDesde, fechaHasta],
  );
  const vacantesFiltradas = useMemo(
    () => vacantes.filter((v) =>
      (modalidadFiltro === 'all' || v.tipoVinculacion === modalidadFiltro)
      && (responsableFiltro === 'all' || v.responsable === responsableFiltro)
      && empresaCoincideCiudad(v.empresaId)
      && dentroDeRango(v.createdAt, fechaDesde, fechaHasta)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [vacantes, modalidadFiltro, responsableFiltro, ciudadFiltro, empresasPorId, fechaDesde, fechaHasta],
  );
  const postulacionesFiltradas = useMemo(
    () => postulaciones.filter((p) => {
      const vacante = vacantesPorId.get(p.vacanteId);
      if (modalidadFiltro !== 'all' && vacante?.tipoVinculacion !== modalidadFiltro) return false;
      if (responsableFiltro !== 'all' && vacante?.responsable !== responsableFiltro) return false;
      if (!empresaCoincideCiudad(vacante?.empresaId)) return false;
      return dentroDeRango(p.fechaPostulacion, fechaDesde, fechaHasta);
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [postulaciones, vacantesPorId, modalidadFiltro, responsableFiltro, ciudadFiltro, empresasPorId, fechaDesde, fechaHasta],
  );
  const vinculacionesFiltradas = useMemo(
    () => vinculaciones.filter((v) => {
      if (modalidadFiltro !== 'all' && v.modalidad !== modalidadFiltro) return false;
      if (responsableFiltro !== 'all' && vacantesPorId.get(v.vacanteId)?.responsable !== responsableFiltro) return false;
      if (!empresaCoincideCiudad(v.empresaId)) return false;
      return dentroDeRango(v.createdAt, fechaDesde, fechaHasta);
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [vinculaciones, vacantesPorId, modalidadFiltro, responsableFiltro, ciudadFiltro, empresasPorId, fechaDesde, fechaHasta],
  );

  // Tiempo promedio para cubrir una vacante (§8.2): de las vacantes filtradas que YA están
  // "Cubierta", cuánto pasó entre su creación y la primera vez que llegó a ese estado (ver
  // useFechasVacanteCubierta). Vacantes sin evento de historial (creadas antes de que este
  // mecanismo existiera, o migradas directamente en estado "Cubierta") se excluyen de la
  // muestra en vez de contarlas como 0 días.
  const tiempoCubrirVacante = useMemo(() => {
    const dias: number[] = [];
    let totalCubiertas = 0;
    vacantesFiltradas.forEach((v) => {
      if (v.estado !== 'Cubierta') return;
      totalCubiertas += 1;
      const fechaCubierta = fechasCubrimiento.get(v.id);
      if (!fechaCubierta) return;
      const dif = (fechaCubierta.getTime() - new Date(v.createdAt).getTime()) / (24 * 60 * 60 * 1000);
      if (dif >= 0) dias.push(dif);
    });
    const promedio = dias.length > 0 ? Math.round(dias.reduce((a, b) => a + b, 0) / dias.length) : null;
    return { promedio, muestra: dias.length, totalCubiertas };
  }, [vacantesFiltradas, fechasCubrimiento]);

  // Tiempo de respuesta de la EMPRESA (§8.2): de "Perfiles enviados" al siguiente cambio de
  // etapa — definición confirmada con el área (ver useTiempoRespuestaEmpresaPorOportunidad).
  const tiempoRespuestaEmpresa = useMemo(() => {
    const dias: number[] = [];
    oportunidadesFiltradas.forEach((op) => {
      const valor = tiempoRespuestaEmpresaPorOportunidad.get(op.id);
      if (valor !== undefined) dias.push(valor);
    });
    const promedio = dias.length > 0 ? Math.round(dias.reduce((a, b) => a + b, 0) / dias.length) : null;
    return { promedio, muestra: dias.length };
  }, [oportunidadesFiltradas, tiempoRespuestaEmpresaPorOportunidad]);

  // Tiempo de respuesta del CANDIDATO (§8.2): de "Presentado a empresa" a "En entrevista" —
  // definición confirmada con el área (ver tiempoRespuestaCandidatoDias). A diferencia de los
  // dos KPIs anteriores, no depende de una consulta aparte: el historial de estados ya viene
  // embebido en cada Postulación.
  const tiempoRespuestaCandidato = useMemo(() => {
    const dias: number[] = [];
    postulacionesFiltradas.forEach((p) => {
      const valor = tiempoRespuestaCandidatoDias(p);
      if (valor !== null) dias.push(valor);
    });
    const promedio = dias.length > 0 ? Math.round(dias.reduce((a, b) => a + b, 0) / dias.length) : null;
    return { promedio, muestra: dias.length };
  }, [postulacionesFiltradas]);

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

  // "Pendientes por Función" (§13.3 de la verificación de requerimientos): qué le falta hacer a
  // cada función dentro del área, en un solo lugar — decisión de negocio confirmada con el
  // área para cada fila: Comercial = oportunidades activas sin movimiento; Operativo = vacantes
  // activas sin movimiento (mismo criterio que ya usan los KPIs de arriba y el Dashboard);
  // Administrativa/Jurídica y Líderes = documentos de formalización "En revisión" cuya función
  // aprobadora (AREA_APROBADORA_POR_TIPO) sea esa; Financiera = facturas que todavía requieren
  // alguna gestión suya. A diferencia de las demás secciones de esta página, esta NO respeta los
  // filtros de fecha/modalidad/responsable/ciudad: es una vista de "qué hay pendiente AHORA
  // MISMO", no un reporte histórico — filtrarla por fecha ocultaría trabajo pendiente real.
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
      (f) => f.estado === 'Pendiente de habilitación' || f.estado === 'Pendiente de facturar' || f.estado === 'Con novedad',
    ).length;

    const detalle: Record<FuncionTechLeap, { pendientes: number; detalle: string }> = {
      Comercial: { pendientes: oportunidadesSinMovimiento, detalle: `${oportunidadesSinMovimiento} oportunidad(es) sin movimiento en ${DIAS_SIN_MOVIMIENTO}+ días` },
      Operativo: { pendientes: vacantesSinMovimiento, detalle: `${vacantesSinMovimiento} vacante(s) sin movimiento en ${DIAS_SIN_MOVIMIENTO}+ días` },
      'Administrativa/Jurídica': {
        pendientes: documentosPorFuncion.get('Administrativa/Jurídica') || 0,
        detalle: `${documentosPorFuncion.get('Administrativa/Jurídica') || 0} documento(s) esperando su aprobación`,
      },
      Financiera: { pendientes: facturasPendientes, detalle: `${facturasPendientes} factura(s) por gestionar` },
      Líderes: {
        pendientes: documentosPorFuncion.get('Líderes') || 0,
        detalle: `${documentosPorFuncion.get('Líderes') || 0} documento(s) tipo "Otro" esperando aprobación`,
      },
    };

    return FUNCIONES_TECH_LEAP.map((funcion) => ({ funcion, ...detalle[funcion] }));
  }, [oportunidades, vacantes, documentosEnRevision, facturas]);

  const filtrosActivos = fechaDesde || fechaHasta || modalidadFiltro !== 'all' || responsableFiltro !== 'all' || ciudadFiltro !== 'all';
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
      filtros: {
        fechaDesde,
        fechaHasta,
        modalidad: modalidadFiltro === 'all' ? 'Todas' : modalidadFiltro,
        responsable: responsableFiltro === 'all' ? 'Todos' : (nombrePorEmail.get(responsableFiltro) || responsableFiltro),
        ciudad: ciudadFiltro === 'all' ? 'Todas' : ciudadLabel(ciudadFiltro),
      },
    });
  };

  return (
    <div className="flex flex-col gap-3">
      {/* El título "Reportes Tech Leap" ya no se repite aquí: lo muestra la barra superior
          (TopNavbar). La barra de arriba tenía 8 controles sueltos (3 filtros "todos", 2 fechas,
          3 botones de descarga) — demasiados para una sola fila (feedback del área: "muy alto").
          Se agrupan en 3 botones (Fecha / Filtros / Descargas), cada uno un Popover propio que
          despliega su contenido — mismo componente (y misma animación de apertura, ya incluida
          en PopoverContent) que se reutiliza para los 3, así que basta con un solo patrón. Un
          punto en el botón indica cuándo ese grupo tiene algo activo, ya que su contenido queda
          oculto por defecto. */}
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
              {/* max/min cruzados: el selector nativo no deja elegir un rango invertido (fecha
                  "desde" posterior a "hasta"), que antes producía un filtro silenciosamente
                  vacío sin ningún aviso. El ícono nativo del navegador
                  (::-webkit-calendar-picker-indicator) no siempre queda pegado al borde derecho —
                  se hace invisible y del tamaño completo del input (sigue abriendo el selector al
                  hacer click en cualquier parte) y se dibuja un ícono propio, con
                  position:absolute, que sí queda esquinado a la derecha siempre (ver
                  .date-input-icon-right en index.css). */}
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <div className="relative shrink-0">
                  <Input
                    type="date"
                    value={fechaDesde}
                    onChange={(e) => { setFechaDesde(e.target.value); }}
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
                    onChange={(e) => { setFechaHasta(e.target.value); }}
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
                {(modalidadFiltro !== 'all' || responsableFiltro !== 'all' || ciudadFiltro !== 'all') && (
                  <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                )}
                <ChevronDown className="h-3.5 w-3.5 opacity-60" />
              </Button>
            </PopoverTrigger>
            <PopoverContent align="start" className="w-[220px] p-3 flex flex-col gap-2">
              <Select value={modalidadFiltro} onValueChange={(v) => { setModalidadFiltro(v as 'all' | ModalidadVinculacion); }}>
                <SelectTrigger className="w-full shrink-0 text-xs bg-card">
                  <SelectValue placeholder="Modalidad" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todas las modalidades</SelectItem>
                  {MODALIDADES_VINCULACION.map((m) => <SelectItem key={m} value={m}>{m}</SelectItem>)}
                </SelectContent>
              </Select>
              <Select value={responsableFiltro} onValueChange={setResponsableFiltro}>
                <SelectTrigger className="w-full shrink-0 text-xs bg-card">
                  <SelectValue placeholder="Responsable" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos los responsables</SelectItem>
                  {responsablesDisponibles.map((r) => <SelectItem key={r} value={r}>{nombrePorEmail.get(r) || r}</SelectItem>)}
                </SelectContent>
              </Select>
              <Select value={ciudadFiltro} onValueChange={setCiudadFiltro}>
                <SelectTrigger className="w-full shrink-0 text-xs bg-card">
                  <SelectValue placeholder="Ciudad" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todas las ciudades</SelectItem>
                  {ciudadesDisponibles.map((c) => <SelectItem key={c} value={c}>{ciudadLabel(c)}</SelectItem>)}
                </SelectContent>
              </Select>
            </PopoverContent>
          </Popover>

          {filtrosActivos && (
            <Button variant="ghost" onClick={() => { setFechaDesde(''); setFechaHasta(''); setModalidadFiltro('all'); setResponsableFiltro('all'); setCiudadFiltro('all'); }}>
              Limpiar filtros
            </Button>
          )}
        </div>

        <Popover>
          <PopoverTrigger asChild>
            <Button variant="outline" className="bg-card gap-2">
              <Download className="h-4 w-4" />
              Descargas
              <ChevronDown className="h-3.5 w-3.5 opacity-60" />
            </Button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-[220px] p-1.5 flex flex-col gap-0.5">
            <Button variant="ghost" className="justify-start" disabled={oportunidadesFiltradas.length === 0} onClick={() => exportarOportunidadesTechLeapCSV(oportunidadesFiltradas)}>
              <Download className="h-4 w-4 mr-2" /> Oportunidades
            </Button>
            <Button variant="ghost" className="justify-start" disabled={vinculacionesFiltradas.length === 0} onClick={() => exportarVinculacionesTechLeapCSV(vinculacionesFiltradas)}>
              <Download className="h-4 w-4 mr-2" /> Vinculaciones
            </Button>
            <Button variant="ghost" className="justify-start" disabled={sinDatos} onClick={handleExportarPDF}>
              <FileDown className="h-4 w-4 mr-2" /> PDF Ejecutivo
            </Button>
          </PopoverContent>
        </Popover>
      </div>

      {sinDatos ? (
        <EmptyState icon={<BarChart3 />} title="Todavía no hay datos de Tech Leap" description="Los reportes se generan automáticamente a medida que se registran oportunidades, vacantes, candidatos y vinculaciones." />
      ) : (
        <>
          {/* xl (no lg): a 1024-1279px el sidebar colapsado + padding dejan ~146px por
              tarjeta en 6 columnas — insuficiente para etiquetas como "Vinculaciones
              efectivas" sin recortarse. 3 columnas hasta xl y 6 desde ahí evita ese punto
              muerto (confirmado midiendo el ancho real disponible en ese rango). */}
          {/* 8 tarjetas, 4 arriba + 4 abajo desde sm en adelante (grid-cols-4 fijo, sin
              escalón intermedio de 3 ni 5/6/7 columnas) — se mantienen las 6 tarjetas
              originales; "Resp. empresa" y "Resp. candidato" se fusionaron en una sola
              tarjeta de "Tiempo de Respuesta" (ambos valores, con su propio detalle) en vez
              de sacrificar alguno de los KPIs ya verificados con el área. */}
          <div className="shrink-0 grid grid-cols-2 sm:grid-cols-4 gap-3">
            <KpiTile label="Empresas" value={kpis.empresasContactadas} icon={Building2} description="Contactadas, con estado Tech Leap" />
            <KpiTile label="Oportunidades" value={kpis.oportunidadesGeneradas} icon={Handshake} description={`${metricasPipeline.cantidadGanadas} ganadas · ${metricasPipeline.cantidadPerdidas} perdidas`} />
            <KpiTile label="Vacantes activas" value={kpis.vacantesActivas} icon={UserSearch} description={`De ${vacantesFiltradas.length} en el periodo`} />
            <KpiTile label="Candidatos" value={kpis.candidatosPresentados} icon={IdCard} description="Presentados a empresa" />
            <KpiTile label="Vinculaciones" value={kpis.vinculacionesEfectivas} icon={UserCheck} description="Vinculado o Finalizado" />
            <KpiTile label="Conversión" value={`${kpis.tasaConversion}%`} icon={TrendingUp} description="Ganadas con vinculación efectiva" />
            <KpiTile
              label="Tiempo p/ cubrir"
              value={tiempoCubrirVacante.promedio !== null ? `${tiempoCubrirVacante.promedio}d` : '—'}
              icon={Clock}
              description={tiempoCubrirVacante.muestra > 0 ? `Prom. de ${tiempoCubrirVacante.muestra} vacante(s)` : 'Sin datos suficientes'}
            />
            <KpiTile
              label="Tiempo de Respuesta"
              value={`${tiempoRespuestaEmpresa.promedio !== null ? `${tiempoRespuestaEmpresa.promedio}d` : '—'} / ${tiempoRespuestaCandidato.promedio !== null ? `${tiempoRespuestaCandidato.promedio}d` : '—'}`}
              icon={Clock}
              description="Empresa / Candidato"
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-6 gap-3 items-start">
            <ChartPanel
              title="Pipeline de Oportunidades"
              icon={<Handshake className="h-4 w-4 text-primary shrink-0" />}
              description="Cantidad por etapa"
              className="lg:col-span-4 h-[460px] bg-white dark:bg-card/50"
            >
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={pipelineChartData} margin={{ top: 16, right: 16, left: -8, bottom: 56 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border) / 0.5)" />
                  <XAxis
                    dataKey="name"
                    type="category"
                    axisLine={{ stroke: 'hsl(var(--border))' }}
                    tickLine={false}
                    tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11, fontWeight: 500 }}
                    interval={0}
                    angle={-25}
                    textAnchor="end"
                    height={56}
                  />
                  <YAxis
                    type="number"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }}
                    allowDecimals={false}
                    width={36}
                  />
                  <RechartsTooltip
                    cursor={{ fill: 'hsl(var(--muted) / 0.2)' }}
                    contentStyle={{
                      background: 'hsl(var(--popover))',
                      color: 'hsl(var(--popover-foreground))',
                      borderRadius: '12px',
                      border: 'none',
                      boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1)',
                    }}
                    formatter={(value: number) => [`${value} oportunidades`, 'Total']}
                    labelStyle={{ fontWeight: 600, color: 'hsl(var(--foreground))' }}
                    // Recharts pinta cada línea del tooltip con el color de la SERIE (item.color)
                    // y, si no hay uno explícito, con su propio negro fijo (#000) por defecto —
                    // esta barra colorea por Cell (no por `fill` en el propio <Bar>), así que
                    // Recharts nunca encuentra ese color y siempre cae al negro por defecto,
                    // ilegible en modo oscuro (reportado por el usuario). itemStyle fuerza el
                    // mismo color de texto que ya usa el resto del tooltip.
                    itemStyle={{ color: 'hsl(var(--popover-foreground))' }}
                  />
                  <Bar dataKey="value" radius={[6, 6, 0, 0]} maxBarSize={48}>
                    {pipelineChartData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </ChartPanel>

            <ChartPanel
              title="Vinculaciones por Modalidad"
              icon={<UserCheck className="h-4 w-4 text-primary shrink-0" />}
              description="Aprendiz SENA / Talent Pool / Staffing"
              className="lg:col-span-2 h-[460px] bg-white dark:bg-card/50"
              contentClassName="flex flex-col items-center gap-2"
            >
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

          {/* "Resultados por Responsable", "Desempeño por Canal" y "Pendientes por Función" ya
              no van en el flujo normal de la página (el área pidió reducir cuánto hay que
              scrollear/mirar de una vez) — ahora son 3 paneles acoplados abajo, ver
              <TableDockTechLeap/> más abajo en este archivo. */}
        </>
      )}

      {!sinDatos && (
        <TableDockTechLeap
          resultadosPorResponsable={resultadosPorResponsable}
          desempenoPorCanal={desempenoPorCanal}
          pendientesPorFuncion={pendientesPorFuncion}
        />
      )}
    </div>
  );
}

interface TableDockTechLeapProps {
  resultadosPorResponsable: { responsable: string; total: number; ganadas: number; perdidas: number; valorGanado: number }[];
  desempenoPorCanal: { canal: string; total: number; ganadas: number }[];
  pendientesPorFuncion: { funcion: FuncionTechLeap; pendientes: number; detalle: string }[];
}

type DockPanelKey = 'responsable' | 'canal' | 'pendientes';

/**
 * Dock fijo al pie de pantalla — patrón "chat heads" (Facebook Messenger en escritorio): 3
 * pestañas siempre visibles y, al hacer clic, su tabla sube con una animación suave justo
 * encima. A propósito NO se construyó sobre Popover de Radix (se probó primero): su capa de
 * "clic afuera cierra" se dispara con el simple pointerdown de clickear OTRA pestaña del mismo
 * dock, sin forma confiable de exceptuarla sin pelear contra su ciclo interno. Con estado
 * propio (qué pestaña está abierta) más un único listener de `pointerdown` en `document` para
 * "clic afuera cierra", el comportamiento queda 100% predecible: solo una pestaña abierta a la
 * vez (confirmado con el área) — abrir una cierra cualquier otra, clic en la misma la cierra,
 * y Escape/clic fuera del dock también cierra la que esté abierta.
 *
 * Centrado abajo (no en una esquina): abajo-derecha ya lo usan los toast (sonner, posición por
 * defecto) y abajo-izquierda queda debajo de la barra lateral — el centro es la única franja
 * libre en cualquier ancho de pantalla.
 */
function TableDockTechLeap({ resultadosPorResponsable, desempenoPorCanal, pendientesPorFuncion }: TableDockTechLeapProps) {
  const totalPendientes = pendientesPorFuncion.reduce((acc, p) => acc + p.pendientes, 0);
  const [openPanels, setOpenPanels] = useState<Record<DockPanelKey, boolean>>({ responsable: false, canal: false, pendientes: false });
  const dockRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const cerrarTodas = () => setOpenPanels({ responsable: false, canal: false, pendientes: false });
    const handlePointerDown = (e: PointerEvent) => {
      if (dockRef.current && !dockRef.current.contains(e.target as Node)) cerrarTodas();
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') cerrarTodas();
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  // Solo una pestaña abierta a la vez: abrir una cierra cualquier otra que ya estuviera
  // abierta (confirmado con el área) — clic en la misma pestaña abierta la cierra, clic en
  // otra cambia cuál está abierta, nunca quedan dos abiertas al mismo tiempo.
  const toggle = (key: DockPanelKey) =>
    setOpenPanels((prev) => ({ responsable: false, canal: false, pendientes: false, [key]: !prev[key] }));

  return (
    <div ref={dockRef} className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 flex items-end gap-2">
      <DockPanel
        icon={<Users className="h-4 w-4 text-primary" />}
        label="Por Responsable"
        isOpen={openPanels.responsable}
        onToggle={() => toggle('responsable')}
        widthClassName="w-[640px]"
      >
        <ChartPanel title="Resultados por Responsable" icon={<Users className="h-4 w-4 text-primary shrink-0" />} description="Oportunidades ganadas/perdidas por quién las tiene asignadas" className="bg-white/90 dark:bg-card/90 backdrop-blur-md" contentClassName="p-0 max-h-[50vh] overflow-y-auto">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-card sticky top-0">
                <tr className="border-b border-border">
                  <th className="text-left px-3 py-2.5 font-bold text-foreground">Responsable</th>
                  <th className="text-right px-3 py-2.5 font-bold text-foreground">Total</th>
                  <th className="text-right px-3 py-2.5 font-bold text-foreground">Ganadas</th>
                  <th className="text-right px-3 py-2.5 font-bold text-foreground">Perdidas</th>
                  <th className="text-right px-3 py-2.5 font-bold text-foreground">Valor Ganado</th>
                </tr>
              </thead>
              <tbody>
                {resultadosPorResponsable.map((r) => (
                  <tr key={r.responsable} className="border-b border-border/50 hover:bg-muted/30 transition-colors">
                    <td className="px-3 py-2.5 font-medium truncate max-w-[180px]">{r.responsable}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-base font-semibold">{r.total}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-base font-semibold text-emerald-600 dark:text-emerald-400">{r.ganadas}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-base font-semibold text-rose-600 dark:text-rose-400">{r.perdidas}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-base font-semibold">{formatMonedaCop(r.valorGanado)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {resultadosPorResponsable.length === 0 && (
              <div className="py-8 text-center text-sm text-muted-foreground">No hay oportunidades con los filtros actuales.</div>
            )}
          </div>
        </ChartPanel>
      </DockPanel>

      <DockPanel
        icon={<Radar className="h-4 w-4 text-primary" />}
        label="Por Canal"
        isOpen={openPanels.canal}
        onToggle={() => toggle('canal')}
        widthClassName="w-[500px]"
      >
        <ChartPanel title="Desempeño por Canal de Prospección" icon={<Radar className="h-4 w-4 text-primary shrink-0" />} description="Cómo llegó el contacto inicial con la empresa" className="bg-white/90 dark:bg-card/90 backdrop-blur-md" contentClassName="p-0 max-h-[50vh] overflow-y-auto">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-card sticky top-0">
                <tr className="border-b border-border">
                  <th className="text-left px-3 py-2.5 font-bold text-foreground">Canal</th>
                  <th className="text-right px-3 py-2.5 font-bold text-foreground">Oportunidades</th>
                  <th className="text-right px-3 py-2.5 font-bold text-foreground">Ganadas</th>
                  <th className="text-right px-3 py-2.5 font-bold text-foreground">Tasa</th>
                </tr>
              </thead>
              <tbody>
                {desempenoPorCanal.map((c) => (
                  <tr key={c.canal} className="border-b border-border/50 hover:bg-muted/30 transition-colors">
                    <td className="px-3 py-2.5 font-medium truncate max-w-[180px]">{c.canal}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-base font-semibold">{c.total}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-base font-semibold text-emerald-600 dark:text-emerald-400">{c.ganadas}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-base font-semibold">{c.total > 0 ? Math.round((c.ganadas / c.total) * 100) : 0}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {desempenoPorCanal.length === 0 && (
              <div className="py-8 text-center text-sm text-muted-foreground">No hay oportunidades con los filtros actuales.</div>
            )}
          </div>
        </ChartPanel>
      </DockPanel>

      <DockPanel
        icon={<ClipboardList className="h-4 w-4 text-primary" />}
        label="Pendientes"
        badge={totalPendientes > 0 ? totalPendientes : undefined}
        isOpen={openPanels.pendientes}
        onToggle={() => toggle('pendientes')}
        widthClassName="w-[560px]"
      >
        {/* "Pendientes por Función" (§13.3): a diferencia de las otras dos tablas del dock, NO
            respeta los filtros de fecha/modalidad/responsable/ciudad de la página — es una
            vista de "qué hay pendiente ahora mismo", no un reporte histórico (ver comentario
            en el useMemo de pendientesPorFuncion, en el componente de la página). */}
        <ChartPanel
          title="Pendientes por Función"
          icon={<ClipboardList className="h-4 w-4 text-primary shrink-0" />}
          description="Qué le falta hacer a cada función dentro del área, ahora mismo"
          className="bg-white/90 dark:bg-card/90 backdrop-blur-md"
          contentClassName="p-0 max-h-[50vh] overflow-y-auto"
        >
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-card sticky top-0">
                <tr className="border-b border-border">
                  <th className="text-left px-3 py-2.5 font-bold text-foreground">Función</th>
                  <th className="text-right px-3 py-2.5 font-bold text-foreground">Pendientes</th>
                  <th className="text-left px-3 py-2.5 font-bold text-foreground">Detalle</th>
                </tr>
              </thead>
              <tbody>
                {pendientesPorFuncion.map((p) => (
                  <tr key={p.funcion} className="border-b border-border/50 hover:bg-muted/30 transition-colors">
                    <td className="px-3 py-2.5 font-medium">{p.funcion}</td>
                    <td className={cn(
                      'px-3 py-2.5 text-right tabular-nums text-base font-semibold',
                      p.pendientes > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400',
                    )}>
                      {p.pendientes}
                    </td>
                    <td className="px-3 py-2.5 text-muted-foreground">{p.detalle}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </ChartPanel>
      </DockPanel>
    </div>
  );
}

interface DockPanelProps {
  icon: React.ReactNode;
  label: string;
  badge?: number;
  isOpen: boolean;
  onToggle: () => void;
  widthClassName: string;
  children: React.ReactNode;
}

/** Un botón "pestaña" fijo más su panel flotante, que sube justo encima con una transición de
 * opacidad + traslado (mismo tipo de easing que ya usa el resto de animaciones de Tech Leap).
 * El panel queda siempre montado (solo se oculta con opacity/pointer-events) para que la
 * transición de CIERRE también se vea — desmontarlo de una la haría invisible. */
function DockPanel({ icon, label, badge, isOpen, onToggle, widthClassName, children }: DockPanelProps) {
  return (
    <div className="relative">
      <div
        className={cn(
          'absolute bottom-full left-1/2 mb-2 -translate-x-1/2 transition-all duration-300 ease-[cubic-bezier(0.4,0,0.2,1)]',
          widthClassName,
          'max-w-[92vw]',
          isOpen ? 'translate-y-0 scale-100 opacity-100' : 'pointer-events-none translate-y-3 scale-95 opacity-0',
        )}
      >
        {children}
      </div>
      <Button data-dock-trigger variant="outline" className="bg-card shadow-lg gap-2 group" onClick={onToggle}>
        {icon}
        {label}
        {badge !== undefined && (
          <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-500 px-1 text-[10px] font-bold text-white">
            {badge}
          </span>
        )}
        <ChevronUp className={cn('h-3.5 w-3.5 opacity-60 transition-transform', isOpen && 'rotate-180')} />
      </Button>
    </div>
  );
}

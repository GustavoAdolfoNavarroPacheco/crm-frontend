import { useMemo, useState } from 'react';
import {
  BarChart3, Check, ChevronDown, ClipboardList, Clock, Download, FileDown, Filter, Handshake, Radar, TrendingUp, UserCheck,
  UserSearch, Users, Wallet, FileSpreadsheet, Building2, IdCard, MessagesSquare,
} from 'lucide-react';
import { toast } from '@/lib/toast';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuSub,
  DropdownMenuSubContent, DropdownMenuSubTrigger, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { EmptyState } from '@/components/shared/EmptyState';
import { KpiCard } from '@/components/shared/metricas/KpiCard';
import { KpiGrid } from '@/components/shared/metricas/KpiGrid';
import { MetricPanel, Destacado } from '@/components/shared/metricas/MetricPanel';
import type { RankingItem } from '@/components/shared/metricas/RankingBarras';
import { GraficaBarrasH, GraficaColumnas, GraficaDonut, MiniColumnas } from '@/components/shared/metricas/GraficasMetrica';
import { FilaDetalleMetrica, PanelLateralMetrica } from '@/components/shared/metricas/PanelLateralMetrica';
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
  CANALES_PROSPECCION_TECH_LEAP,
  calcularMetricasTechLeap,
} from '../data/oportunidadesData';
import { useOportunidadesTechLeap } from '../data/oportunidadesStore';
import { useVacantesTechLeap } from '../data/vacantesStore';
import { ESTADOS_VACANTE, ESTADOS_VACANTE_ACTIVOS } from '../data/vacantesData';
import { usePostulacionesTechLeap } from '../data/postulacionesStore';
import { ESTADOS_POSTULACION, resumirEmbudoSeleccion, tiempoRespuestaCandidatoDias } from '../data/postulacionesData';
import { ESTADOS_VINCULACION } from '../data/vinculacionesData';
import { useCandidatosTechLeap } from '../data/candidatosStore';
import { cargarActividadesTechLeap } from '../data/actividadesStore';
import {
  descargarTabla, tablaPostulaciones, tablaActividades, tablaCandidatos, tablaEmpresas, tablaFacturacion, tablaOportunidades, tablaVacantes,
  tablaVinculaciones, type FormatoExportacion, type TablaExportable,
} from '../data/exportacionesTechLeap';
import { useVinculacionesTechLeap } from '../data/vinculacionesStore';
import { useFechasVacanteCubierta, useTiempoRespuestaEmpresaPorOportunidad } from '../data/historialStore';
import { exportarReportesTechLeapPDF } from '../data/reportesTechLeapExport';
import { useDocumentosFormalizacionEnRevision } from '../data/documentosFormalizacionStore';
import { AREA_APROBADORA_POR_TIPO } from '../data/documentosFormalizacionData';
import { useFacturasTechLeap } from '../data/facturasTechLeapStore';
import { useRecaudosTechLeap } from '../data/recaudosTechLeapStore';
import { calcularFacturacionTechLeap } from '../data/reportesFacturacionTechLeap';
import { FuncionTechLeap, FUNCIONES_TECH_LEAP, puedeVerValoresComercialesTechLeap, puedeVerValoresVinculacionTechLeap } from '@/lib/permissions';
import { useAuth } from '@/contexts/AuthContext';

const DIAS_SIN_MOVIMIENTO = DIAS_SIN_MOVIMIENTO_TECH_LEAP;
const ESTADOS_VINCULACION_EFECTIVOS = new Set(['Vinculado', 'Finalizado']);
/** Postulaciones que ya terminaron (no cuentan como "sin seguimiento") y vinculaciones aún en trámite. */
const ESTADOS_POSTULACION_CERRADOS = new Set(['Vinculado', 'No seleccionado', 'Retirado']);
const ESTADOS_VINCULACION_ABIERTOS = new Set(['Pendiente de documentos', 'En validación', 'Pendiente de acuerdo o contrato', 'Listo para vinculación']);

type PestanaDesglose = 'responsable' | 'canal' | 'pendientes';
type DetalleLateral = 'tiempos' | 'facturacion' | 'equipo';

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
 * ciudad (§8.3) y exportación CSV + PDF ejecutivo (§8.4). Incluye también facturación por
 * cobrar, ingresos por modalidad, clientes activos y recurrencia de empresas (ver
 * reportesFacturacionTechLeap.ts); los montos solo se muestran a quien puede ver valores de
 * vinculación.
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
  const recaudos = useRecaudosTechLeap();
  const candidatos = useCandidatosTechLeap();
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
  const [empresaFiltro, setEmpresaFiltro] = useState<string>(FILTRO_TODOS);
  const [estadoFiltro, setEstadoFiltro] = useState<string>(FILTRO_TODOS);
  const [canalFiltro, setCanalFiltro] = useState<string>(FILTRO_TODOS);
  const [seguimientoFiltro, setSeguimientoFiltro] = useState<string>(FILTRO_TODOS);
  const [busquedaCandidato, setBusquedaCandidato] = useState('');
  const [pestana, setPestana] = useState<PestanaDesglose>('responsable');
  const [detalle, setDetalle] = useState<DetalleLateral | null>(null);

  const vacantesPorId = useMemo(() => new Map(vacantes.map((v) => [v.id, v])), [vacantes]);
  const oportunidadPorId = useMemo(() => new Map(oportunidades.map((op) => [op.id, op])), [oportunidades]);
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

  const empresasDisponibles = useMemo(() => {
    const mapa = new Map<string, string>();
    oportunidades.forEach((op) => { if (op.empresaId) mapa.set(op.empresaId, op.empresaNombre); });
    vacantes.forEach((v) => { if (v.empresaId) mapa.set(v.empresaId, v.empresaNombre); });
    return Array.from(mapa, ([value, label]) => ({ value, label })).sort((a, b) => a.label.localeCompare(b.label));
  }, [oportunidades, vacantes]);

  // "Estado del proceso": la unión de las etapas/estados de las cuatro entidades (sin repetir).
  const estadosDisponibles = useMemo(
    () => Array.from(new Set<string>([...ETAPAS_OPORTUNIDAD_TECH_LEAP, ...ESTADOS_VACANTE, ...ESTADOS_POSTULACION, ...ESTADOS_VINCULACION])).map((e) => ({ value: e, label: e })),
    [],
  );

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
    const coincideEmpresa = (id: string | undefined) => empresaFiltro === FILTRO_TODOS || id === empresaFiltro;
    const coincideEstado = (e: string | undefined) => estadoFiltro === FILTRO_TODOS || e === estadoFiltro;
    // Fuente de prospección: vive en la Oportunidad; el resto de entidades la heredan de la suya.
    const coincideCanal = (oportunidadId: string | undefined) =>
      canalFiltro === FILTRO_TODOS || (oportunidadId ? oportunidadPorId.get(oportunidadId)?.canalProspeccion === canalFiltro : false);
    // "Sin seguimiento reciente": solo procesos aún abiertos que llevan DIAS_SIN_MOVIMIENTO+ días quietos.
    const sinSeguimiento = seguimientoFiltro !== FILTRO_TODOS;
    const estancado = (activo: boolean, fecha: string | undefined) => !sinSeguimiento || (activo && !!fecha && diasDesde(fecha) >= DIAS_SIN_MOVIMIENTO);

    // Candidato o habilidad: candidatos que coinciden y lo que cuelga de ellos (postulaciones,
    // vinculaciones, las vacantes donde están postulados y las oportunidades de esas vacantes).
    const texto = busquedaCandidato.trim().toLowerCase();
    const idsCandidato = texto
      ? new Set(candidatos.filter((c) => [c.nombreCompleto, c.documento, c.habilidadesTecnicas].some((x) => (x || '').toLowerCase().includes(texto))).map((c) => c.id))
      : null;
    const idsVacanteConCandidato = idsCandidato ? new Set(postulaciones.filter((p) => idsCandidato.has(p.candidatoId)).map((p) => p.vacanteId)) : null;
    const idsOportunidadConCandidato = idsVacanteConCandidato
      ? new Set(Array.from(idsVacanteConCandidato).map((id) => vacantesPorId.get(id)?.oportunidadId).filter((id): id is string => !!id))
      : null;

    return (rango: RangoFechas) => ({
      oportunidades: oportunidades.filter((op) =>
        coincideModalidad(op.modalidad) && coincideResponsable(op.responsable) && coincideCiudad(op.empresaId) && dentroDeRango(op.createdAt, rango)
        && coincideEmpresa(op.empresaId) && coincideEstado(op.etapa) && coincideCanal(op.id)
        && estancado(ETAPAS_OPORTUNIDAD_ACTIVAS.has(op.etapa), op.updatedAt || op.createdAt)
        && (!idsOportunidadConCandidato || idsOportunidadConCandidato.has(op.id))),
      vacantes: vacantes.filter((v) =>
        coincideModalidad(v.tipoVinculacion) && coincideResponsable(v.responsable) && coincideCiudad(v.empresaId) && dentroDeRango(v.createdAt, rango)
        && coincideEmpresa(v.empresaId) && coincideEstado(v.estado) && coincideCanal(v.oportunidadId)
        && estancado(ESTADOS_VACANTE_ACTIVOS.has(v.estado), v.updatedAt || v.createdAt)
        && (!idsVacanteConCandidato || idsVacanteConCandidato.has(v.id))),
      postulaciones: postulaciones.filter((p) => {
        const vacante = vacantesPorId.get(p.vacanteId);
        return coincideModalidad(vacante?.tipoVinculacion) && coincideResponsable(vacante?.responsable)
          && coincideCiudad(vacante?.empresaId) && dentroDeRango(p.fechaPostulacion, rango)
          && coincideEmpresa(vacante?.empresaId) && coincideEstado(p.estado) && coincideCanal(vacante?.oportunidadId)
          && estancado(!ESTADOS_POSTULACION_CERRADOS.has(p.estado), p.updatedAt || p.fechaPostulacion)
          && (!idsCandidato || idsCandidato.has(p.candidatoId));
      }),
      vinculaciones: vinculaciones.filter((v) =>
        coincideModalidad(v.modalidad) && coincideResponsable(vacantesPorId.get(v.vacanteId)?.responsable)
        && coincideCiudad(v.empresaId) && dentroDeRango(v.createdAt, rango)
        && coincideEmpresa(v.empresaId) && coincideEstado(v.estado) && coincideCanal(v.oportunidadId)
        && estancado(ESTADOS_VINCULACION_ABIERTOS.has(v.estado), v.historialEstados?.[0]?.fecha || v.updatedAt || v.createdAt)
        && (!idsCandidato || idsCandidato.has(v.candidatoId))),
    });
  }, [
    oportunidades, vacantes, postulaciones, vinculaciones, candidatos, vacantesPorId, oportunidadPorId, empresasPorId,
    modalidadFiltro, responsableFiltro, ciudadFiltro, empresaFiltro, estadoFiltro, canalFiltro, seguimientoFiltro, busquedaCandidato,
  ]);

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

  // Facturación y clientes (§8.1/§8.2). La facturación por cobrar es "lo que hay ahora": respeta
  // modalidad/responsable/ciudad pero no el período; los ingresos sí son los del período.
  const facturacion = useMemo(() => calcularFacturacionTechLeap({
    facturas,
    recaudos,
    vinculaciones: filtrar(RANGO_VACIO).vinculaciones,
    oportunidades: filtrar(RANGO_VACIO).oportunidades,
    enPeriodo: (fecha) => dentroDeRango(fecha, periodo),
  }), [facturas, recaudos, filtrar, periodo]);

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

  // Conjuntos que se pueden exportar (CSV o Excel). Todos parten de lo ya filtrado en pantalla; los
  // que llevan dinero lo incluyen solo con permiso (mismas reglas que las tarjetas y tablas).
  const hayFiltros = !!(periodo.desde || periodo.hasta || busquedaCandidato.trim())
    || [modalidadFiltro, responsableFiltro, ciudadFiltro, empresaFiltro, estadoFiltro, canalFiltro, seguimientoFiltro].some((v) => v !== FILTRO_TODOS);
  const conjuntosExportables = useMemo(() => {
    const nombreDe = (correo: string) => nombrePorEmail.get(correo) || correo;
    const idsVinculacion = new Set(f.vinculaciones.map((v) => v.id));
    const facturasFiltradas = facturas.filter((fa) => idsVinculacion.has(fa.vinculacionId));

    const idsEmpresa = new Set<string>([...f.oportunidades.map((o) => o.empresaId), ...f.vacantes.map((v) => v.empresaId), ...f.vinculaciones.map((v) => v.empresaId)]);
    const resumenesEmpresa = empresas.filter((e) => idsEmpresa.has(e.id)).map((empresa) => ({
      empresa,
      ciudadNombre: ciudadLabel(empresa.ciudad),
      oportunidades: f.oportunidades.filter((o) => o.empresaId === empresa.id).length,
      vinculaciones: f.vinculaciones.filter((v) => v.empresaId === empresa.id).length,
      estadoTechLeap: [...f.oportunidades].filter((o) => o.empresaId === empresa.id && o.estadoTechLeap)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0]?.estadoTechLeap || '',
    }));

    // Sin filtros se exporta todo el banco de talento; con filtros, los candidatos de lo filtrado.
    const idsCandidatoFiltrados = new Set<string>([...f.postulaciones.map((p) => p.candidatoId), ...f.vinculaciones.map((v) => v.candidatoId)]);
    const candidatosAExportar = hayFiltros ? candidatos.filter((c) => idsCandidatoFiltrados.has(c.id)) : candidatos;
    const postulacionesPorCandidato = new Map<string, string>();
    f.postulaciones.forEach((p) => {
      const previo = postulacionesPorCandidato.get(p.candidatoId);
      const linea = `${p.vacanteTitulo} · ${p.empresaNombre} (${p.estado})`;
      postulacionesPorCandidato.set(p.candidatoId, previo ? `${previo}; ${linea}` : linea);
    });

    const conjuntos: {
      clave: string; nombre: string; icono: typeof Handshake; cantidad: number; armar: () => Promise<TablaExportable>;
    }[] = [
      { clave: 'empresas', nombre: 'Empresas', icono: Building2, cantidad: resumenesEmpresa.length, armar: async () => tablaEmpresas(resumenesEmpresa) },
      { clave: 'oportunidades', nombre: 'Oportunidades', icono: Handshake, cantidad: f.oportunidades.length, armar: async () => tablaOportunidades(f.oportunidades, puedeVerValores) },
      { clave: 'vacantes', nombre: 'Vacantes', icono: UserSearch, cantidad: f.vacantes.length, armar: async () => tablaVacantes(f.vacantes, puedeVerValoresVinculacion) },
      { clave: 'candidatos', nombre: 'Candidatos', icono: IdCard, cantidad: candidatosAExportar.length, armar: async () => tablaCandidatos(candidatosAExportar, postulacionesPorCandidato) },
      { clave: 'postulaciones', nombre: 'Procesos de selección', icono: ClipboardList, cantidad: f.postulaciones.length, armar: async () => tablaPostulaciones(f.postulaciones) },
      { clave: 'vinculaciones', nombre: 'Vinculaciones', icono: UserCheck, cantidad: f.vinculaciones.length, armar: async () => tablaVinculaciones(f.vinculaciones, puedeVerValoresVinculacion) },
      {
        clave: 'actividades', nombre: 'Actividades', icono: MessagesSquare, cantidad: -1,
        armar: async () => {
          const ids = new Set<string>([...f.oportunidades.map((o) => o.id), ...f.vacantes.map((v) => v.id), ...f.vinculaciones.map((v) => v.id), ...idsCandidatoFiltrados]);
          const todas = await cargarActividadesTechLeap();
          return tablaActividades(todas.filter((a) => dentroDeRango(a.createdAt.toISOString(), periodo) && (!hayFiltros || ids.has(a.entidadId))), nombreDe);
        },
      },
      ...(puedeVerValoresVinculacion
        ? [{ clave: 'facturacion', nombre: 'Facturación', icono: Wallet, cantidad: facturasFiltradas.length, armar: async () => tablaFacturacion(facturasFiltradas, recaudos) }]
        : []),
    ];
    return conjuntos;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [f, facturas, recaudos, empresas, candidatos, hayFiltros, periodo, nombrePorEmail, puedeVerValores, puedeVerValoresVinculacion]);

  const exportar = async (conjunto: (typeof conjuntosExportables)[number], formato: FormatoExportacion) => {
    try {
      const tabla = await conjunto.armar();
      if (tabla.filas.length === 0) {
        toast.info(`No hay ${conjunto.nombre.toLowerCase()} para exportar con los filtros actuales.`);
        return;
      }
      await descargarTabla(tabla, formato);
      toast.success(`${conjunto.nombre}: ${tabla.filas.length} ${tabla.filas.length === 1 ? 'registro exportado' : 'registros exportados'}`);
    } catch (err) {
      toast.error('No se pudo exportar', { description: err instanceof Error ? err.message : 'Error desconocido' });
    }
  };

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
      facturacion,
      mostrarValoresVinculacion: puedeVerValoresVinculacion,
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

  const hallazgoTiempos =
    kpis.procesosSinMovimiento > 0 ? (
      <>
        <Destacado>{plural(kpis.procesosSinMovimiento, 'proceso')}</Destacado> sin movimiento en {DIAS_SIN_MOVIMIENTO}+ días.
      </>
    ) : (
      'Ningún proceso activo lleva más de una semana quieto.'
    );
  const hallazgoFacturacion =
    facturacion.facturasConNovedad > 0 ? (
      <>
        <Destacado>{plural(facturacion.facturasConNovedad, 'factura')}</Destacado> con novedad por resolver.
      </>
    ) : facturacion.empresasConVinculacion > 0 ? (
      <>
        <Destacado>{fmtPct(pct(facturacion.empresasRecurrentes, facturacion.empresasConVinculacion))}</Destacado> de las empresas con vinculaciones ya repitió.
      </>
    ) : (
      'Sin novedades de facturación.'
    );
  const hallazgoEquipo =
    totalPendientes > 0 ? (
      <>
        Hay <Destacado>{plural(totalPendientes, 'pendiente')}</Destacado> repartidos entre las funciones del área.
      </>
    ) : (
      'Todas las funciones del área están al día.'
    );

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
          {
            id: 'empresa',
            label: 'Empresa',
            valor: empresaFiltro,
            todos: 'Todas las empresas',
            opciones: empresasDisponibles,
            onChange: setEmpresaFiltro,
          },
          {
            id: 'estado',
            label: 'Estado del proceso',
            valor: estadoFiltro,
            todos: 'Todos los estados',
            opciones: estadosDisponibles,
            onChange: setEstadoFiltro,
          },
          {
            id: 'canal',
            label: 'Fuente de prospección',
            valor: canalFiltro,
            todos: 'Todas las fuentes',
            opciones: CANALES_PROSPECCION_TECH_LEAP.map((c) => ({ value: c, label: c })),
            onChange: setCanalFiltro,
          },
          {
            id: 'seguimiento',
            label: 'Seguimiento',
            valor: seguimientoFiltro,
            todos: 'Todos los procesos',
            opciones: [{ value: 'estancados', label: `Sin movimiento (${DIAS_SIN_MOVIMIENTO}+ días)` }],
            onChange: setSeguimientoFiltro,
          },
        ]}
        busqueda={{ valor: busquedaCandidato, onChange: setBusquedaCandidato, placeholder: 'Candidato o habilidad…' }}
        acciones={
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" className="h-9 gap-1.5 bg-card px-3 text-xs">
                <Download className="!size-3.5" />
                Descargas
                <ChevronDown className="!size-3.5 opacity-60" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-64">
              <DropdownMenuLabel className="text-[11px] font-medium text-muted-foreground">Exportar datos · respetan los filtros</DropdownMenuLabel>
              {conjuntosExportables.map((c) => (
                <DropdownMenuSub key={c.clave}>
                  <DropdownMenuSubTrigger disabled={c.cantidad === 0} className="gap-2 text-xs">
                    <c.icono className="h-4 w-4" />
                    <span className="flex-1">{c.nombre}</span>
                    {c.cantidad >= 0 && <span className="text-[11px] tabular-nums text-muted-foreground">{c.cantidad}</span>}
                  </DropdownMenuSubTrigger>
                  <DropdownMenuSubContent>
                    <DropdownMenuItem className="text-xs" onSelect={() => void exportar(c, 'xlsx')}>
                      <FileSpreadsheet className="mr-2 h-4 w-4" /> Excel (.xlsx)
                    </DropdownMenuItem>
                    <DropdownMenuItem className="text-xs" onSelect={() => void exportar(c, 'csv')}>
                      <Download className="mr-2 h-4 w-4" /> CSV
                    </DropdownMenuItem>
                  </DropdownMenuSubContent>
                </DropdownMenuSub>
              ))}
              <DropdownMenuSeparator />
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
          {(modo) => <GraficaColumnas datos={pipeline} modo={modo} nombreValor="Oportunidades" />}
        </MetricPanel>

        <MetricPanel
          indice={1}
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
            ) : (
              'Todavía no hay entrevistas registradas en el período.'
            )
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
              resumen={tiempoCubrirVacante.promedio !== null ? `Cubrir una vacante: ${fmtDias(tiempoCubrirVacante.promedio)}` : 'Sin datos suficientes'}
              visual={<MiniColumnas valores={tiempos.map((t) => t.valor ?? 0)} etiquetas={tiempos.map((t) => t.etiqueta)} />}
              onClick={() => setDetalle('tiempos')}
            />
            <FilaDetalleMetrica
              icon={Wallet}
              title="Facturación y clientes"
              resumen={puedeVerValoresVinculacion ? `${fmtCOP(facturacion.valorPorCobrar)} por cobrar` : plural(facturacion.clientesActivos, 'cliente activo', 'clientes activos')}
              visual={
                puedeVerValoresVinculacion ? (
                  <MiniColumnas valores={facturacion.ingresosPorModalidad.map((m) => m.valor)} etiquetas={facturacion.ingresosPorModalidad.map((m) => m.modalidad)} />
                ) : undefined
              }
              onClick={() => setDetalle('facturacion')}
            />
            <FilaDetalleMetrica
              icon={Users}
              title="Desglose del equipo"
              resumen={totalPendientes > 0 ? plural(totalPendientes, 'pendiente') : 'Todo al día'}
              visual={<MiniColumnas valores={pendientesPorFuncion.map((p) => p.pendientes)} etiquetas={pendientesPorFuncion.map((p) => p.funcion)} />}
              onClick={() => setDetalle('equipo')}
            />
          </div>
        </section>
      </div>

      <PanelLateralMetrica
        open={detalle === 'tiempos'}
        onOpenChange={(abierto) => { if (!abierto) setDetalle(null); }}
        icon={Clock}
        title="Tiempos de ciclo"
        description="Promedios en días calendario, sobre los procesos con historial"
        hallazgo={hallazgoTiempos}
      >
        <div className="flex flex-col gap-5">
          <GraficaBarrasH
            datos={tiempos.map((t) => ({ etiqueta: t.etiqueta, valor: t.valor ?? 0 }))}
            modo="panel"
            nombreValor="Días promedio"
            formatoValor={fmtDias}
            anchoEtiqueta={150}
            altoFila={48}
          />
          <dl className="flex flex-col divide-y divide-border/60">
            {tiempos.map((t) => (
              <div key={t.etiqueta} className="flex items-baseline justify-between gap-3 py-3 first:pt-0">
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
        </div>
      </PanelLateralMetrica>

      <PanelLateralMetrica
        open={detalle === 'facturacion'}
        onOpenChange={(abierto) => { if (!abierto) setDetalle(null); }}
        icon={Wallet}
        title="Facturación y clientes"
        description={puedeVerValoresVinculacion ? 'Por cobrar es el saldo actual; los ingresos son lo recaudado en el período' : 'Tu función no ve montos: se muestran solo cantidades'}
        hallazgo={hallazgoFacturacion}
      >
        <div className="flex flex-col gap-5">
          <dl className="grid grid-cols-2 gap-3">
            {[
              { etiqueta: 'Por cobrar', detalle: plural(facturacion.facturasPorCobrar, 'factura'), valor: puedeVerValoresVinculacion ? fmtCOP(facturacion.valorPorCobrar) : '•••' },
              { etiqueta: 'Ingresos del período', detalle: 'Recaudos registrados', valor: puedeVerValoresVinculacion ? fmtCOP(facturacion.ingresosPeriodo) : '•••' },
              { etiqueta: 'Clientes activos', detalle: 'Activo o con vinculación en curso', valor: String(facturacion.clientesActivos) },
              { etiqueta: 'Empresas recurrentes', detalle: `De ${plural(facturacion.empresasConVinculacion, 'empresa')} con vinculaciones`, valor: String(facturacion.empresasRecurrentes) },
            ].map((fila) => (
              <div key={fila.etiqueta} className="rounded-lg border border-border bg-muted/30 px-3 py-3">
                <dt className="text-[11px] text-muted-foreground">{fila.etiqueta}</dt>
                <dd className="mt-1 text-xl font-semibold tabular-nums text-foreground">{fila.valor}</dd>
                <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{fila.detalle}</p>
              </div>
            ))}
          </dl>
          <div>
            <p className="mb-2 text-xs font-medium text-muted-foreground">Ingresos por modalidad</p>
            {puedeVerValoresVinculacion ? (
              <GraficaColumnas
                datos={facturacion.ingresosPorModalidad.map((m) => ({ etiqueta: m.modalidad, valor: m.valor }))}
                modo="panel"
                nombreValor="Ingresos"
                formatoValor={fmtCOP}
                altura={220}
              />
            ) : (
              <p className="rounded-lg border border-dashed border-border py-6 text-center text-xs text-muted-foreground">Los montos están ocultos para tu función.</p>
            )}
            <p className="mt-2 text-[11px] text-muted-foreground">Solo Staffing factura directamente; las otras modalidades aparecen en cero.</p>
          </div>
        </div>
      </PanelLateralMetrica>

      <PanelLateralMetrica
        open={detalle === 'equipo'}
        onOpenChange={(abierto) => { if (!abierto) setDetalle(null); }}
        icon={Users}
        title="Desglose del equipo"
        description="Por responsable y canal respetan los filtros; Pendientes muestra lo que hay ahora mismo"
        hallazgo={hallazgoEquipo}
      >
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
            <div className="flex flex-col gap-4">
              {resultadosPorResponsable.length > 0 && (
                <GraficaBarrasH
                  datos={resultadosPorResponsable.slice(0, 8).map((r) => ({ etiqueta: nombreResponsable(r.responsable), valor: r.total, valor2: r.ganadas }))}
                  modo="panel"
                  nombreValor="Oportunidades"
                  nombreValor2="Ganadas"
                  anchoEtiqueta={120}
                />
              )}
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
            </div>
          )}
          {pestana === 'canal' && (
            <div className="flex flex-col gap-4">
              {desempenoPorCanal.length > 0 && (
                <GraficaBarrasH
                  datos={desempenoPorCanal.slice(0, 8).map((c) => ({ etiqueta: c.canal, valor: c.total, valor2: c.ganadas }))}
                  modo="panel"
                  nombreValor="Oportunidades"
                  nombreValor2="Ganadas"
                  anchoEtiqueta={120}
                />
              )}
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
            </div>
          )}
          {pestana === 'pendientes' && (
            <div className="flex flex-col gap-4">
              <GraficaBarrasH
                datos={pendientesPorFuncion.map((p) => ({ etiqueta: p.funcion, valor: p.pendientes }))}
                modo="panel"
                nombreValor="Pendientes"
                anchoEtiqueta={140}
              />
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
            </div>
          )}
        </PestanasMetrica>
      </PanelLateralMetrica>
    </div>
  );
}

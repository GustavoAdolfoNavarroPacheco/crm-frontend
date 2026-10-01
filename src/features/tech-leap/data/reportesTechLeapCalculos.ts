// Cálculos de Reportes de Tech Leap (§8 del levantamiento), separados de la pantalla para poder
// probarlos y para que ReportesTechLeapPage solo arme la vista. Funciones puras: reciben datos ya
// cargados y devuelven números; `ahora` se inyecta para que las pruebas no dependan del reloj.

import { dentroDeRango, promedio, type RangoFechas } from '@/components/shared/metricas/formatos';
import { FUNCIONES_TECH_LEAP, type FuncionTechLeap } from '@/lib/permissions';
import { ETAPAS_OPORTUNIDAD_ACTIVAS, DIAS_SIN_MOVIMIENTO_TECH_LEAP, type OportunidadTechLeap, type MetricasTechLeap } from './oportunidadesData';
import { ESTADOS_VACANTE_ACTIVOS, type Vacante } from './vacantesData';
import { resumirEmbudoSeleccion, type Postulacion } from './postulacionesData';
import type { Vinculacion } from './vinculacionesData';
import type { Candidato } from './candidatosData';
import type { FacturaTechLeap } from './facturasTechLeapData';
import { AREA_APROBADORA_POR_TIPO, type DocumentoFormalizacion } from './documentosFormalizacionData';

export const ESTADOS_VINCULACION_EFECTIVOS = new Set(['Vinculado', 'Finalizado']);
/** Postulaciones que ya terminaron (no cuentan como "sin seguimiento"). */
const ESTADOS_POSTULACION_CERRADOS = new Set(['Vinculado', 'No seleccionado', 'Retirado']);
/** Vinculaciones aún en trámite. */
const ESTADOS_VINCULACION_ABIERTOS = new Set(['Pendiente de documentos', 'En validación', 'Pendiente de acuerdo o contrato', 'Listo para vinculación']);
const MS_POR_DIA = 24 * 60 * 60 * 1000;

export function diasDesde(fecha: string | Date, ahora: number = Date.now()): number {
  return Math.floor((ahora - new Date(fecha).getTime()) / MS_POR_DIA);
}

const promedioRedondeado = (dias: number[]): number | null => {
  const p = promedio(dias);
  return p === null ? null : Math.round(p);
};

export interface TiempoPromedio {
  promedio: number | null;
  /** Cuántos casos entraron en el promedio. */
  muestra: number;
}

export function promedioDeDias(dias: number[]): TiempoPromedio {
  return { promedio: promedioRedondeado(dias), muestra: dias.length };
}

// ---------- Filtros ----------

export interface CriteriosReportes {
  modalidad: string;
  responsable: string;
  ciudad: string;
  empresa: string;
  estado: string;
  canal: string;
  /** Solo procesos abiertos quietos DIAS_SIN_MOVIMIENTO+ días. */
  soloSinMovimiento: boolean;
  /** Candidato o habilidad (texto libre). */
  candidato: string;
}

export interface DatosReportes {
  oportunidades: OportunidadTechLeap[];
  vacantes: Vacante[];
  postulaciones: Postulacion[];
  vinculaciones: Vinculacion[];
  candidatos: Candidato[];
  /** Ciudad de cada empresa (las oportunidades y vacantes solo guardan el id de la empresa). */
  ciudadPorEmpresa: Map<string, string | undefined>;
}

export interface DatosFiltrados {
  oportunidades: OportunidadTechLeap[];
  vacantes: Vacante[];
  postulaciones: Postulacion[];
  vinculaciones: Vinculacion[];
}

/**
 * Devuelve una función que filtra las cuatro entidades para un rango dado (el período elegido o el
 * anterior, para la variación de los KPIs). Ciudad y Responsable de Postulaciones/Vinculaciones se
 * resuelven vía su Vacante (no tienen esos campos propios), salvo la empresa de la Vinculación, que
 * trae `empresaId` propio. `todos` es el valor que significa «sin filtro» en cada criterio.
 */
export function crearFiltroReportes(datos: DatosReportes, c: CriteriosReportes, todos: string, ahora: number = Date.now()) {
  const { oportunidades, vacantes, postulaciones, vinculaciones, candidatos, ciudadPorEmpresa } = datos;
  const vacantesPorId = new Map(vacantes.map((v) => [v.id, v]));
  const oportunidadPorId = new Map(oportunidades.map((op) => [op.id, op]));

  const coincideCiudad = (empresaId: string | undefined) => c.ciudad === todos || (empresaId ? ciudadPorEmpresa.get(empresaId) === c.ciudad : false);
  const coincideModalidad = (m: string | undefined) => c.modalidad === todos || m === c.modalidad;
  const coincideResponsable = (r: string | undefined) => c.responsable === todos || r === c.responsable;
  const coincideEmpresa = (id: string | undefined) => c.empresa === todos || id === c.empresa;
  const coincideEstado = (e: string | undefined) => c.estado === todos || e === c.estado;
  // La fuente de prospección vive en la Oportunidad; las demás entidades la heredan de la suya.
  const coincideCanal = (oportunidadId: string | undefined) =>
    c.canal === todos || (oportunidadId ? oportunidadPorId.get(oportunidadId)?.canalProspeccion === c.canal : false);
  const estancado = (activo: boolean, fecha: string | Date | undefined) =>
    !c.soloSinMovimiento || (activo && !!fecha && diasDesde(fecha, ahora) >= DIAS_SIN_MOVIMIENTO_TECH_LEAP);

  // Candidato o habilidad: los candidatos que coinciden y lo que cuelga de ellos.
  const texto = c.candidato.trim().toLowerCase();
  const idsCandidato = texto
    ? new Set(candidatos.filter((x) => [x.nombreCompleto, x.documento, x.habilidadesTecnicas].some((v) => (v || '').toLowerCase().includes(texto))).map((x) => x.id))
    : null;
  const idsVacanteConCandidato = idsCandidato ? new Set(postulaciones.filter((p) => idsCandidato.has(p.candidatoId)).map((p) => p.vacanteId)) : null;
  const idsOportunidadConCandidato = idsVacanteConCandidato
    ? new Set(Array.from(idsVacanteConCandidato).map((id) => vacantesPorId.get(id)?.oportunidadId).filter((id): id is string => !!id))
    : null;

  return (rango: RangoFechas): DatosFiltrados => ({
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
}

// ---------- Indicadores ----------

/** Tiempo para cubrir una vacante (§8.2): entre su creación y la primera vez que quedó «Cubierta».
 * Las que no tienen ese evento en el historial se excluyen (no cuentan como 0). */
export function tiempoCubrirVacante(vacantes: Vacante[], fechasCubrimiento: Map<string, Date>): TiempoPromedio {
  const dias: number[] = [];
  vacantes.forEach((v) => {
    if (v.estado !== 'Cubierta') return;
    const fechaCubierta = fechasCubrimiento.get(v.id);
    if (!fechaCubierta) return;
    const dif = (fechaCubierta.getTime() - new Date(v.createdAt).getTime()) / MS_POR_DIA;
    if (dif >= 0) dias.push(dif);
  });
  return promedioDeDias(dias);
}

export interface KpisReportes {
  empresasContactadas: number;
  oportunidadesGeneradas: number;
  vacantesActivas: number;
  candidatosPresentados: number;
  entrevistasRealizadas: number;
  pruebasTecnicas: number;
  candidatosSeleccionados: number;
  candidatosVinculados: number;
  vinculacionesEfectivas: number;
  tasaConversion: number;
  procesosSinMovimiento: number;
  ganadasConVinculacion: number;
}

export function calcularKpisReportes(f: DatosFiltrados, metricas: Pick<MetricasTechLeap, 'cantidadGanadas'>, ahora: number = Date.now()): KpisReportes {
  // "Empresas contactadas" = empresas distintas con al menos una oportunidad con estado Tech Leap.
  const empresasContactadas = new Set(f.oportunidades.filter((op) => !!op.estadoTechLeap).map((op) => op.empresaId)).size;
  const vinculacionesEfectivas = f.vinculaciones.filter((v) => ESTADOS_VINCULACION_EFECTIVOS.has(v.estado)).length;
  // % de oportunidades GANADAS con al menos una vinculación efectiva (no «vinculaciones ÷ ganadas»,
  // que podía superar el 100 %: una ganada genera varias vacantes).
  const idsGanadas = new Set(f.oportunidades.filter((op) => op.etapa === 'Ganada').map((op) => op.id));
  const idsGanadasConVinculacion = new Set(
    f.vinculaciones.filter((v) => ESTADOS_VINCULACION_EFECTIVOS.has(v.estado) && idsGanadas.has(v.oportunidadId)).map((v) => v.oportunidadId),
  );
  const tasaConversion = metricas.cantidadGanadas > 0 ? Math.round((idsGanadasConVinculacion.size / metricas.cantidadGanadas) * 100) : 0;
  const opSinMovimiento = f.oportunidades.filter((op) => ETAPAS_OPORTUNIDAD_ACTIVAS.has(op.etapa) && diasDesde(op.updatedAt || op.createdAt, ahora) >= DIAS_SIN_MOVIMIENTO_TECH_LEAP).length;
  const vacSinMovimiento = f.vacantes.filter((v) => ESTADOS_VACANTE_ACTIVOS.has(v.estado) && diasDesde(v.updatedAt || v.createdAt, ahora) >= DIAS_SIN_MOVIMIENTO_TECH_LEAP).length;
  // Proceso de selección contado por historial: quien pasó por una etapa sigue contando aunque
  // después haya salido del proceso.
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
}

export interface ResultadoResponsable { responsable: string; total: number; ganadas: number; perdidas: number; valorGanado: number }

/** Resultados por responsable (§8.2), sobre las oportunidades. */
export function resultadosPorResponsable(oportunidades: OportunidadTechLeap[]): ResultadoResponsable[] {
  const mapa = new Map<string, ResultadoResponsable>();
  oportunidades.forEach((op) => {
    const key = op.responsable || 'Sin asignar';
    const entry = mapa.get(key) ?? { responsable: key, total: 0, ganadas: 0, perdidas: 0, valorGanado: 0 };
    entry.total += 1;
    if (op.etapa === 'Ganada') { entry.ganadas += 1; entry.valorGanado += op.valorEstimado || 0; }
    if (op.etapa === 'Perdida') entry.perdidas += 1;
    mapa.set(key, entry);
  });
  return Array.from(mapa.values()).sort((a, b) => b.total - a.total);
}

export interface ResultadoCanal { canal: string; total: number; ganadas: number }

/** Desempeño por canal de prospección (§8.2): sin canal cae en «Sin especificar». */
export function desempenoPorCanal(oportunidades: OportunidadTechLeap[]): ResultadoCanal[] {
  const mapa = new Map<string, ResultadoCanal>();
  oportunidades.forEach((op) => {
    const key = op.canalProspeccion || 'Sin especificar';
    const entry = mapa.get(key) ?? { canal: key, total: 0, ganadas: 0 };
    entry.total += 1;
    if (op.etapa === 'Ganada') entry.ganadas += 1;
    mapa.set(key, entry);
  });
  return Array.from(mapa.values()).sort((a, b) => b.total - a.total);
}

export interface PendienteFuncion { funcion: FuncionTechLeap; pendientes: number; detalle: string }

/** Pendientes por función (§13.3): lo que le falta a cada función AHORA — a propósito NO respeta los
 * filtros (filtrar por fecha ocultaría trabajo pendiente real). */
export function pendientesPorFuncion(
  datos: { oportunidades: OportunidadTechLeap[]; vacantes: Vacante[]; documentosEnRevision: DocumentoFormalizacion[]; facturas: FacturaTechLeap[] },
  ahora: number = Date.now(),
): PendienteFuncion[] {
  const dias = DIAS_SIN_MOVIMIENTO_TECH_LEAP;
  const oportunidadesSinMovimiento = datos.oportunidades.filter(
    (op) => ETAPAS_OPORTUNIDAD_ACTIVAS.has(op.etapa) && diasDesde(op.updatedAt || op.createdAt, ahora) >= dias,
  ).length;
  const vacantesSinMovimiento = datos.vacantes.filter(
    (v) => ESTADOS_VACANTE_ACTIVOS.has(v.estado) && diasDesde(v.updatedAt || v.createdAt, ahora) >= dias,
  ).length;
  const documentosPorFuncion = new Map<FuncionTechLeap, number>();
  datos.documentosEnRevision.forEach((d) => {
    const funcion = AREA_APROBADORA_POR_TIPO[d.tipo];
    documentosPorFuncion.set(funcion, (documentosPorFuncion.get(funcion) || 0) + 1);
  });
  const facturasPendientes = datos.facturas.filter(
    (fa) => fa.estado === 'Pendiente de habilitación' || fa.estado === 'Pendiente de facturar' || fa.estado === 'Con novedad',
  ).length;

  const detalle: Record<FuncionTechLeap, { pendientes: number; detalle: string }> = {
    Comercial: { pendientes: oportunidadesSinMovimiento, detalle: `Oportunidades sin movimiento en ${dias}+ días` },
    Operativo: { pendientes: vacantesSinMovimiento, detalle: `Vacantes sin movimiento en ${dias}+ días` },
    'Administrativa/Jurídica': { pendientes: documentosPorFuncion.get('Administrativa/Jurídica') || 0, detalle: 'Documentos esperando su aprobación' },
    Financiera: { pendientes: facturasPendientes, detalle: 'Facturas por gestionar' },
    Líderes: { pendientes: documentosPorFuncion.get('Líderes') || 0, detalle: 'Documentos tipo "Otro" esperando aprobación' },
  };
  return FUNCIONES_TECH_LEAP.map((funcion) => ({ funcion, ...detalle[funcion] }));
}

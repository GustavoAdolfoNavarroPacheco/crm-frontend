// Requisitos para avanzar de etapa (levantamiento §5.2: «evitando que los procesos avancen sin
// cumplir los requisitos necesarios»). Funciones puras: devuelven la lista de lo que FALTA (vacía =
// puede avanzar). Los stores las aplican al cambiar de etapa/estado y lanzan
// `RequisitosPendientesError`; quien tiene función Líderes (o acceso total) puede avanzar igual
// pasando `omitirRequisitos`, y la excepción queda escrita en el historial.
//
// Alcance: es una barrera de la aplicación (y del asistente en el servidor), no de firestore.rules
// — las reglas no pueden consultar otros documentos para evaluar estos requisitos.
//
// Espejo de functions/techLeapAcciones.js (faltantesXxx): si cambia una regla, cambia en ambos.
//
// Nota de diseño: «Perfiles enviados» NO exige una vacante con candidatos presentados porque en el
// CRM las vacantes solo existen a partir de una oportunidad Ganada (VacanteDialog); exigirlo
// bloquearía todas las oportunidades en esa etapa.

import type { OportunidadTechLeap, EtapaOportunidadTechLeap } from './oportunidadesData';
import type { Postulacion, EstadoPostulacion } from './postulacionesData';
import type { Vinculacion, EstadoVinculacion } from './vinculacionesData';
import type { Vacante, EstadoVacante } from './vacantesData';

export class RequisitosPendientesError extends Error {
  readonly faltantes: string[];

  constructor(faltantes: string[]) {
    super(`Faltan requisitos para avanzar: ${faltantes.join('; ')}.`);
    this.name = 'RequisitosPendientesError';
    this.faltantes = faltantes;
  }
}

export function esRequisitosPendientesError(err: unknown): err is RequisitosPendientesError {
  return err instanceof RequisitosPendientesError;
}

/** Opciones que aceptan los cambios de etapa/estado de los stores. */
export interface OpcionesCambioEtapa {
  /** Solo Líderes o acceso total: avanza aunque falten requisitos (queda en el historial). */
  omitirRequisitos?: boolean;
}

/** Motivo para el historial cuando se avanza saltándose requisitos. */
export function motivoConExcepcion(motivo: string | undefined, faltantes: string[]): string {
  return `Excepción a requisitos (${faltantes.join('; ')}).${motivo?.trim() ? ` ${motivo.trim()}` : ''}`;
}

/** Si faltan requisitos y no se pidió omitirlos, lanza; si se omiten, devuelve el motivo con la excepción. */
export function aplicarRequisitos(faltantes: string[], opciones: OpcionesCambioEtapa | undefined, motivo: string | undefined): string | undefined {
  if (faltantes.length === 0) return motivo;
  if (!opciones?.omitirRequisitos) throw new RequisitosPendientesError(faltantes);
  return motivoConExcepcion(motivo, faltantes);
}

export function requisitosOportunidad(op: Pick<OportunidadTechLeap, 'modalidad' | 'valorEstimado' | 'contactoNombre' | 'contactoEmail'>, etapaNueva: EtapaOportunidadTechLeap): string[] {
  if (etapaNueva !== 'Ganada') return [];
  const faltan: string[] = [];
  if (!op.modalidad) faltan.push('definir la modalidad de vinculación');
  if (!(Number(op.valorEstimado) > 0)) faltan.push('registrar un valor estimado mayor a cero');
  if (!op.contactoNombre?.trim() || !op.contactoEmail?.trim()) faltan.push('completar el contacto (nombre y correo)');
  return faltan;
}

const ESTADOS_CON_ENTREVISTA = new Set<EstadoPostulacion>(['En entrevista', 'En prueba técnica']);

export function requisitosPostulacion(p: Pick<Postulacion, 'estado' | 'historialEstados'>, estadoNuevo: EstadoPostulacion): string[] {
  if (estadoNuevo !== 'Seleccionado') return [];
  const pasoPorEntrevista = ESTADOS_CON_ENTREVISTA.has(p.estado) || (p.historialEstados ?? []).some((e) => ESTADOS_CON_ENTREVISTA.has(e.estado));
  return pasoPorEntrevista ? [] : ['que el candidato haya pasado por entrevista o prueba técnica'];
}

const ESTADOS_DOCUMENTO_OK = new Set(['Aprobado', 'Firmado']);
const ESTADOS_QUE_EXIGEN_REQUISITOS = new Set<EstadoVinculacion>(['Listo para vinculación', 'Vinculado']);

export function requisitosVinculacion(
  v: Pick<Vinculacion, 'modalidad' | 'valorAcordado' | 'fechaInicioFacturacion' | 'periodicidadFacturacion'>,
  estadoNuevo: EstadoVinculacion,
  documentos: { estado: string }[],
): string[] {
  if (!ESTADOS_QUE_EXIGEN_REQUISITOS.has(estadoNuevo)) return [];
  const faltan: string[] = [];
  if (documentos.length === 0) faltan.push('cargar los documentos de formalización');
  else if (documentos.some((d) => !ESTADOS_DOCUMENTO_OK.has(d.estado))) faltan.push('que todos los documentos estén aprobados o firmados');
  if (v.modalidad === 'Staffing') {
    if (!(Number(v.valorAcordado) > 0)) faltan.push('registrar el valor acordado');
    if (!v.periodicidadFacturacion) faltan.push('definir la periodicidad de facturación');
    if (!v.fechaInicioFacturacion) faltan.push('definir la fecha de inicio de facturación');
  }
  return faltan;
}

export function requisitosVacante(estadoNuevo: EstadoVacante, postulaciones: Pick<Postulacion, 'estado'>[]): string[] {
  if (estadoNuevo !== 'Cubierta') return [];
  return postulaciones.some((p) => p.estado === 'Seleccionado' || p.estado === 'Vinculado') ? [] : ['tener al menos un candidato seleccionado o vinculado'];
}

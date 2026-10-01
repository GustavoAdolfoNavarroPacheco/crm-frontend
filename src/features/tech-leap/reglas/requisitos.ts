// Requisitos para avanzar de etapa (levantamiento §5.2). Funciones puras: devuelven lo que FALTA
// (lista vacía = puede avanzar). FUENTE ÚNICA para la web (requisitosEtapaTechLeap.ts) y para el
// asistente en el servidor (functions/reglasTechLeap.generado.js).
//
// «Perfiles enviados» NO exige una vacante con candidatos presentados: en el CRM las vacantes solo
// existen a partir de una oportunidad Ganada, así que bloquearía todas las oportunidades ahí.

export interface DatosRequisitosOportunidad {
  modalidad?: string;
  valorEstimado?: number | string;
  contactoNombre?: string;
  contactoEmail?: string;
}

export function requisitosOportunidad(op: DatosRequisitosOportunidad, etapaNueva: string): string[] {
  if (etapaNueva !== 'Ganada') return [];
  const faltan: string[] = [];
  if (!op.modalidad) faltan.push('definir la modalidad de vinculación');
  if (!(Number(op.valorEstimado) > 0)) faltan.push('registrar un valor estimado mayor a cero');
  if (!String(op.contactoNombre || '').trim() || !String(op.contactoEmail || '').trim()) faltan.push('completar el contacto (nombre y correo)');
  return faltan;
}

const ESTADOS_CON_ENTREVISTA = new Set(['En entrevista', 'En prueba técnica']);

export function requisitosPostulacion(p: { estado: string; historialEstados?: { estado: string }[] }, estadoNuevo: string): string[] {
  if (estadoNuevo !== 'Seleccionado') return [];
  const pasoPorEntrevista = ESTADOS_CON_ENTREVISTA.has(p.estado) || (p.historialEstados ?? []).some((e) => ESTADOS_CON_ENTREVISTA.has(e.estado));
  return pasoPorEntrevista ? [] : ['que el candidato haya pasado por entrevista o prueba técnica'];
}

const ESTADOS_DOCUMENTO_OK = new Set(['Aprobado', 'Firmado']);
const ESTADOS_QUE_EXIGEN_REQUISITOS = new Set(['Listo para vinculación', 'Vinculado']);

export interface DatosRequisitosVinculacion {
  modalidad?: string;
  valorAcordado?: number | string;
  fechaInicioFacturacion?: string;
  periodicidadFacturacion?: string;
}

export function requisitosVinculacion(v: DatosRequisitosVinculacion, estadoNuevo: string, documentos: { estado: string }[]): string[] {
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

export function requisitosVacante(estadoNuevo: string, postulaciones: { estado: string }[]): string[] {
  if (estadoNuevo !== 'Cubierta') return [];
  return postulaciones.some((p) => p.estado === 'Seleccionado' || p.estado === 'Vinculado') ? [] : ['tener al menos un candidato seleccionado o vinculado'];
}

/** Motivo para el historial cuando un Líder avanza saltándose requisitos. */
export function motivoConExcepcion(motivo: string | undefined | null, faltantes: string[]): string {
  const extra = motivo && String(motivo).trim() ? ` ${String(motivo).trim()}` : '';
  return `Excepción a requisitos (${faltantes.join('; ')}).${extra}`;
}

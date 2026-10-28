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

/** Texto del requisito de Cliente formal (RUT / Cámara de Comercio). La pantalla, el store y el asistente usan este mismo. */
export const REQUISITO_CLIENTE_FORMAL = 'que la empresa tenga un Cliente formal: un contacto registrado con su RUT y su Cámara de Comercio adjuntos';

/** Un Cliente es formal cuando tiene adjuntos el RUT Y la Cámara de Comercio (G-10). Es lo que exige «Listo para vinculación». */
export function clienteEsFormal(cliente: { rutArchivo?: unknown; camaraComercioArchivo?: unknown } | null | undefined): boolean {
  const adjunto = (v: unknown) => typeof v === 'string' && v.trim() !== '';
  return !!cliente && adjunto(cliente.rutArchivo) && adjunto(cliente.camaraComercioArchivo);
}

/** «Listo para vinculación» exige un Cliente formal de la empresa. La usan la pantalla (para bloquear el guardado) y `requisitosVinculacion` (store). */
export const faltaClienteFormal = (estadoNuevo: string, tieneClienteFormal: boolean | undefined): boolean => estadoNuevo === 'Listo para vinculación' && !tieneClienteFormal;

/** Tipo del documento que exige la modalidad Aprendiz SENA (G-09): el contrato de aprendizaje, aprobado por Administrativa/Jurídica. */
export const TIPO_CONTRATO_APRENDIZAJE = 'Contrato de aprendizaje';

export interface DatosRequisitosVinculacion {
  /** ¿La empresa ya tiene un Cliente formal? Quien llama lo consulta; si no lo dice, se asume que no. */
  tieneClienteFormal?: boolean;
  modalidad?: string;
  valorAcordado?: number | string;
  fechaInicioFacturacion?: string;
  periodicidadFacturacion?: string;
}

export function requisitosVinculacion(v: DatosRequisitosVinculacion, estadoNuevo: string, documentos: { estado: string; tipo?: string }[]): string[] {
  if (!ESTADOS_QUE_EXIGEN_REQUISITOS.has(estadoNuevo)) return [];
  const faltan: string[] = [];
  if (documentos.length === 0) faltan.push('cargar los documentos de formalización');
  else if (documentos.some((d) => !ESTADOS_DOCUMENTO_OK.has(d.estado))) faltan.push('que todos los documentos estén aprobados o firmados');
  if (faltaClienteFormal(estadoNuevo, v.tieneClienteFormal)) faltan.push(REQUISITO_CLIENTE_FORMAL);
  // Aprendiz SENA: además de los documentos de formalización, el contrato de aprendizaje debe existir y estar aprobado o firmado (G-09).
  if (v.modalidad === 'Aprendiz SENA' && !documentos.some((d) => d.tipo === TIPO_CONTRATO_APRENDIZAJE && ESTADOS_DOCUMENTO_OK.has(d.estado))) {
    faltan.push('que el contrato de aprendizaje esté aprobado o firmado');
  }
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

/** Largo mínimo del motivo de un cambio de etapa o de estado (el mismo que exige el asistente). */
export const MOTIVO_MINIMO_CARACTERES = 3;

/** ¿El motivo sirve para registrar un cambio de etapa o de estado? Sin espacios sobrantes, al menos 3 caracteres. */
export function motivoValido(motivo: unknown): boolean {
  return typeof motivo === 'string' && motivo.trim().length >= MOTIVO_MINIMO_CARACTERES;
}

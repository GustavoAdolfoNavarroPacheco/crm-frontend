// Etapas, estados de cierre y requisitos de las oportunidades de Red Campus (Fase 1).
//
// Las 12 etapas son las de la respuesta 20 del levantamiento; los requisitos de «Propuesta presentada», «En negociación» y «Formalizado» son los
// de la respuesta 21. «Contactado» exige una interacción registrada (propuesta). Los cierres alternativos de la respuesta 23 (rechazar,
// cancelar, pausar, reabrir) son un estado aparte de la etapa: una oportunidad pausada en «En negociación» conserva su etapa y, al reabrirse,
// continúa donde estaba. Lo que el área aún no definió queda como constante fácil de cambiar y comentada.

export const ETAPAS_RED_CAMPUS = [
  'Identificado',
  'Contactado',
  'En relacionamiento',
  'Oportunidad identificada',
  'Propuesta en estructuración',
  'Propuesta presentada',
  'En negociación',
  'Pendiente de aprobación',
  'Formalizado',
  'En ejecución',
  'En seguimiento',
  'Finalizado',
] as const;

export type EtapaRedCampus = (typeof ETAPAS_RED_CAMPUS)[number];

/**
 * Las 12 etapas agrupadas en 4 fases para el tablero: 12 columnas obligaban a desplazarse en horizontal y dejaban casi todas vacías. Las etapas
 * siguen siendo las mismas (cada oportunidad está en una y se mueve a otra con su motivo y sus requisitos); la fase es solo cómo se agrupan a la vista.
 * Es una partición de ETAPAS_RED_CAMPUS en el mismo orden: lo comprueba etapas.test.ts.
 */
export const FASES_RED_CAMPUS: readonly { nombre: string; etapas: readonly EtapaRedCampus[] }[] = [
  { nombre: 'Relación', etapas: ['Identificado', 'Contactado', 'En relacionamiento'] },
  { nombre: 'Propuesta', etapas: ['Oportunidad identificada', 'Propuesta en estructuración', 'Propuesta presentada'] },
  { nombre: 'Acuerdo', etapas: ['En negociación', 'Pendiente de aprobación', 'Formalizado'] },
  { nombre: 'Ejecución', etapas: ['En ejecución', 'En seguimiento', 'Finalizado'] },
];

export const ESTADOS_CIERRE_RED_CAMPUS = ['Activa', 'Pausada', 'Rechazada', 'Cancelada'] as const;
export type EstadoCierreRedCampus = (typeof ESTADOS_CIERRE_RED_CAMPUS)[number];

/** Estados de cierre que sacan a la oportunidad del trabajo diario (no cuentan para «sin seguimiento»). */
export const CIERRES_INACTIVOS: readonly EstadoCierreRedCampus[] = ['Pausada', 'Rechazada', 'Cancelada'];

/** Largo mínimo del motivo de un cambio: igual que en Tech Leap y en el asistente. */
export const MOTIVO_MINIMO_CARACTERES = 3;

export const motivoValido = (motivo: string | null | undefined): boolean => (motivo ?? '').trim().length >= MOTIVO_MINIMO_CARACTERES;

/**
 * Días sin una interacción registrada a partir de los cuales una oportunidad o un aliado cuenta como «sin seguimiento».
 * PROVISIONAL: el área no fijó el número (decisión 9 de la reunión). 15 sale del ejemplo de la pregunta 50 («oportunidades sin seguimiento
 * durante los últimos 15 días»).
 */
export const DIAS_SIN_SEGUIMIENTO_RED_CAMPUS = 15;

export const esEtapaRedCampus = (valor: unknown): valor is EtapaRedCampus => ETAPAS_RED_CAMPUS.includes(valor as EtapaRedCampus);

/** Retroceder = pasar a una etapa anterior de la ruta. Obliga a dejar el motivo (preg. 22), que como todo cambio de etapa ya es obligatorio. */
export function esRetroceso(desde: EtapaRedCampus, hacia: EtapaRedCampus): boolean {
  return ETAPAS_RED_CAMPUS.indexOf(hacia) < ETAPAS_RED_CAMPUS.indexOf(desde);
}

export interface DatosRequisitosOportunidad {
  fechaEnvioPropuesta?: string | null;
  aprobacionesVerificadas?: boolean;
}

export interface ContextoRequisitos {
  /** Interacciones registradas de la oportunidad (o de su aliado, si no la tienen ligada). */
  interacciones: number;
  /** Interacciones marcadas como respuesta o contacto formal del aliado. */
  interaccionesFormales: number;
}

/** Texto de cada requisito: lo que se le dice a la persona cuando falta. */
export const REQUISITO_INTERACCION = 'registrar al menos una interacción con el aliado';
export const REQUISITO_ENVIO_PROPUESTA = 'registrar la fecha de envío de la propuesta';
export const REQUISITO_INTERACCION_FORMAL = 'registrar una respuesta o interacción formal del aliado';
export const REQUISITO_APROBACIONES = 'verificar las aprobaciones y la documentación requeridas';

/**
 * Lo que falta para que la oportunidad entre en `nuevaEtapa` (vacío = nada). Solo se exige al ENTRAR a una etapa: retroceder o quedarse no
 * pide requisitos.
 * - Formalizado (preg. 21: «cuando se cumplen las aprobaciones y documentación requeridas»): hasta que exista el módulo de documentos
 *   (Fase 2), el Líder confirma con una marca que las aprobaciones y la documentación están verificadas; queda en el historial.
 */
export function requisitosOportunidad(
  oportunidad: DatosRequisitosOportunidad,
  desde: EtapaRedCampus,
  nuevaEtapa: EtapaRedCampus,
  contexto: ContextoRequisitos,
): string[] {
  if (desde === nuevaEtapa || esRetroceso(desde, nuevaEtapa)) return [];
  const faltan: string[] = [];
  if (nuevaEtapa === 'Contactado' && contexto.interacciones < 1) faltan.push(REQUISITO_INTERACCION);
  if (nuevaEtapa === 'Propuesta presentada' && !(oportunidad.fechaEnvioPropuesta ?? '').trim()) faltan.push(REQUISITO_ENVIO_PROPUESTA);
  if (nuevaEtapa === 'En negociación' && contexto.interaccionesFormales < 1) faltan.push(REQUISITO_INTERACCION_FORMAL);
  if (nuevaEtapa === 'Formalizado' && oportunidad.aprobacionesVerificadas !== true) faltan.push(REQUISITO_APROBACIONES);
  return faltan;
}

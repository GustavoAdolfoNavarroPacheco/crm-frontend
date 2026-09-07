// Límites y validaciones de datos de usuario, centralizados para todo el CRM.
//
// Por qué un archivo aparte de utils.ts: estos valores encapsulan una decisión de negocio (qué
// tan largo puede ser un "nombre" real, qué monto es razonable antes de ser claramente basura o
// un error de tecleo) que varios módulos deben compartir para mantenerse consistentes entre sí —
// no son utilidades genéricas de formato. Se audita e incorpora módulo por módulo (ver historial
// de conversación); un campo que no aparece aquí todavía no ha sido auditado.

/** Longitudes máximas de texto por tipo de campo, no por campo individual — dos campos del
 * mismo "tipo" (p. ej. "Nombre Comercial" y "Nombre completo de contacto") comparten límite
 * aunque vivan en módulos distintos, para que la experiencia sea consistente en todo el CRM. */
export const TEXT_LIMITS = {
  /** Nombres cortos de persona o entidad: nombre comercial, nombre de contacto, nombre de
   * candidato/estudiante. Cubre nombres compuestos largos reales sin permitir texto arbitrario. */
  nombreCorto: 100,
  /** Nombres largos de entidad legal: razón social. */
  nombreLargo: 150,
  /** Identificador con dígito de verificación y separadores: NIT, cédula, documento de identidad. */
  identificador: 20,
  /** Cargo, profesión, rol dentro de una organización. */
  cargo: 100,
  /** Ciudad o departamento/estado en texto libre — solo aplica fuera de Colombia, donde no hay
   * catálogo curado (DIVIPOLA) y el usuario escribe directamente. */
  ubicacionLibre: 100,
  /** Título corto: nombre de oportunidad, vacante, tarea; asunto. */
  titulo: 150,
  /** Comentario u observación breve: nota de seguimiento, comentario sobre un contacto. */
  comentarioCorto: 500,
  /** Descripción u observación extensa: perfil requerido, notas de evaluación, alcance de un
   * requerimiento, descripción de un proyecto. */
  comentarioLargo: 2000,
  /** Texto de búsqueda en filtros/toolbars — nunca se persiste, solo evita pegados absurdos. */
  busqueda: 200,
} as const;

export const NUMERIC_LIMITS = {
  /** Tope de seguridad para montos en COP (facturación, presupuestos, valores estimados/cotizados).
   * No restringe negocios grandes legítimos — solo evita overflow o basura tecleada por error
   * (p. ej. una tecla pegada). ~999 billones de pesos es varios órdenes de magnitud por encima de
   * cualquier cifra real que maneje este CRM. */
  montoMaximo: 999_999_999_999_999,
  /** Cantidad de empleados de una empresa. La compañía más grande del mundo hoy (Walmart) ronda
   * los 2.1 millones — 5 millones deja margen amplio sin permitir valores absurdos. */
  empleadosMaximo: 5_000_000,
  /** Cantidad de personas/perfiles/vacantes en una sola línea (perfiles estimados de una
   * oportunidad, vacantes de un mismo cargo). Ningún requerimiento real de este CRM se acerca a
   * miles de posiciones en un solo ítem — 10.000 deja margen amplio sin permitir un cero de más
   * tecleado por error. */
  cantidadMaximo: 10_000,
} as const;

/** Recorta `value` al rango [min, max]; NaN cae a `min` (no a 0), para que un campo con piso
 * distinto de cero (p. ej. una cantidad mínima de 1) no permita colarse un 0 por un valor inválido. */
export function clampNumber(value: number, min: number, max: number): number {
  if (Number.isNaN(value)) return min;
  return Math.min(Math.max(value, min), max);
}

// RFC 5321 limita la parte local a 64 octetos y el dominio a 255 — 254 es el máximo práctico
// total ya usado como referencia estándar (RFC 3696 errata).
export const EMAIL_MAX_LENGTH = 254;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Validación de forma (no de existencia real del correo) — rechaza lo obviamente inválido sin
 * imponer una gramática RFC 5322 completa, que en la práctica rechaza direcciones reales válidas. */
export function isValidEmail(value: string): boolean {
  return EMAIL_REGEX.test(value.trim());
}

// Celular: dígitos, espacios, "+", "-" y paréntesis (formato libre internacional, sin exigir un
// indicativo de país específico ya que el CRM maneja empresas/clientes fuera de Colombia) — entre
// 7 (el mínimo de un fijo local corto) y 20 caracteres (indicativo + número + separadores).
// Nació en ClienteDialog.tsx; se centraliza aquí porque el importador de Excel de Clientes debe
// aplicar la misma regla, no solo el formulario manual.
export const CELULAR_MAX_LENGTH = 20;
const CELULAR_REGEX = /^[0-9+\-\s()]{7,20}$/;
export function isValidCelular(value: string): boolean {
  return CELULAR_REGEX.test(value.trim());
}

// Cédula/documento de identidad: solo dígitos, 5 a 15 — cubre cédulas colombianas (hasta 10
// dígitos) y documentos extranjeros más largos sin permitir texto arbitrario.
export const CEDULA_MAX_LENGTH = 15;
const CEDULA_REGEX = /^[0-9]{5,15}$/;
export function isValidCedula(value: string): boolean {
  return CEDULA_REGEX.test(value.trim());
}

// Fecha en texto libre con formato DD/MM/AAAA — usada en varios formularios de Tech Leap que
// piden una fecha aproximada sin selector nativo (p. ej. "Cierre Estimado" de una Oportunidad,
// donde a veces solo se conoce mes/año tentativo). Valida el FORMATO y que día/mes estén en rango
// (01-31 / 01-12); no valida el calendario real (p. ej. "31/02/2026" pasa) — suficiente para
// atrapar errores de tecleo obvios sin necesitar una librería de fechas para un campo de texto.
export const FECHA_TEXTO_MAX_LENGTH = 10;
const FECHA_DDMMYYYY_REGEX = /^(0[1-9]|[12][0-9]|3[01])\/(0[1-9]|1[0-2])\/[0-9]{4}$/;
export function isValidFechaDDMMYYYY(value: string): boolean {
  return FECHA_DDMMYYYY_REGEX.test(value.trim());
}

/** Tope de tamaño de archivo por tipo de adjunto — mismo valor que FormacionForm.tsx (IA
 * Academy) ya usaba para adjuntos de documento, para no introducir un segundo número arbitrario
 * para el mismo tipo de caso de uso (hoja de vida, soporte, certificado). */
export const FILE_SIZE_LIMITS = {
  documento: 15 * 1024 * 1024,
} as const;

export function formatFileSizeMB(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Techo razonable para fechas "futuras" en inputs `type="date"` (vencimientos, reuniones,
 * cierres estimados) — atrapa fat-fingers del selector nativo (terminar escribiendo el año 9999)
 * sin restringir planificación legítima a mediano plazo. Cada llamador elige su propio horizonte
 * (una reunión se agenda más cerca que el vencimiento de una tarea de largo plazo, por ejemplo). */
export function dateInputMaxYearsFromNow(years: number): string {
  const d = new Date();
  d.setFullYear(d.getFullYear() + years);
  return d.toISOString().split('T')[0];
}

/** Piso razonable para fechas "históricas" en inputs `type="date"` (fecha de reunión, fecha de
 * realización de una fase) — el CRM y la operación de la empresa no tienen registros reales
 * anteriores a esta fecha, así que atrapa fat-fingers del selector nativo (año 1999, 0001) sin
 * bloquear ningún dato legítimo. Nació en InfoEmpresaPage.tsx (Empresas); se centraliza aquí
 * porque Proyectos necesita el mismo piso en varios campos de "fecha de realización de fase". */
export const FECHA_HISTORICA_MIN = '2015-01-01';

// Extensión y tamaño para adjuntos PDF de solo-lectura documental (kickoff, contrato, alcance,
// propuesta) — incluso con `accept=".pdf"` en el input, ese atributo es solo una sugerencia del
// selector de archivos del sistema operativo y no bloquea nada (un archivo renombrado o
// arrastrado lo evade sin problema), así que se revalida aquí. Mismo tope de 15 MB que
// FILE_SIZE_LIMITS.documento (ya usado en hoja de vida de Candidato y documentos de
// formalización de Tech Leap) para no introducir un segundo número arbitrario para el mismo caso
// de uso. Centralizado porque Proyectos repite este mismo input ".pdf" en 6 lugares distintos
// (Kick Off, Cierre, Alcances, Propuesta técnica, Propuesta comercial).
export function validarArchivoPdf(file: File): string | null {
  const extension = file.name.toLowerCase().split('.').pop() ?? '';
  if (extension !== 'pdf') {
    return 'Formato no permitido. Solo se aceptan archivos PDF.';
  }
  if (file.size > FILE_SIZE_LIMITS.documento) {
    return `El archivo pesa ${formatFileSizeMB(file.size)}; el máximo permitido es ${formatFileSizeMB(FILE_SIZE_LIMITS.documento)}.`;
  }
  return null;
}

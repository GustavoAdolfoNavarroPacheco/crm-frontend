// Reglas de identidad de candidatos (G-01). FUENTE ÚNICA para la web, las Cloud Functions y la migración.
// TypeScript puro, sin Firebase ni React (se empaqueta en functions/reglasTechLeap.generado.js).

/** Documento de identidad tal como se guarda y se compara: sin espacios. Dos escrituras de la misma persona con
 * distinto formato («12.345.678» y «12345678») siguen siendo dos documentos distintos: no se intenta adivinar. */
export function normalizarDocumentoCandidato(documento: string): string {
  return documento.replace(/\s+/g, '').trim();
}

/** Campos que nunca viven en el documento principal de un candidato: solo en `tech_leap_candidatos_datos/{id}`. */
export const CAMPOS_DATOS_PERSONALES_CANDIDATO = [
  'documento',
  'email',
  'telefono',
  'hojaVidaUrl',
  'hojaVidaNombre',
  'soportes',
  'resultadosEvaluacion',
  'observaciones',
] as const;

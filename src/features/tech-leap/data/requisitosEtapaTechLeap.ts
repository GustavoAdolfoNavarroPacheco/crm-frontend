// Requisitos para avanzar de etapa (levantamiento §5.2). Las REGLAS viven en un solo lugar,
// compartido con el asistente del servidor: ../reglas/requisitos.ts. Aquí queda lo propio de la
// web: el error que lanzan los stores y cómo se aplica la excepción de Líderes.
//
// Alcance: es una barrera de la aplicación (y del asistente), no de firestore.rules — las reglas no
// pueden consultar otros documentos para evaluar estos requisitos.

import { motivoConExcepcion } from '../reglas/requisitos';

export { requisitosOportunidad, requisitosPostulacion, requisitosVinculacion, requisitosVacante, motivoConExcepcion } from '../reglas/requisitos';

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

/** Si faltan requisitos y no se pidió omitirlos, lanza; si se omiten, devuelve el motivo con la excepción. */
export function aplicarRequisitos(faltantes: string[], opciones: OpcionesCambioEtapa | undefined, motivo: string | undefined): string | undefined {
  if (faltantes.length === 0) return motivo;
  if (!opciones?.omitirRequisitos) throw new RequisitosPendientesError(faltantes);
  return motivoConExcepcion(motivo, faltantes);
}

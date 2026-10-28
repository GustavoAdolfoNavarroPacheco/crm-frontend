// Requisitos para avanzar de etapa (levantamiento §5.2). Las REGLAS viven en un solo lugar,
// compartido con el asistente del servidor: ../reglas/requisitos.ts. Aquí queda lo propio de la
// web: el error que lanzan los stores y cómo se aplica la excepción de Líderes.
//
// Alcance: es una barrera de la aplicación (y del asistente), no de firestore.rules — las reglas no
// pueden consultar otros documentos para evaluar estos requisitos.

import { MOTIVO_MINIMO_CARACTERES, motivoConExcepcion, motivoValido } from '../reglas/requisitos';

export {
  requisitosOportunidad, requisitosPostulacion, requisitosVinculacion, requisitosVacante, motivoConExcepcion, motivoValido,
  MOTIVO_MINIMO_CARACTERES, REQUISITO_CLIENTE_FORMAL, clienteEsFormal,
} from '../reglas/requisitos';

export class RequisitosPendientesError extends Error {
  readonly faltantes: string[];

  constructor(faltantes: string[]) {
    super(`Faltan requisitos para avanzar: ${faltantes.join('; ')}.`);
    this.name = 'RequisitosPendientesError';
    this.faltantes = faltantes;
  }
}

/** El cambio de etapa o de estado no trae un motivo válido. La pantalla ya lo pide; esto es la barrera de los stores (G-08). */
export class MotivoRequeridoError extends Error {
  constructor() {
    super(`Indica el motivo del cambio (mínimo ${MOTIVO_MINIMO_CARACTERES} caracteres).`);
    this.name = 'MotivoRequeridoError';
  }
}

/** Lanza si el motivo no es válido. Los stores lo llaman solo cuando la etapa o el estado realmente cambian. */
export function exigirMotivo(motivo: string | undefined | null): void {
  if (!motivoValido(motivo)) throw new MotivoRequeridoError();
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

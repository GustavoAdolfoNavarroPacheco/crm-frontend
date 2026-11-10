import { MOTIVO_MINIMO_CARACTERES, motivoValido } from '../reglas/etapas';

/** Faltan requisitos para entrar a la etapa (ver `requisitosOportunidad`). */
export class RequisitosPendientesError extends Error {
  readonly faltantes: string[];

  constructor(faltantes: string[]) {
    super(`Faltan requisitos para avanzar: ${faltantes.join('; ')}.`);
    this.name = 'RequisitosPendientesError';
    this.faltantes = faltantes;
  }
}

/** El cambio no trae un motivo válido. La pantalla ya lo pide; esto es la barrera de las tiendas (lección de G-08 en Tech Leap). */
export class MotivoRequeridoError extends Error {
  constructor() {
    super(`Indica el motivo del cambio (mínimo ${MOTIVO_MINIMO_CARACTERES} caracteres).`);
    this.name = 'MotivoRequeridoError';
  }
}

/** Lanza si el motivo no es válido. */
export function exigirMotivo(motivo: string | undefined | null): void {
  if (!motivoValido(motivo)) throw new MotivoRequeridoError();
}

/** Opciones de los cambios de etapa. */
export interface OpcionesCambioEtapa {
  /** Solo el Líder o el acceso total: avanza aunque falten requisitos, y la excepción queda en el motivo del historial. */
  omitirRequisitos?: boolean;
}

/** Si faltan requisitos y no se pidió omitirlos, lanza; si se omiten, devuelve el motivo con la excepción anotada. */
export function aplicarRequisitos(faltantes: string[], opciones: OpcionesCambioEtapa | undefined, motivo: string): string {
  if (faltantes.length === 0) return motivo.trim();
  if (!opciones?.omitirRequisitos) throw new RequisitosPendientesError(faltantes);
  return `Se omitieron requisitos (${faltantes.join('; ')}). ${motivo.trim()}`;
}

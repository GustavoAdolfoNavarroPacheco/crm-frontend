// Documentos de formalización (§5.7 de la especificación funcional): a diferencia de la hoja
// de vida de Candidato o el RUT/Cámara de Comercio de Empresa/Cliente (que reutilizan
// DocumentoAdjunto sin cambios, porque son simples soportes), las cotizaciones/propuestas
// (en Oportunidad) y los acuerdos/contratos/formatos de vinculación (en Vinculación) SÍ
// exigen versión + estado de aprobación — de ahí este tipo nuevo, no una extensión de
// DocumentoAdjunto.

import { FuncionTechLeap, RoleSlug, puedeAprobarDocumentoTechLeap } from '@/lib/permissions';
import { AREA_APROBADORA_POR_TIPO as AREA_APROBADORA_REGLAS } from '../reglas/permisos';

export type EstadoDocumentoFormalizacion =
  | 'Borrador'
  | 'En revisión'
  | 'Aprobado'
  | 'Rechazado'
  | 'Pendiente de firma'
  | 'Firmado';

export const ESTADOS_DOCUMENTO_FORMALIZACION: EstadoDocumentoFormalizacion[] = [
  'Borrador',
  'En revisión',
  'Aprobado',
  'Rechazado',
  'Pendiente de firma',
  'Firmado',
];

export const ESTADO_DOCUMENTO_FORMALIZACION_STYLES: Record<EstadoDocumentoFormalizacion, { badge: string }> = {
  Borrador: { badge: 'border-slate-500/40 bg-slate-500/10 text-slate-700 dark:text-slate-300' },
  'En revisión': { badge: 'border-sky-500/40 bg-sky-500/10 text-sky-700 dark:text-sky-400' },
  Aprobado: { badge: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400' },
  Rechazado: { badge: 'border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-400' },
  'Pendiente de firma': { badge: 'border-violet-500/40 bg-violet-500/10 text-violet-700 dark:text-violet-400' },
  Firmado: { badge: 'border-blue-500/40 bg-blue-500/10 text-blue-700 dark:text-blue-400' },
};

/** Una vez en uno de estos estados, el documento queda "bloqueado frente a cambios no
 * autorizados" (spec §5.7): no se puede subir una nueva versión hasta devolverlo
 * explícitamente a Borrador/En revisión/Rechazado. */
export const ESTADOS_DOCUMENTO_BLOQUEADOS: EstadoDocumentoFormalizacion[] = ['Aprobado', 'Pendiente de firma', 'Firmado'];

export type TipoDocumentoFormalizacion =
  | 'Cotización'
  | 'Propuesta comercial'
  | 'Acuerdo comercial'
  | 'Contrato'
  | 'Contrato de aprendizaje'
  | 'Formato de vinculación'
  | 'Otro';

export const TIPOS_DOCUMENTO_FORMALIZACION: TipoDocumentoFormalizacion[] = [
  'Cotización',
  'Propuesta comercial',
  'Acuerdo comercial',
  'Contrato',
  'Contrato de aprendizaje',
  'Formato de vinculación',
  'Otro',
];

/** Qué función dentro del área (ver FuncionTechLeap en lib/permissions.ts) puede aprobar cada
 * tipo de documento — §9.1/§9.2 de la especificación. A diferencia de antes, esto SÍ se hace
 * cumplir como permiso real: ver `puedeAprobarDocumentoTechLeap()` en permissions.ts, usado por
 * DocumentosFormalizacionPanel.tsx (UI) y espejado en firestore.rules (la barrera real). */
export const AREA_APROBADORA_POR_TIPO = AREA_APROBADORA_REGLAS as Record<TipoDocumentoFormalizacion, FuncionTechLeap>;

/** Estados que exigen aprobación para entrar en ellos (espejo de esCambioAprobatorioDocumentoTechLeap en firestore.rules). */
export const ESTADOS_APROBATORIOS: EstadoDocumentoFormalizacion[] = ['Aprobado', 'Rechazado', 'Pendiente de firma', 'Firmado'];

/** ¿Puede esta persona pasar el documento de `estadoActual` a `nuevoEstado`? Espejo cliente de las reglas (G-03): un documento
 * bloqueado lo cambia solo quien lo puede reabrir (quien aprueba su tipo o los Líderes), y entrar en un estado aprobatorio
 * exige ser quien aprueba el tipo. La regla de firestore.rules es la barrera real; esto evita llegar a escribir. */
export function puedeCambiarEstadoDocumentoFormalizacion(
  cambio: { estadoActual: EstadoDocumentoFormalizacion; nuevoEstado: EstadoDocumentoFormalizacion; tipo: TipoDocumentoFormalizacion },
  roles: RoleSlug[],
  funcion: FuncionTechLeap | undefined,
): boolean {
  if (!ESTADOS_DOCUMENTO_FORMALIZACION.includes(cambio.nuevoEstado)) return false;
  const apruebaTipo = puedeAprobarDocumentoTechLeap(roles, funcion, AREA_APROBADORA_POR_TIPO[cambio.tipo]);
  const reabre = apruebaTipo || funcion === 'Líderes';
  if (ESTADOS_DOCUMENTO_BLOQUEADOS.includes(cambio.estadoActual) && !reabre) return false;
  const aprobatorio = cambio.nuevoEstado !== cambio.estadoActual && ESTADOS_APROBATORIOS.includes(cambio.nuevoEstado);
  return !aprobatorio || apruebaTipo;
}

export interface VersionDocumentoFormalizacion {
  version: number;
  url: string;
  nombreArchivo: string;
  subidoPor: string;
  fecha: string;
  comentario?: string;
}

export type EntidadDocumentoFormalizacion = 'Oportunidad' | 'Vinculacion';

export interface DocumentoFormalizacion {
  id: string;
  entidadTipo: EntidadDocumentoFormalizacion;
  entidadId: string;
  /** Desnormalizado, para mensajes/historial sin resolver la entidad por separado. */
  entidadNombre: string;
  tipo: TipoDocumentoFormalizacion;
  /** Título descriptivo dado por quien lo sube (p. ej. "Cotización v2 - ajuste de tarifas"). */
  nombre: string;
  estado: EstadoDocumentoFormalizacion;
  /** Más reciente primero. Las versiones anteriores nunca se borran de Storage — "historial de
   * versiones... conservando las versiones anteriores" (spec §5.7). */
  versiones: VersionDocumentoFormalizacion[];
  /** Quién llevó el documento a su estado actual (aprobación, rechazo, firma...). */
  actualizadoPor?: string;
  observaciones?: string;
  createdAt: Date;
  updatedAt?: string;
}

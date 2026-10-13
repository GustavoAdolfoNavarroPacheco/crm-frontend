// Vinculación: formalización final de una Postulación en estado "Seleccionado" — Empresa +
// Vacante + Candidato ganador. Es la entidad que conecta Tech Leap con el resto del CRM (crea
// el Cliente de la empresa si aún no existe) — ver especificación funcional del módulo Tech
// Leap, sección 5.6.
// Los campos valorAcordado/fechaInicioFacturacion/periodicidadFacturacion (solo Staffing) son
// las condiciones NEGOCIADAS que se capturan aquí durante el proceso — al pasar a "Vinculado" se
// usan como snapshot para generar la Factura propia de Tech Leap (tech_leap_facturas, sección
// 6.3, ver facturasTechLeapStore.ts). Un ajuste posterior aquí no reescribe una factura ya
// generada — ver nota de diseño en facturasTechLeapData.ts.

import { ModalidadVinculacion } from './oportunidadesData';

export type EstadoVinculacion =
  | 'Pendiente de documentos'
  | 'En validación'
  | 'Pendiente de acuerdo o contrato'
  | 'Listo para vinculación'
  | 'Vinculado'
  | 'En seguimiento'
  | 'Finalizado';

export const ESTADOS_VINCULACION: EstadoVinculacion[] = [
  'Pendiente de documentos',
  'En validación',
  'Pendiente de acuerdo o contrato',
  'Listo para vinculación',
  'Vinculado',
  'En seguimiento',
  'Finalizado',
];

export const ESTADO_VINCULACION_STYLES: Record<EstadoVinculacion, { badge: string }> = {
  'Pendiente de documentos': { badge: 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300' },
  'En validación': { badge: 'border-sky-500/40 bg-sky-500/10 text-sky-700 dark:text-sky-400' },
  'Pendiente de acuerdo o contrato': { badge: 'border-indigo-500/40 bg-indigo-500/10 text-indigo-700 dark:text-indigo-400' },
  'Listo para vinculación': { badge: 'border-violet-500/40 bg-violet-500/10 text-violet-700 dark:text-violet-400' },
  Vinculado: { badge: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400' },
  'En seguimiento': { badge: 'border-blue-500/40 bg-blue-500/10 text-blue-700 dark:text-blue-400' },
  Finalizado: { badge: 'border-zinc-500/40 bg-zinc-500/10 text-zinc-700 dark:text-zinc-400' },
};

export type PeriodicidadFacturacion = 'Única vez' | 'Mensual' | 'Quincenal' | 'Bimestral';

export const PERIODICIDADES_FACTURACION: PeriodicidadFacturacion[] = ['Única vez', 'Mensual', 'Quincenal', 'Bimestral'];

/** Todo cambio de estado exige fecha, responsable y observación — nunca es un cambio
 * "silencioso" (regla transversal de la especificación, sección 8). A diferencia de
 * EventoEstadoPostulacion (donde `responsable` quedó fuera por error — ver auditoría del
 * módulo), aquí `responsable` es obligatorio desde el diseño. */
export interface EventoEstadoVinculacion {
  id: string;
  estado: EstadoVinculacion;
  fecha: string;
  responsable: string;
  motivo?: string;
}

export interface Vinculacion {
  id: string;
  empresaId: string;
  /** Desnormalizado desde Empresa, para no depender de un join al listar/filtrar. */
  empresaNombre: string;
  oportunidadId: string;
  vacanteId: string;
  vacanteTitulo: string;
  /** Postulación (candidato + vacante) que dio origen a esta vinculación — nunca puede haber
   * más de una Vinculación activa por Postulación (se valida al crear). */
  postulacionId: string;
  candidatoId: string;
  candidatoNombre: string;
  modalidad: ModalidadVinculacion;
  estado: EstadoVinculacion;
  /** Se completa cuando la empresa no tenía un Cliente asociado y se crea uno al llegar a
   * "Listo para vinculación" (o si ya existía, se referencia directamente). */
  clienteId?: string;
  /** Condiciones económicas: viven en `tech_leap_vinculaciones_valores` (ver coleccionesSensibles.ts) y solo llegan al
   * store si el usuario puede ver valores de vinculación. Solo aplican cuando `modalidad === 'Staffing'` (la única con
   * facturación propia de Campuslands — ver §2.2 de la especificación). */
  valorAcordado?: number;
  fechaInicioFacturacion?: string;
  periodicidadFacturacion?: PeriodicidadFacturacion;
  /** Fecha prevista de finalización de la vinculación (YYYY-MM-DD) — alimenta el aviso de
   * "finalización próxima" (§6.4 del levantamiento). */
  fechaFin?: string;
  observaciones?: string;
  historialEstados: EventoEstadoVinculacion[];
  createdAt: string;
  updatedAt?: string;
}

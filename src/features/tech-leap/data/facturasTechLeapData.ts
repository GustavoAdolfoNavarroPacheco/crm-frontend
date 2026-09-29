// Facturación propia de Tech Leap (tech_leap_facturas), §6.3 de la especificación funcional.
// Copia y adapta el modelo de `Factura` de FullService (empresa, valor, fecha, periodicidad,
// estado — ver types/index.ts) con dos diferencias deliberadas frente al original:
//   1. Acá SÍ hay un `estado` persistido. FullService no tiene ese campo: lo calcula al vuelo
//      comparando facturas contra recaudos (ver features/finanzas/hooks/useCartera.ts) porque su
//      modelo es "una fila de Firestore por factura emitida". Tech Leap emite como mucho una
//      Factura por Vinculación Staffing y necesita reflejar en ella todo el ciclo (§8: Pendiente
//      de habilitación → Pendiente de facturar → Facturado → Pagado / Con novedad), así que el
//      estado se guarda explícito en vez de derivarse.
//   2. El vínculo con Recaudo es un `facturaId` real (el id del documento). FullService enlaza
//      Factura↔Recaudo por `numeroFactura`, un string denormalizado sin garantía de unicidad —
//      suficiente para su caso (una factura puede repetirse en varias filas por facturación
//      recurrente), pero no es el patrón a copiar aquí.
//
// Se crea automáticamente cuando una Vinculación de modalidad Staffing pasa a "Vinculado" (ver
// `crearFacturaDesdeVinculacionTechLeap` en facturasTechLeapStore.ts) — nunca a mano, misma
// disciplina que el historial de auditoría (§5.11): así es imposible de omitir.

import { PeriodicidadFacturacion } from './vinculacionesData';

export type EstadoFacturaTechLeap =
  | 'Pendiente de habilitación'
  | 'Pendiente de facturar'
  | 'Facturado'
  | 'Pagado'
  | 'Con novedad';

export const ESTADOS_FACTURA_TECH_LEAP: EstadoFacturaTechLeap[] = [
  'Pendiente de habilitación',
  'Pendiente de facturar',
  'Facturado',
  'Pagado',
  'Con novedad',
];

export const ESTADO_FACTURA_TECH_LEAP_STYLES: Record<EstadoFacturaTechLeap, { badge: string }> = {
  'Pendiente de habilitación': { badge: 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300' },
  'Pendiente de facturar': { badge: 'border-sky-500/40 bg-sky-500/10 text-sky-700 dark:text-sky-400' },
  Facturado: { badge: 'border-indigo-500/40 bg-indigo-500/10 text-indigo-700 dark:text-indigo-400' },
  Pagado: { badge: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400' },
  'Con novedad': { badge: 'border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-400' },
};

export interface FacturaTechLeap {
  id: string;
  /** Una Factura por Vinculación Staffing (relación 1 a 1) — ver idempotencia en
   * `crearFacturaDesdeVinculacionTechLeap`. */
  vinculacionId: string;
  empresaId: string;
  /** Desnormalizados desde Vinculacion, mismo patrón que el resto del módulo. */
  empresaNombre: string;
  candidatoNombre: string;
  vacanteTitulo: string;
  /** Solo se completa si la empresa ya tenía (o llegó a tener) un Cliente formal al momento de
   * generar la factura — determina el estado inicial (ver store). */
  clienteId?: string;
  /** Snapshot de las condiciones acordadas en la Vinculación al momento de generar la factura —
   * si luego cambian ahí, esta factura NO se actualiza sola (evita que un ajuste posterior
   * reescriba silenciosamente un cobro ya en curso). */
  valor: number;
  fechaInicio: string;
  periodicidad: PeriodicidadFacturacion;
  /** Se completa cuando ya se emitió formalmente ante la empresa. */
  numeroFactura?: string;
  /** Fecha límite de pago (YYYY-MM-DD) — alimenta los avisos de factura próxima a vencer o vencida. */
  fechaVencimiento?: string;
  estado: EstadoFacturaTechLeap;
  observaciones?: string;
  createdAt: string;
  updatedAt?: string;
}

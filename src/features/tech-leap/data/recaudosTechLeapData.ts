// Recaudo (pago) contra una Factura de Tech Leap (tech_leap_recaudos), §6.3/§7 de la
// especificación funcional — a diferencia del Recaudo de FullService (enlaza a su Factura por
// `numeroFactura`, un string denormalizado), acá el vínculo es `facturaId`, el id real del
// documento en tech_leap_facturas (ver nota de diseño en facturasTechLeapData.ts).

export const METODOS_PAGO_TECH_LEAP = ['Transferencia', 'Consignación', 'PSE', 'Efectivo', 'Otro'] as const;
export type MetodoPagoTechLeap = (typeof METODOS_PAGO_TECH_LEAP)[number];

export interface RecaudoTechLeap {
  id: string;
  facturaId: string;
  /** Desnormalizado, mismo patrón que el resto del módulo — evita un join solo para mostrar el
   * nombre en un listado. */
  empresaNombre: string;
  valor: number;
  fecha: string;
  metodoPago: MetodoPagoTechLeap;
  comentario?: string;
  /** Soporte de pago (comprobante) adjunto — opcional (§7.1 del levantamiento). */
  soporteUrl?: string;
  soporteNombre?: string;
  responsable: string;
  createdAt: string;
}

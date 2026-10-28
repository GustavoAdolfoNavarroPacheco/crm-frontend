// Alertas de Tech Leap: la lógica vive en un solo lugar, compartido con la Cloud Function programada
// (../reglas/alertas.ts). Este archivo solo reexporta con los nombres que ya usa la web.

export {
  alertasTareasTechLeap,
  alertasEscalamientoTareasTechLeap,
  DIAS_ESCALAMIENTO_TAREA_VENCIDA,
  alertasInicioVinculacionTechLeap,
  alertasEntrevistasTechLeap,
  alertasDocumentosTechLeap,
  alertasSinMovimientoTechLeap,
  alertasFacturasTechLeap,
  alertasFinVinculacionTechLeap,
  calcularAlertasTechLeap,
  DIAS_ALERTA_ENTREVISTA,
  DIAS_ALERTA_DOCUMENTO_PENDIENTE,
  DIAS_ALERTA_FACTURA_VENCIMIENTO,
  DIAS_ALERTA_FIN_VINCULACION,
  ESTADOS_VINCULACION_ESPERANDO_DOCUMENTOS,
} from '../reglas/alertas';
export type { AlertaTechLeap, UsuarioTechLeap as AprobadorTechLeap } from '../reglas/alertas';
export { horaLegible } from '../reglas/fechas';

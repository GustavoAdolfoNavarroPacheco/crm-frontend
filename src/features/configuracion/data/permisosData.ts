export type EstadoPermiso = 'Pendiente' | 'Aprobado' | 'Rechazado';

export interface SolicitudPermiso {
  id: string;
  trainer: string;
  /** Ya formateada (p. ej. "14 ago 2026"), igual que las fechas del módulo de Formaciones. */
  fecha: string;
  horaInicio: string;
  horaFin: string;
  motivo: string;
  estado: EstadoPermiso;
  motivoRechazo?: string;
}

export const ESTADOS_PERMISO: EstadoPermiso[] = ['Pendiente', 'Aprobado', 'Rechazado'];

export const ESTADO_PERMISO_COLOR: Record<EstadoPermiso, string> = {
  Pendiente: 'border-amber-500/20 bg-amber-500/5 text-amber-700 dark:text-amber-300',
  Aprobado: 'border-emerald-500/20 bg-emerald-500/5 text-emerald-700 dark:text-emerald-300',
  Rechazado: 'border-rose-500/20 bg-rose-500/5 text-rose-700 dark:text-rose-300',
};

// Alto natural (px) de la tarjeta en su versión completa, medido en el navegador: borde y padding (34) + encabezado (40) + separación
// (16) + recuadro gris (112) = 202. La rechazada suma la nota del motivo (8 + 20) = 230. La pendiente suma los botones (16 + 57) = 275,
// calculado a partir de las medidas de los otros estados (no hay pendientes en los datos de prueba para medirla).
const ALTO_COMPLETA = { base: 202, pendiente: 275, rechazada: 230 };
/** Un motivo de rechazo de más caracteres que esto ocupa una segunda línea en la tarjeta. */
export const LARGO_MOTIVO_UNA_LINEA = 45;
const ALTO_SEGUNDA_LINEA = 16;

/**
 * Alto (px) de la tarjeta completa según lo que lleve: sin nada más (aprobada), con los botones (pendiente) o con la nota del
 * motivo de rechazo (más alta si el motivo es largo).
 */
export function altoNecesarioTarjeta(solicitud: Pick<SolicitudPermiso, 'estado' | 'motivoRechazo'>): number {
  if (solicitud.estado === 'Pendiente') return ALTO_COMPLETA.pendiente;
  if (solicitud.estado === 'Rechazado' && solicitud.motivoRechazo) {
    return ALTO_COMPLETA.rechazada + (solicitud.motivoRechazo.length > LARGO_MOTIVO_UNA_LINEA ? ALTO_SEGUNDA_LINEA : 0);
  }
  return ALTO_COMPLETA.base;
}

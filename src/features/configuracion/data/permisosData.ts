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
  Pendiente: 'border-amber-400/40 bg-amber-500/10 text-amber-700 dark:text-amber-300',
  Aprobado: 'border-emerald-400/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  Rechazado: 'border-rose-400/40 bg-rose-500/10 text-rose-700 dark:text-rose-300',
};

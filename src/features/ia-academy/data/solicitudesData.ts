export type EstadoSolicitud = 'Pendiente' | 'Aprobado' | 'Rechazado';
export type HorarioSolicitud = 'Mañana' | 'Tarde';

export interface SolicitudContacto {
  id: string;
  nombre: string;
  telefono: string;
  /** Tema/formación de interés — mismo concepto que el filtro "Formaciones" del toolbar. */
  formacionInteres: string;
  horario: HorarioSolicitud;
  estado: EstadoSolicitud;
  /** Ya formateada, p. ej. "27 de ago de 2026". */
  creado: string;
}

/** La Masterclass gratuita semanal: un único registro configurable (no una lista), con
 * horario fijo — miércoles 1:00 PM hora Colombia. Se edita desde el botón "+ Masterclass". */
export interface Masterclass {
  nombre: string;
  url: string;
  trainer: string;
}

export const MASTERCLASS_VACIA: Masterclass = { nombre: '', url: '', trainer: '' };

// Opciones del filtro "Formaciones" — temas de interés de las solicitudes, independientes
// de los datos del módulo Formaciones (que hoy está reiniciado a 0).
export const FORMACIONES_INTERES = ['Automatiza tus tareas con n8n', 'Diplomado en Ventas y Marketing Digital con IA'];

export const HORARIOS_SOLICITUD: HorarioSolicitud[] = ['Mañana', 'Tarde'];
export const ESTADOS_SOLICITUD: EstadoSolicitud[] = ['Pendiente', 'Aprobado', 'Rechazado'];

export const ESTADO_SOLICITUD_COLOR: Record<EstadoSolicitud, string> = {
  Pendiente: 'border-amber-400/40 bg-amber-500/10 text-amber-700 dark:text-amber-300',
  Aprobado: 'border-emerald-400/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  Rechazado: 'border-rose-400/40 bg-rose-500/10 text-rose-700 dark:text-rose-300',
};

const MES_ABREV = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

export function formatFechaLarga(date: Date): string {
  const dd = String(date.getDate()).padStart(2, '0');
  const mmm = MES_ABREV[date.getMonth()];
  return `${dd} de ${mmm} de ${date.getFullYear()}`;
}

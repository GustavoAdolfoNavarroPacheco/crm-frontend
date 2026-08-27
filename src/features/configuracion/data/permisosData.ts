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

export const SOLICITUDES_PERMISO: SolicitudPermiso[] = [
  {
    id: 'p-01',
    trainer: 'Juan Florez',
    fecha: '14 ago 2026',
    horaInicio: '16:00',
    horaFin: '18:00',
    motivo: 'Viaje personal',
    estado: 'Aprobado',
  },
  {
    id: 'p-02',
    trainer: 'Juan Florez',
    fecha: '15 ago 2026',
    horaInicio: '08:00',
    horaFin: '12:00',
    motivo: 'Viaje personal',
    estado: 'Aprobado',
  },
  {
    id: 'p-03',
    trainer: 'Juan Florez',
    fecha: '29 ago 2026',
    horaInicio: '06:00',
    horaFin: '12:00',
    motivo: 'Platzi Conf Bogotá',
    estado: 'Rechazado',
    motivoRechazo: 'Rechazado',
  },
  {
    id: 'p-04',
    trainer: 'Juan Florez',
    fecha: '29 ago 2026',
    horaInicio: '06:00',
    horaFin: '12:00',
    motivo: 'Platzi Conf Bogotá',
    estado: 'Aprobado',
  },
];

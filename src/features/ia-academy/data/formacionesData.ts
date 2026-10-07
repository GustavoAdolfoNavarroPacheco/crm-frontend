// Datos estáticos del módulo "Formaciones" de IA Academy. Estructurados como
// objetos/arrays (no repetidos en JSX) para poder conectarlos a una API más
// adelante sin tocar los componentes de presentación.

// Estados y "Categoría" (Natural/Empresa) tomados tal cual del filtro real de
// la página en producción — no son una convención inventada para esta demo.
export type EstadoFormacion =
  | 'Pendiente'
  | 'Pagada'
  | 'Pago Parcial'
  | 'Programada'
  | 'Finalizada'
  | 'Cancelada'
  | 'Reprogramada'
  | 'Gratuito';
export type TipoOrganizacion = 'Empresa' | 'Natural';
export type PlanFormacion = 'Booster' | 'Odyssey';
export type ModalidadFormacion = 'Presencial' | 'Virtual' | 'Híbrida';

export interface Formacion {
  id: string;
  nombre: string;
  descripcion: string;
  estado: EstadoFormacion;
  /** También es lo que el filtro "Categoría" del toolbar usa (Natural/Empresa). */
  tipoOrganizacion: TipoOrganizacion;
  /** Nombre desnormalizado de la empresa real (colección 'empresas' del CRM general),
   * para no depender de un join al listar/filtrar. Null cuando tipoOrganizacion es 'Natural'. */
  empresa: string | null;
  /** Referencia real a la empresa (id del documento en 'empresas') — null para 'Natural'
   * o para formaciones antiguas creadas antes de esta integración. */
  empresaId: string | null;
  plan: PlanFormacion;
  /** Opcional: el registro no lo captura para las 30 formaciones semilla, solo las creadas desde el formulario. */
  modalidad?: ModalidadFormacion;
  dinero: number;
  trainer: string | null;
  fechaInicio: string | null;
  fechaFin: string | null;
  horasRealizadas: number;
  horasTotales: number;
  sesionesRealizadas: number;
  sesionesTotales: number;
  personasActuales: number;
  personasCapacidad: number;
  /** URL del archivo de propuesta comercial en Firebase Storage. */
  propuestaUrl?: string | null;
  /** Nombre original del archivo de propuesta adjunto. */
  propuestaNombre?: string | null;
  createdAt?: Date | string | null;
  updatedAt?: Date | string | null;
  createdBy?: string | null;
}

// Orden y valores tal cual el filtro "Estado" real de la página en producción.
export const ESTADOS_FORMACION: EstadoFormacion[] = [
  'Pendiente',
  'Pagada',
  'Pago Parcial',
  'Programada',
  'Finalizada',
  'Cancelada',
  'Reprogramada',
  'Gratuito',
];

// Orden y valores tal cual el filtro "Categoría" real (Natural antes que Empresa).
export const TIPOS_ORGANIZACION_FORMACION: TipoOrganizacion[] = ['Natural', 'Empresa'];

export const MODALIDADES_FORMACION: ModalidadFormacion[] = ['Presencial', 'Virtual', 'Híbrida'];

// Horas/sesiones por defecto según el plan, usadas al crear una formación desde
// el formulario (el plan histórico ya sigue este mismo patrón en los datos semilla).
export const PLAN_DEFAULTS: Record<PlanFormacion, { horasTotales: number; sesionesTotales: number }> = {
  Booster: { horasTotales: 8, sesionesTotales: 4 },
  Odyssey: { horasTotales: 16, sesionesTotales: 6 },
};

// Orden y valores tal cual el filtro "Trainer" real — lista fija (no derivada de
// los datos) para que los 4 trainers reales aparezcan siempre, incluso si algún
// registro de la demo no los usa.
export const TRAINERS_FORMACION = ['Jorge Cristancho', 'Juan Florez', 'Santiago Laguado', 'Sergio Rojas'];

const dineroFormatter = new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: 'COP',
  maximumFractionDigits: 0,
});

export function formatDinero(value: number): string {
  return dineroFormatter.format(value);
}

/** Clases de color por estado — mismo criterio que ConfiguracionPage: paleta Tailwind directa (no --primary), porque necesita más de un color semántico a la vez. */
export const ESTADO_FORMACION_COLOR: Record<EstadoFormacion, string> = {
  Pendiente: 'border-amber-400/40 bg-amber-500/10 text-amber-700 dark:text-amber-300',
  Pagada: 'border-emerald-400/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  'Pago Parcial': 'border-sky-400/40 bg-sky-500/10 text-sky-700 dark:text-sky-300',
  Programada: 'border-violet-400/40 bg-violet-500/10 text-violet-700 dark:text-violet-300',
  Finalizada: 'border-teal-400/40 bg-teal-500/10 text-teal-700 dark:text-teal-300',
  Cancelada: 'border-rose-400/40 bg-rose-500/10 text-rose-700 dark:text-rose-300',
  Reprogramada: 'border-orange-400/40 bg-orange-500/10 text-orange-700 dark:text-orange-300',
  Gratuito: 'border-indigo-400/40 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300',
};

/** Versión SUAVE de los colores por estado, para las cápsulas de las tarjetas: fondo y borde casi imperceptibles, texto del
 * color del estado. Mismo criterio de tonos que ESTADO_FORMACION_COLOR, con menos intensidad. */
export const ESTADO_FORMACION_SUAVE: Record<EstadoFormacion, string> = {
  Pendiente: 'border-amber-500/20 bg-amber-500/5 text-amber-700 dark:text-amber-300',
  Pagada: 'border-emerald-500/20 bg-emerald-500/5 text-emerald-700 dark:text-emerald-300',
  'Pago Parcial': 'border-sky-500/20 bg-sky-500/5 text-sky-700 dark:text-sky-300',
  Programada: 'border-violet-500/20 bg-violet-500/5 text-violet-700 dark:text-violet-300',
  Finalizada: 'border-teal-500/20 bg-teal-500/5 text-teal-700 dark:text-teal-300',
  Cancelada: 'border-rose-500/20 bg-rose-500/5 text-rose-700 dark:text-rose-300',
  Reprogramada: 'border-orange-500/20 bg-orange-500/5 text-orange-700 dark:text-orange-300',
  Gratuito: 'border-indigo-500/20 bg-indigo-500/5 text-indigo-700 dark:text-indigo-300',
};

/** Etiqueta neutra de la categoría (Natural / Empresa): sin color de estado. */
export const TIPO_ORGANIZACION_SUAVE = 'border-border bg-muted/40 text-muted-foreground';

// ---------------------------------------------------------------------------
// Sesiones: la programación concreta (fecha/hora/lugar/responsable) de una
// formación. Una formación puede tener varias; sesionesTotales en Formacion es
// la meta planeada, esto es lo que ya quedó efectivamente agendado.
// ---------------------------------------------------------------------------

export type EstadoSesion = 'Programada' | 'Realizada' | 'Cancelada';
export const ESTADOS_SESION_LIST: EstadoSesion[] = ['Programada', 'Realizada', 'Cancelada'];

export interface Sesion {
  id: string;
  formacionId: string;
  estado: EstadoSesion;
  modalidad: ModalidadFormacion;
  nombre: string;
  descripcion: string;
  /** Ya formateada (p. ej. "1 sept 2026"), igual que fechaInicio/fechaFin en Formacion. */
  fecha: string;
  horaInicio: string;
  horaFin: string;
  responsable: string;
  participantesActuales: number;
  participantesCapacidad: number;
  ubicacion: string;
  /** Nombre del archivo mostrado o legado. */
  documentoPlaneacion?: string;
  /** URL del archivo de planeación en Firebase Storage. */
  documentoPlaneacionUrl?: string | null;
  /** Nombre original del archivo de planeación adjunto. */
  documentoPlaneacionNombre?: string | null;
  /** ID del evento en Microsoft Graph / Outlook Calendar. */
  outlookEventId?: string | null;
  /** Enlace a la reunión de Microsoft Teams generado por Microsoft Graph. */
  teamsMeetingUrl?: string | null;
  /** El evento de Outlook está al día con la sesión (false: nunca se sincronizó o la sesión cambió después). */
  outlookSincronizado?: boolean;
  /** Fecha/hora del último sync con Outlook. */
  ultimoSyncOutlook?: string | null;
  createdAt?: Date | string | null;
  updatedAt?: Date | string | null;
}

export interface OutlookIntegrationState {
  conectado: boolean;
  emailConectado?: string | null;
  nombreCuenta?: string | null;
  autoSync: boolean;
  ultimoSync?: string | null;
}

/** Color de la etiqueta rectangular de estado de una sesión (suave, como las de formación). */
export const ESTADO_SESION_SUAVE: Record<EstadoSesion, string> = {
  Programada: 'border-sky-500/20 bg-sky-500/5 text-sky-700 dark:text-sky-300',
  Realizada: 'border-emerald-500/20 bg-emerald-500/5 text-emerald-700 dark:text-emerald-300',
  Cancelada: 'border-rose-500/20 bg-rose-500/5 text-rose-700 dark:text-rose-300',
};

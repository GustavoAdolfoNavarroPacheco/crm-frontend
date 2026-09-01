export type EstadoEstudiante = 'En formación' | 'Inscrito' | 'Formado' | 'Retirado' | 'Sin iniciar';
export type PlanEstudiante = 'Odyssey' | 'Booster';
export type EstadoPagoEstudiante = 'Pendiente' | 'Pagado' | 'Parcial' | 'Vencido';
export type MetodoPagoEstudiante = 'Transferencia' | 'Efectivo' | 'Tarjeta' | 'PSE' | 'Otro';

export const ESTADOS_PAGO_ESTUDIANTE: EstadoPagoEstudiante[] = ['Pendiente', 'Pagado', 'Parcial', 'Vencido'];
export const METODOS_PAGO_ESTUDIANTE: MetodoPagoEstudiante[] = ['Transferencia', 'Efectivo', 'Tarjeta', 'PSE', 'Otro'];
export const ROLES_ESTUDIANTE = ['Desarrollador', 'Diseñador', 'Gerente / Líder', 'Recursos Humanos', 'Estudiante', 'Otro'];

export interface Estudiante {
  id: string;
  nombre: string;
  cedula: string;
  telefono: string;
  correo: string;
  empresa: string;
  subCompania: string;
  estado: EstadoEstudiante;
  plan: PlanEstudiante;
  inscritoDesde: string;
  fechaFinalizacion: string | null;
  formacionesCount: number;
  formacionNombre?: string;
  formacionId?: string | null;
  /** Referencia/consecutivo del pago asociado a la inscripción (opcional, texto libre). */
  referenciaPago?: string;
  /** Valor total del pago — se precarga con el precio de la formación seleccionada. */
  valorPago?: number;
  estadoPago?: EstadoPagoEstudiante;
  metodoPago?: MetodoPagoEstudiante;
  /** Profesión o cargo del estudiante. */
  cargo?: string;
  rol?: string;
}

export const ESTADO_ESTUDIANTE_STYLES: Record<
  EstadoEstudiante,
  { badge: string; dot?: string }
> = {
  'En formación': {
    badge: 'border-sky-500/40 bg-sky-500/10 text-sky-700 dark:text-sky-400',
    dot: 'bg-sky-400',
  },
  Inscrito: {
    badge: 'border-slate-500/40 bg-slate-500/10 text-slate-700 dark:text-slate-300',
    dot: 'bg-slate-400',
  },
  Formado: {
    badge: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
    dot: 'bg-emerald-400',
  },
  Retirado: {
    badge: 'border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-400',
    dot: 'bg-rose-400',
  },
  'Sin iniciar': {
    badge: 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300',
    dot: 'bg-amber-400',
  },
};


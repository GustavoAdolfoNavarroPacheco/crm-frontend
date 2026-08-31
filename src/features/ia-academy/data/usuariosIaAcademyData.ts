export type RolUsuarioIaAcademy = 'Admin' | 'Trainer';
export type EstadoUsuarioIaAcademy = 'Activo' | 'Inactivo';

export interface UsuarioIaAcademy {
  id: string;
  nombre: string;
  correo: string;
  rol: RolUsuarioIaAcademy;
  estado: EstadoUsuarioIaAcademy;
  /** Ya formateada, p. ej. "06 de ago de 2026" — "—" si nunca ha ingresado. */
  ultimoIngreso: string;
  creado: string;
}

export const ROLES_USUARIO_IA_ACADEMY: RolUsuarioIaAcademy[] = ['Admin', 'Trainer'];
export const ESTADOS_USUARIO_IA_ACADEMY: EstadoUsuarioIaAcademy[] = ['Activo', 'Inactivo'];

export const ROL_USUARIO_COLOR: Record<RolUsuarioIaAcademy, string> = {
  Admin: 'border-indigo-400/40 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300',
  Trainer: 'border-emerald-400/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
};

export const ESTADO_USUARIO_COLOR: Record<EstadoUsuarioIaAcademy, string> = {
  Activo: 'border-sky-400/40 bg-sky-500/10 text-sky-700 dark:text-sky-300',
  Inactivo: 'border-slate-400/40 bg-slate-500/10 text-slate-600 dark:text-slate-400',
};

const MES_ABREV = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

/** "2026-08-27" (Date) -> "27 de ago de 2026", igual convención que los datos semilla. */
export function formatFechaLarga(date: Date): string {
  const dd = String(date.getDate()).padStart(2, '0');
  const mmm = MES_ABREV[date.getMonth()];
  return `${dd} de ${mmm} de ${date.getFullYear()}`;
}

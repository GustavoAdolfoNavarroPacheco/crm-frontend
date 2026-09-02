// Actividades y Tareas (§5.8 de la especificación funcional): generaliza el patrón
// `ContactoSeguimiento` que ya existe en Empresa (nombre, cargo, comentario, fecha) a una
// entidad reutilizable en cualquier ficha del área — Empresa, Oportunidad, Vacante, Candidato
// o Vinculación. Dos tipos en UNA sola colección (discriminados por `tipo`), mismo componente
// de UI para ambos, tal como pide la especificación.

export type TipoRegistroActividad = 'Actividad' | 'Tarea';

export type CanalActividad =
  | 'Llamada'
  | 'Correo'
  | 'Reunión'
  | 'Entrevista'
  | 'Envío de perfil'
  | 'Retroalimentación'
  | 'Otro';

export const CANALES_ACTIVIDAD: CanalActividad[] = [
  'Llamada',
  'Correo',
  'Reunión',
  'Entrevista',
  'Envío de perfil',
  'Retroalimentación',
  'Otro',
];

export type EstadoTarea = 'Pendiente' | 'Completada';

export type EntidadActividadTechLeap = 'Empresa' | 'Oportunidad' | 'Vacante' | 'Candidato' | 'Vinculacion';

export interface ActividadTechLeap {
  id: string;
  tipo: TipoRegistroActividad;
  entidadTipo: EntidadActividadTechLeap;
  entidadId: string;
  /** Desnormalizado, para listar "Mis tareas" (dashboard) sin resolver cada entidad por
   * separado. */
  entidadNombre: string;
  /** Solo aplica cuando `tipo === 'Actividad'`. */
  canal?: CanalActividad;
  comentario: string;
  responsable: string;
  /** Solo aplica cuando `tipo === 'Tarea'`. */
  fechaVencimiento?: string;
  estado?: EstadoTarea;
  createdAt: Date;
}

/** Una tarea está vencida si sigue pendiente y su fecha de vencimiento ya pasó. Se calcula al
 * vuelo (no se persiste "Vencida" como valor de `estado`) porque el job programado que
 * dispararía la alerta de "tarea vencida" (§5.9) todavía no está construido — esto evita
 * depender de él solo para saber si algo está vencido. */
export function esTareaVencida(item: ActividadTechLeap): boolean {
  if (item.tipo !== 'Tarea' || item.estado !== 'Pendiente' || !item.fechaVencimiento) return false;
  return new Date(item.fechaVencimiento) < new Date();
}

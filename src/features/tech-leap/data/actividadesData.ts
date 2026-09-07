// Actividades (§5.8 de la especificación funcional): generaliza el patrón
// `ContactoSeguimiento` que ya existe en Empresa (nombre, cargo, comentario, fecha) a un
// registro de "esto ya pasó" reutilizable en cualquier ficha del área — Oportunidad, Vacante,
// Candidato o Vinculación. Las Tareas ("esto falta por hacer") viven en su propio módulo
// (ver tareasTechLeapData.ts) — se separaron de este archivo porque una tarea de verdad
// necesita bastante más que "comentario + fecha" (prioridad, descripción, responsable
// ASIGNADO por otra persona), y forzar ambos conceptos en un solo shape los dejaba a los dos
// peor servidos.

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

export type EntidadActividadTechLeap = 'Oportunidad' | 'Vacante' | 'Candidato' | 'Vinculacion';

export interface ActividadTechLeap {
  id: string;
  entidadTipo: EntidadActividadTechLeap;
  entidadId: string;
  /** Desnormalizado, para no resolver la entidad por separado al listar. */
  entidadNombre: string;
  canal: CanalActividad;
  comentario: string;
  responsable: string;
  createdAt: Date;
}

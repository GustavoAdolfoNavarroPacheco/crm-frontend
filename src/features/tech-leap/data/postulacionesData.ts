// Postulación: entidad intermedia que resuelve la relación muchos-a-muchos entre Candidato y
// Vacante — un mismo Candidato puede postularse a varias Vacantes, cada una con su propio
// estado de proceso. Ver especificación funcional del módulo Tech Leap, sección 5.5.
// Un candidato "Seleccionado" en una Postulación es el que da origen al Proceso de Vinculación
// (sección 5.6 de la especificación) — esa entidad es un incremento aparte, todavía no
// construido; por ahora "Vinculado" es un estado terminal de la propia Postulación.

import { ESTADOS_POSTULACION_CON_AGENDA as CON_AGENDA_REGLAS } from '../reglas/alertas';
export type EstadoPostulacion =
  | 'Identificado'
  | 'Preseleccionado'
  | 'Validado'
  | 'Presentado a empresa'
  | 'En entrevista'
  | 'En prueba técnica'
  | 'Seleccionado'
  | 'Vinculado'
  | 'No seleccionado'
  | 'Retirado';

export const ESTADOS_POSTULACION: EstadoPostulacion[] = [
  'Identificado',
  'Preseleccionado',
  'Validado',
  'Presentado a empresa',
  'En entrevista',
  'En prueba técnica',
  'Seleccionado',
  'Vinculado',
  'No seleccionado',
  'Retirado',
];

/** Estados desde "Presentado a empresa" en adelante — usado por Reportes (KPI "candidatos
 * presentados") y por el Dashboard (para detectar postulaciones presentadas hace varios días
 * sin que la empresa haya dado respuesta). */
export const ESTADOS_POSTULACION_PRESENTADO_O_MAS = new Set<EstadoPostulacion>([
  'Presentado a empresa', 'En entrevista', 'En prueba técnica', 'Seleccionado', 'Vinculado', 'No seleccionado',
]);

/** Estados en los que el candidato tiene una cita con la empresa (entrevista o prueba técnica):
 * solo en estos se pide/muestra la fecha y hora, y solo estos generan el recordatorio previo. */
export const ESTADOS_POSTULACION_CON_AGENDA = new Set<EstadoPostulacion>([...CON_AGENDA_REGLAS] as EstadoPostulacion[]);

export const ESTADO_POSTULACION_STYLES: Record<EstadoPostulacion, { badge: string }> = {
  Identificado: { badge: 'border-slate-500/40 bg-slate-500/10 text-slate-700 dark:text-slate-300' },
  Preseleccionado: { badge: 'border-sky-500/40 bg-sky-500/10 text-sky-700 dark:text-sky-400' },
  Validado: { badge: 'border-blue-500/40 bg-blue-500/10 text-blue-700 dark:text-blue-400' },
  'Presentado a empresa': { badge: 'border-indigo-500/40 bg-indigo-500/10 text-indigo-700 dark:text-indigo-400' },
  'En entrevista': { badge: 'border-purple-500/40 bg-purple-500/10 text-purple-700 dark:text-purple-400' },
  'En prueba técnica': { badge: 'border-violet-500/40 bg-violet-500/10 text-violet-700 dark:text-violet-400' },
  Seleccionado: { badge: 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300' },
  Vinculado: { badge: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400' },
  'No seleccionado': { badge: 'border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-400' },
  Retirado: { badge: 'border-zinc-500/40 bg-zinc-500/10 text-zinc-700 dark:text-zinc-400' },
};

/** Todo cambio de estado exige fecha, responsable y observación — nunca es un cambio
 * "silencioso" (regla transversal de la especificación, sección 8). Se registra aquí, en la
 * propia Postulación, en vez de en la colección genérica `tech_leap_historial` (sección 5.11)
 * — este mecanismo ya existía antes de esa colección; no se migra en este cambio para no
 * arriesgar los datos ya guardados de producción, pero `responsable` sí se corrige a
 * obligatorio (auditoría del módulo: antes faltaba por completo). */
export interface EventoEstadoPostulacion {
  id: string;
  estado: EstadoPostulacion;
  fecha: string;
  responsable: string;
  motivo?: string;
}

export interface Postulacion {
  id: string;
  candidatoId: string;
  /** Desnormalizado desde Candidato, para no depender de un join al listar/filtrar. */
  candidatoNombre: string;
  candidatoDocumento: string;
  vacanteId: string;
  /** Desnormalizado desde Vacante/Empresa, para no depender de un join al listar/filtrar. */
  vacanteTitulo: string;
  empresaNombre: string;
  estado: EstadoPostulacion;
  fechaPostulacion: string;
  observaciones?: string;
  /** Fecha (YYYY-MM-DD) y hora (HH:mm) de la entrevista o prueba técnica en curso — ver
   * ESTADOS_POSTULACION_CON_AGENDA. Alimenta el recordatorio "Entrevista hoy/mañana". */
  fechaEntrevista?: string;
  horaEntrevista?: string | null;
  historialEstados: EventoEstadoPostulacion[];
  createdAt: string;
  updatedAt?: string;
}

/** Días entre que la Postulación llegó a "Presentado a empresa" y a "En entrevista" — usado por
 * Reportes para el KPI "tiempo de respuesta del candidato" (§8.2, marcado como PARCIALMENTE
 * RESUELTO en la verificación de requerimientos por falta de este dato). Definición acordada
 * con el área: mide cuánto tarda el candidato en confirmar disponibilidad una vez presentado a
 * la empresa, no el proceso completo de selección. `historialEstados` ya vive embebido en la
 * propia Postulación (ver comentario de la interfaz arriba), así que no requiere ninguna
 * consulta adicional a Firestore. Devuelve `null` cuando la postulación no pasó por ambos
 * estados (todavía no llegó a "En entrevista", o se salteó directo a otro estado). */
export function tiempoRespuestaCandidatoDias(postulacion: Postulacion): number | null {
  const eventos = [...postulacion.historialEstados].sort(
    (a, b) => new Date(a.fecha).getTime() - new Date(b.fecha).getTime(),
  );
  const eventoPresentado = eventos.find((e) => e.estado === 'Presentado a empresa');
  if (!eventoPresentado) return null;
  const fechaPresentado = new Date(eventoPresentado.fecha).getTime();
  const eventoEntrevista = eventos.find((e) => e.estado === 'En entrevista' && new Date(e.fecha).getTime() >= fechaPresentado);
  if (!eventoEntrevista) return null;
  const dias = (new Date(eventoEntrevista.fecha).getTime() - fechaPresentado) / (24 * 60 * 60 * 1000);
  return dias >= 0 ? dias : null;
}

export interface ResumenPostulados {
  total: number;
  /** Iniciales de hasta 3 candidatos (los más avanzados primero). */
  iniciales: string[];
  /** Avance más relevante: "1 en entrevista", "2 seleccionados", "Sin candidatos activos"… */
  avance: string;
}

/** Del más avanzado al menos avanzado, con cómo se nombra cada grupo (singular, plural). Los
 * estados previos a presentar a la empresa se agrupan como "en preselección". */
const AVANCE_POSTULACION: { estados: EstadoPostulacion[]; singular: string; plural: string }[] = [
  { estados: ['Vinculado'], singular: 'vinculado', plural: 'vinculados' },
  { estados: ['Seleccionado'], singular: 'seleccionado', plural: 'seleccionados' },
  { estados: ['En prueba técnica'], singular: 'en prueba técnica', plural: 'en prueba técnica' },
  { estados: ['En entrevista'], singular: 'en entrevista', plural: 'en entrevista' },
  { estados: ['Presentado a empresa'], singular: 'presentado', plural: 'presentados' },
  { estados: ['Identificado', 'Preseleccionado', 'Validado'], singular: 'en preselección', plural: 'en preselección' },
];

/** Iniciales para el avatar del candidato (ignora anotaciones entre paréntesis). */
export function inicialesCandidato(nombre: string): string {
  const palabras = nombre.replace(/\(.*?\)/g, '').trim().split(/\s+/).filter(Boolean);
  return ((palabras[0]?.[0] ?? '') + (palabras[1]?.[0] ?? '')).toUpperCase() || '?';
}

/** 0 = más avanzado (Vinculado); los descartados (No seleccionado, Retirado) van al final. */
export function nivelAvancePostulacion(estado: EstadoPostulacion): number {
  const i = AVANCE_POSTULACION.findIndex((g) => g.estados.includes(estado));
  return i === -1 ? AVANCE_POSTULACION.length : i;
}

/** Resumen de postulados por vacante, para la columna "Postulados" de Vacantes. */
export function resumirPostulados(postulaciones: Postulacion[]): Map<string, ResumenPostulados> {
  const porVacante = new Map<string, Postulacion[]>();
  postulaciones.forEach((p) => porVacante.set(p.vacanteId, [...(porVacante.get(p.vacanteId) ?? []), p]));

  const resumen = new Map<string, ResumenPostulados>();
  porVacante.forEach((lista, vacanteId) => {
    const ordenadas = [...lista].sort((a, b) => nivelAvancePostulacion(a.estado) - nivelAvancePostulacion(b.estado));
    const grupo = AVANCE_POSTULACION.find((g) => lista.some((p) => g.estados.includes(p.estado)));
    const enGrupo = grupo ? lista.filter((p) => grupo.estados.includes(p.estado)).length : 0;
    resumen.set(vacanteId, {
      total: lista.length,
      iniciales: ordenadas.slice(0, 3).map((p) => inicialesCandidato(p.candidatoNombre)),
      avance: grupo ? `${enGrupo} ${enGrupo === 1 ? grupo.singular : grupo.plural}` : 'Sin candidatos activos',
    });
  });
  return resumen;
}

export interface ProcesosCandidato {
  /** Postulaciones en curso (ni vinculadas ni descartadas), de la más avanzada a la menos. */
  activas: Postulacion[];
  /** Postulación con la que el candidato quedó vinculado, si la hay. */
  vinculada?: Postulacion;
}

const ESTADOS_POSTULACION_CERRADOS = new Set<EstadoPostulacion>(['Vinculado', 'No seleccionado', 'Retirado']);

/** Procesos de cada candidato, para la columna "Postulaciones activas" de Candidatos. */
export function resumirProcesosCandidato(postulaciones: Postulacion[]): Map<string, ProcesosCandidato> {
  const resumen = new Map<string, ProcesosCandidato>();
  postulaciones.forEach((p) => {
    const actual = resumen.get(p.candidatoId) ?? { activas: [] };
    if (p.estado === 'Vinculado') actual.vinculada = p;
    else if (!ESTADOS_POSTULACION_CERRADOS.has(p.estado)) actual.activas.push(p);
    resumen.set(p.candidatoId, actual);
  });
  resumen.forEach((r) => r.activas.sort((a, b) => nivelAvancePostulacion(a.estado) - nivelAvancePostulacion(b.estado)));
  return resumen;
}

export interface EmbudoSeleccion {
  presentados: number;
  entrevistados: number;
  enPruebaTecnica: number;
  seleccionados: number;
  vinculados: number;
}

/** Cuántas postulaciones llegaron ALGUNA VEZ a cada etapa del proceso de selección (según su
 * historial de estados, además del estado actual): un candidato entrevistado que después quedó
 * "No seleccionado" o se retiró sigue contando como entrevistado. Alimenta Reportes
 * (entrevistas realizadas y candidatos seleccionados, §8.1/§8.2 del levantamiento). */
export function resumirEmbudoSeleccion(postulaciones: Postulacion[]): EmbudoSeleccion {
  const llego = (p: Postulacion, estados: EstadoPostulacion[]) =>
    estados.includes(p.estado) || (p.historialEstados ?? []).some((e) => estados.includes(e.estado));
  const contar = (estados: EstadoPostulacion[]) => postulaciones.filter((p) => llego(p, estados)).length;
  return {
    presentados: contar(['Presentado a empresa', 'En entrevista', 'En prueba técnica', 'Seleccionado', 'Vinculado']),
    entrevistados: contar(['En entrevista']),
    enPruebaTecnica: contar(['En prueba técnica']),
    seleccionados: contar(['Seleccionado', 'Vinculado']),
    vinculados: contar(['Vinculado']),
  };
}

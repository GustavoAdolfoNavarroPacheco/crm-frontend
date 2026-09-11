import { TRAINERS_FORMACION } from './formacionesData';

export interface BloqueCalendario {
  id: string;
  trainer: string | null; // null = "Sin trainer"
  /** "2026-08-24" */
  dia: string;
  /** "08:00" */
  horaInicio: string;
  /** "10:00" */
  horaFin: string;
  empresa: string;
  sesion: string;
  /** Sesion.id que originó este bloque — permite editar/eliminar el bloque al editar/eliminar la sesión. */
  sesionId: string;
}

/** Color por trainer: punto de la leyenda + estilo del bloque en la grilla. Mismo trainer,
 * mismo color, en toda la semana — así se puede seguir a una persona de un vistazo. */
export const TRAINER_COLOR: Record<string, { dot: string; block: string }> = {
  'Jorge Cristancho': {
    dot: 'bg-violet-500',
    block: 'border-violet-400/50 bg-violet-500/15 text-violet-900 dark:text-violet-100',
  },
  'Juan Florez': {
    dot: 'bg-sky-500',
    block: 'border-sky-400/50 bg-sky-500/15 text-sky-900 dark:text-sky-100',
  },
  'Santiago Laguado': {
    dot: 'bg-amber-500',
    block: 'border-amber-400/50 bg-amber-500/15 text-amber-900 dark:text-amber-100',
  },
  'Sergio Rojas': {
    dot: 'bg-teal-500',
    block: 'border-teal-400/50 bg-teal-500/15 text-teal-900 dark:text-teal-100',
  },
};

export const SIN_TRAINER_COLOR = {
  dot: 'bg-slate-400',
  block: 'border-border bg-muted text-muted-foreground',
};

export function getTrainerColor(trainer: string | null) {
  return (trainer && TRAINER_COLOR[trainer]) || SIN_TRAINER_COLOR;
}

/** Leyenda: los 4 trainers reales + "Sin trainer", en ese orden. */
export const LEYENDA_CALENDARIO: { label: string; trainer: string | null }[] = [
  ...TRAINERS_FORMACION.map((t) => ({ label: t, trainer: t })),
  { label: 'Sin trainer', trainer: null },
];

// ---------------------------------------------------------------------------
// Helpers de fecha/hora compartidos entre la grilla (CalendarioPage) y el
// modal de creación de sesiones (CrearSesionDialog) — una sola fuente de
// verdad para el rango de horas de la grilla y el formato de fecha corta.
// ---------------------------------------------------------------------------

// Antes 0-23 (24h, obligaba a hacer scroll para ver la semana completa) — el horario real de
// formaciones nunca empieza antes de las 6am ni sigue pasadas las 9pm, así que acotar el rango
// deja las 16 horas visibles caber siempre en el alto disponible (ver rowHeight dinámico en
// CalendarioPage, calculado para que GRID_HEIGHT nunca exceda el contenedor).
export const START_HOUR = 6;
export const END_HOUR = 21;
export const ROW_HEIGHT = 48;
export const HOURS = Array.from({ length: END_HOUR - START_HOUR + 1 }, (_, i) => START_HOUR + i);
export const GRID_HEIGHT = HOURS.length * ROW_HEIGHT;

export const DIA_NOMBRES = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
export const MES_ABREV = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const MESES_CORTOS: Record<string, number> = {
  ene: 0, feb: 1, mar: 2, abr: 3, may: 4, jun: 5,
  jul: 6, ago: 7, sep: 8, oct: 9, nov: 10, dic: 11,
};

export function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

export function toISO(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** La grilla del Calendario solo muestra lunes–sábado (ver DIA_NOMBRES) — un domingo nunca
 * se vería, así que no se pueden crear sesiones ese día. */
export function esDomingo(iso: string): boolean {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).getDay() === 0;
}

export function formatHora(h: number): string {
  const periodo = h < 12 ? 'am' : 'pm';
  const hora12 = h % 12 === 0 ? 12 : h % 12;
  return `${hora12}:00 ${periodo}`;
}

/** "29 ago 2026" (formato usado por Permisos/Sesiones) -> "2026-08-29". */
export function parseFechaCortaToISO(fecha: string): string {
  const [dia, mesAbbr, anio] = fecha.split(' ');
  const mes = MESES_CORTOS[(mesAbbr || '').toLowerCase()] ?? 0;
  return toISO(new Date(Number(anio), mes, Number(dia)));
}

/** "2026-08-24" -> "24 ago 2026", igual convención que Sesion.fecha. */
export function formatFechaLarga(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  return `${d} ${MES_ABREV[m - 1]} ${y}`;
}

export function toMinutes(hora: string): number {
  const [h, m] = hora.split(':').map(Number);
  return h * 60 + m;
}

/** "08:00" + 2 horas -> "10:00" (se queda dentro de un solo día, suficiente para este caso). */
export function addHoras(hora: string, horas: number): string {
  const totalMin = toMinutes(hora) + horas * 60;
  const h = Math.floor(totalMin / 60) % 24;
  const m = totalMin % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

interface ConHorario {
  horaInicio: string;
  horaFin: string;
}

/** Reparte en columnas los bloques que se solapan en el tiempo dentro de un mismo día
 * (estilo Google Calendar), para que se vean uno al lado del otro en vez de superpuestos.
 * Genérica porque tanto los bloques de sesión como los de permiso necesitan este cálculo. */
export function layoutBloquesDelDia<T extends ConHorario>(bloques: T[]): (T & { col: number; cols: number })[] {
  const sorted = [...bloques].sort((a, b) => toMinutes(a.horaInicio) - toMinutes(b.horaInicio));

  const clusters: T[][] = [];
  let current: T[] = [];
  let currentEnd = -Infinity;
  for (const b of sorted) {
    const start = toMinutes(b.horaInicio);
    if (current.length && start >= currentEnd) {
      clusters.push(current);
      current = [];
      currentEnd = -Infinity;
    }
    current.push(b);
    currentEnd = Math.max(currentEnd, toMinutes(b.horaFin));
  }
  if (current.length) clusters.push(current);

  const result: (T & { col: number; cols: number })[] = [];
  clusters.forEach((cluster) => {
    const colEnds: number[] = [];
    const assigned: { block: T; col: number }[] = [];
    cluster.forEach((b) => {
      const start = toMinutes(b.horaInicio);
      let col = colEnds.findIndex((end) => end <= start);
      if (col === -1) {
        col = colEnds.length;
        colEnds.push(toMinutes(b.horaFin));
      } else {
        colEnds[col] = toMinutes(b.horaFin);
      }
      assigned.push({ block: b, col });
    });
    const totalCols = colEnds.length;
    assigned.forEach(({ block, col }) => result.push({ ...block, col, cols: totalCols }));
  });
  return result;
}

/** Calcula el lunes de la semana de la fecha dada (por defecto la fecha actual).
 * Garantiza que el calendario siempre abra en la semana en curso. */
export function getMondayOfWeek(d: Date = new Date()): Date {
  const date = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const day = date.getDay(); // 0 = Domingo, 1 = Lunes, ..., 6 = Sábado
  const diff = day === 0 ? -6 : 1 - day;
  date.setDate(date.getDate() + diff);
  return date;
}

export interface ConflictoAgenda {
  tipo: 'sesion' | 'permiso';
  descripcion: string;
}

/** Valida si un trainer tiene conflicto de horario con otra sesión o un permiso aprobado. */
export function validarConflictoAgendaTrainer(
  trainer: string | null | undefined,
  diaISO: string,
  horaInicio: string,
  horaFin: string,
  todosBloques: BloqueCalendario[],
  solicitudesPermiso: Array<{
    id: string;
    trainer: string;
    fecha: string;
    horaInicio: string;
    horaFin: string;
    motivo?: string;
    estado: string;
  }>,
  ignoreSesionId?: string,
): ConflictoAgenda | null {
  if (!trainer || trainer === 'Sin asignar' || !diaISO || !horaInicio || !horaFin) return null;
  const startMin = toMinutes(horaInicio);
  const endMin = toMinutes(horaFin);

  // 1. Conflicto con otra sesión del trainer
  const bloqueConflicto = todosBloques.find(
    (b) =>
      b.trainer === trainer &&
      b.dia === diaISO &&
      b.sesionId !== ignoreSesionId &&
      toMinutes(b.horaInicio) < endMin &&
      toMinutes(b.horaFin) > startMin,
  );
  if (bloqueConflicto) {
    return {
      tipo: 'sesion',
      descripcion: `${trainer} ya tiene la sesión "${bloqueConflicto.sesion}" (${bloqueConflicto.empresa}) de ${bloqueConflicto.horaInicio} a ${bloqueConflicto.horaFin} el ${formatFechaLarga(diaISO)}.`,
    };
  }

  // 2. Conflicto con permiso aprobado
  const permisoConflicto = solicitudesPermiso.find(
    (p) =>
      p.estado === 'Aprobado' &&
      p.trainer === trainer &&
      parseFechaCortaToISO(p.fecha) === diaISO &&
      toMinutes(p.horaInicio) < endMin &&
      toMinutes(p.horaFin) > startMin,
  );
  if (permisoConflicto) {
    return {
      tipo: 'permiso',
      descripcion: `${trainer} tiene un permiso aprobado (${permisoConflicto.motivo || 'Ausencia'}) de ${permisoConflicto.horaInicio} a ${permisoConflicto.horaFin} el ${formatFechaLarga(diaISO)}.`,
    };
  }

  return null;
}


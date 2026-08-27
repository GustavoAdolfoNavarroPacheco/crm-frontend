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

// Semana del 24 al 29 de agosto de 2026 — mismo período que usa el resto de datos de
// ejemplo del Dashboard de IA Academy.
export const BLOQUES_CALENDARIO: BloqueCalendario[] = [
  // Lunes 24
  { id: 'b-01', trainer: 'Juan Florez', dia: '2026-08-24', horaInicio: '08:00', horaFin: '12:00', empresa: 'Comultrasan', sesion: '1. Sesión' },
  { id: 'b-02', trainer: null, dia: '2026-08-24', horaInicio: '09:00', horaFin: '11:00', empresa: 'Reuniones', sesion: '3. Impulso Empresarial' },
  { id: 'b-03', trainer: 'Juan Florez', dia: '2026-08-24', horaInicio: '12:00', horaFin: '13:00', empresa: 'Megamall', sesion: '4. Sesión' },
  { id: 'b-04', trainer: 'Santiago Laguado', dia: '2026-08-24', horaInicio: '13:00', horaFin: '15:30', empresa: 'Alafecha - Creación de agentes', sesion: 'Sesión' },
  { id: 'b-05', trainer: 'Jorge Cristancho', dia: '2026-08-24', horaInicio: '13:00', horaFin: '14:30', empresa: 'Comultrasan', sesion: 'Sesión 2' },

  // Martes 25
  { id: 'b-06', trainer: 'Jorge Cristancho', dia: '2026-08-25', horaInicio: '08:00', horaFin: '10:00', empresa: 'Cajasan - Impacto social', sesion: '1. Sesión' },
  { id: 'b-07', trainer: 'Juan Florez', dia: '2026-08-25', horaInicio: '08:00', horaFin: '09:00', empresa: 'Comultrasan', sesion: '2. Sesión' },
  { id: 'b-08', trainer: 'Sergio Rojas', dia: '2026-08-25', horaInicio: '09:00', horaFin: '11:00', empresa: 'CJ - Formación Zona Franca', sesion: '1. Sesión' },
  { id: 'b-09', trainer: 'Sergio Rojas', dia: '2026-08-25', horaInicio: '09:00', horaFin: '10:00', empresa: 'Soliplast', sesion: '1. Sesión' },
  { id: 'b-10', trainer: 'Juan Florez', dia: '2026-08-25', horaInicio: '13:00', horaFin: '15:00', empresa: 'Comultrasan', sesion: '3. Sesión' },
  { id: 'b-11', trainer: 'Santiago Laguado', dia: '2026-08-25', horaInicio: '16:00', horaFin: '17:00', empresa: 'Formación VIP - Sec. Educación', sesion: '6. Sesión' },
  { id: 'b-12', trainer: 'Jorge Cristancho', dia: '2026-08-25', horaInicio: '18:00', horaFin: '20:00', empresa: 'Claude IA - Consuegra VIP', sesion: '7. Sesión' },

  // Miércoles 26
  { id: 'b-13', trainer: 'Jorge Cristancho', dia: '2026-08-26', horaInicio: '08:00', horaFin: '10:00', empresa: 'Cajasan - Impacto social', sesion: '2. Sesión' },
  { id: 'b-14', trainer: 'Juan Florez', dia: '2026-08-26', horaInicio: '08:00', horaFin: '10:00', empresa: 'Comultrasan', sesion: '3. Sesión' },
  { id: 'b-15', trainer: 'Sergio Rojas', dia: '2026-08-26', horaInicio: '09:00', horaFin: '10:00', empresa: 'Soliplast', sesion: '2. Sesión' },
  { id: 'b-16', trainer: 'Juan Florez', dia: '2026-08-26', horaInicio: '13:00', horaFin: '15:00', empresa: 'Comultrasan', sesion: 'Sesión' },
  { id: 'b-17', trainer: 'Jorge Cristancho', dia: '2026-08-26', horaInicio: '18:00', horaFin: '20:00', empresa: 'Claude IA - Consuegra VIP', sesion: '8. Sesión' },

  // Jueves 27
  { id: 'b-18', trainer: 'Jorge Cristancho', dia: '2026-08-27', horaInicio: '08:00', horaFin: '10:00', empresa: 'Cajasan - Impacto social', sesion: '3. Sesión' },
  { id: 'b-19', trainer: 'Santiago Laguado', dia: '2026-08-27', horaInicio: '08:00', horaFin: '11:00', empresa: 'Formación IA | Grafosoft', sesion: '1. Sesión' },
  { id: 'b-20', trainer: 'Sergio Rojas', dia: '2026-08-27', horaInicio: '09:00', horaFin: '11:00', empresa: 'CJ - Formación Zona Franca', sesion: '2. Sesión' },
  { id: 'b-21', trainer: 'Juan Florez', dia: '2026-08-27', horaInicio: '13:00', horaFin: '15:00', empresa: 'Comultrasan', sesion: '4. Sesión' },
  { id: 'b-22', trainer: 'Jorge Cristancho', dia: '2026-08-27', horaInicio: '18:00', horaFin: '20:00', empresa: 'Claude IA - Consuegra VIP', sesion: '9. Sesión' },

  // Viernes 28
  { id: 'b-23', trainer: 'Jorge Cristancho', dia: '2026-08-28', horaInicio: '08:00', horaFin: '10:00', empresa: 'Cajasan - Impacto social', sesion: '4. Sesión' },
  { id: 'b-24', trainer: 'Sergio Rojas', dia: '2026-08-28', horaInicio: '09:00', horaFin: '10:00', empresa: 'Soliplast', sesion: '3. Sesión' },
  { id: 'b-25', trainer: 'Santiago Laguado', dia: '2026-08-28', horaInicio: '09:00', horaFin: '11:00', empresa: 'Ma peñalosa', sesion: '12. Sesión' },
  { id: 'b-26', trainer: 'Santiago Laguado', dia: '2026-08-28', horaInicio: '14:00', horaFin: '16:00', empresa: 'Alafecha - Creación de agentes', sesion: 'Sesión' },
  { id: 'b-27', trainer: 'Santiago Laguado', dia: '2026-08-28', horaInicio: '16:00', horaFin: '17:00', empresa: 'Formación VIP - Sec. Educación', sesion: '7. Sesión' },
];

// ---------------------------------------------------------------------------
// Helpers de fecha/hora compartidos entre la grilla (CalendarioPage) y el
// modal de creación de sesiones (CrearSesionDialog) — una sola fuente de
// verdad para el rango de horas de la grilla y el formato de fecha corta.
// ---------------------------------------------------------------------------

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

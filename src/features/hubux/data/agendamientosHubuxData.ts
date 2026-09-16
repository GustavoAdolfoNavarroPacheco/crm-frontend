// Grilla de Agendamiento de Hubux — reemplaza el "agendar uno por uno" que Paola señaló como su
// actividad más lenta (encuesta de requerimientos, sección "Problemas y oportunidades de
// mejora"). Ver §06 de entregas/Hubux_Plan_Desarrollo.html para el diseño original.

export type EstadoAgendamientoHubux = 'Reservado' | 'Confirmado' | 'Bloqueado';

export const ESTADOS_AGENDAMIENTO_HUBUX: EstadoAgendamientoHubux[] = ['Reservado', 'Confirmado', 'Bloqueado'];

export interface AgendamientoHubux {
  id: string;
  espacioId: string;
  /** YYYY-MM-DD */
  fecha: string;
  /** "HH:00" — la grilla trabaja en franjas de 1 hora (ver FRANJAS_HORA_HUBUX). */
  horaInicio: string;
  horaFin: string;
  estado: EstadoAgendamientoHubux;
  /** Quién ocupa el espacio. Texto libre porque no todo agendamiento viene de una Oportunidad
   * formal (p. ej. un uso interno) — si sí viene de una, `oportunidadId` la referencia y
   * `cliente` se desnormaliza desde ella al crear. */
  cliente?: string;
  oportunidadId?: string;
  observaciones?: string;
  /** 'manual' hoy siempre; 'automatización' queda listo para cuando la automatización de
   * ocupación del ecosistema del área (prevista para septiembre 2026) empiece a escribir
   * disponibilidad directamente — ver §09 del plan. */
  origen: 'manual' | 'automatización';
  createdAt: string;
  updatedAt?: string;
}

/** Franja horaria que cubre la grilla — 7:00 a 21:00, en bloques de 1 hora. Suficiente para
 * formación entre semana y eventos de fin de semana en Hunters; se ajusta aquí si Paola necesita
 * un rango distinto, sin tocar el resto del apartado. */
const HORA_INICIO_GRID_HUBUX = 7;
const HORA_FIN_GRID_HUBUX = 21;

export interface FranjaHoraHubux {
  horaInicio: string;
  horaFin: string;
  label: string;
}

function pad(h: number): string {
  return String(h).padStart(2, '0');
}

/** "07:00" -> "7:00 AM", "13:00" -> "1:00 PM" — solo para mostrar en el encabezado de la grilla;
 * `horaInicio`/`horaFin` siguen en formato 24h ("HH:00") como clave interna de datos. */
export function formatHora12h(hora: string): string {
  const [hStr, mStr] = hora.split(':');
  const h = Number(hStr);
  const periodo = h < 12 ? 'AM' : 'PM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${mStr} ${periodo}`;
}

export const FRANJAS_HORA_HUBUX: FranjaHoraHubux[] = Array.from(
  { length: HORA_FIN_GRID_HUBUX - HORA_INICIO_GRID_HUBUX },
  (_, i) => {
    const inicio = HORA_INICIO_GRID_HUBUX + i;
    const fin = inicio + 1;
    return { horaInicio: `${pad(inicio)}:00`, horaFin: `${pad(fin)}:00`, label: `${inicio}-${fin}` };
  },
);

export const ESTADO_AGENDAMIENTO_HUBUX_COLOR: Record<EstadoAgendamientoHubux, { badge: string; fill: string; border: string }> = {
  Reservado: {
    badge: 'border-sky-400/40 bg-sky-500/10 text-sky-700 dark:text-sky-300',
    fill: 'bg-sky-500/15 dark:bg-sky-500/20',
    border: 'border-sky-500/50',
  },
  Confirmado: {
    badge: 'border-emerald-400/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
    fill: 'bg-emerald-500/15 dark:bg-emerald-500/20',
    border: 'border-emerald-500/50',
  },
  Bloqueado: {
    badge: 'border-rose-400/40 bg-rose-500/10 text-rose-700 dark:text-rose-300',
    fill: 'bg-rose-500/15 dark:bg-rose-500/20',
    border: 'border-rose-500/50',
  },
};

/** Color del badge de "Ocup." según qué tan lleno está el espacio — mismo patrón semántico
 * (border/40 · bg/10 · text-700/dark:text-300) que ESTADO_AGENDAMIENTO_HUBUX_COLOR, en vez del
 * número plano en azul primario que no distinguía a simple vista un espacio vacío de uno lleno. */
export function colorPorOcupacionHubux(ocupacion: number): string {
  if (ocupacion === 0) return 'border-slate-400/30 bg-slate-500/10 text-slate-600 dark:text-slate-400';
  if (ocupacion < 40) return 'border-sky-400/40 bg-sky-500/10 text-sky-700 dark:text-sky-300';
  if (ocupacion < 70) return 'border-amber-400/40 bg-amber-500/10 text-amber-700 dark:text-amber-300';
  return 'border-emerald-400/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300';
}

/** Devuelve, para un espacio y fecha dados, el agendamiento (si existe) cuyo rango
 * [horaInicio, horaFin) cubre la franja indicada — un agendamiento puede abarcar varias franjas
 * seguidas (p. ej. Auditorio 9:00-12:00), así que la comparación es por rango, no por igualdad
 * exacta. Las horas están en formato "HH:00", comparables lexicográficamente dentro del mismo día. */
export function buscarAgendamiento(
  agendamientos: AgendamientoHubux[],
  espacioId: string,
  fecha: string,
  horaInicio: string,
): AgendamientoHubux | undefined {
  return agendamientos.find(
    (a) => a.espacioId === espacioId && a.fecha === fecha && horaInicio >= a.horaInicio && horaInicio < a.horaFin,
  );
}

/** % de franjas de la grilla ocupadas (Reservado o Confirmado; Bloqueado no cuenta como
 * ocupación real de cliente) de un espacio en una fecha. */
export function calcularOcupacionEspacio(agendamientos: AgendamientoHubux[], espacioId: string, fecha: string): number {
  if (FRANJAS_HORA_HUBUX.length === 0) return 0;
  const franjasOcupadas = FRANJAS_HORA_HUBUX.filter((f) => {
    const a = buscarAgendamiento(agendamientos, espacioId, fecha, f.horaInicio);
    return a && (a.estado === 'Reservado' || a.estado === 'Confirmado');
  }).length;
  return Math.round((franjasOcupadas / FRANJAS_HORA_HUBUX.length) * 100);
}

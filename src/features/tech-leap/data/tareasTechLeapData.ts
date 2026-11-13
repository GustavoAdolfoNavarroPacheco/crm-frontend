// Tareas de Tech Leap: apartado propio (§5.8 de la especificación funcional, "pendiente
// futuro"), separado de Actividad (registro pasado, ver actividadesData.ts). Se separó del
// modelo combinado Actividad/Tarea original porque una tarea de verdad necesita bastante más
// que "comentario + fecha": prioridad, descripción, y sobre todo un responsable ASIGNADO por
// otra persona (no solo quien la crea) — nada de eso encaja bien en el mismo shape que un
// registro de actividad ya cerrado.

/** «Pausada»: la tarea se detuvo a propósito y se retomará. No cuenta como vencida ni genera alertas mientras esté así; al reanudarla vuelve a Pendiente o En progreso. */
export type EstadoTareaTechLeap = 'Pendiente' | 'En progreso' | 'Pausada' | 'Completada';

export const ESTADOS_TAREA_TECH_LEAP: EstadoTareaTechLeap[] = ['Pendiente', 'En progreso', 'Pausada', 'Completada'];

// Puntos/barras suavizados con opacidad (feedback: "los colores se sienten muy fuertes") —
// excepto el rojo/rosa (Urgente en PRIORIDAD_TAREA_TECH_LEAP_STYLES más abajo), que se deja a
// plena saturación a propósito: es la única señal de alerta y debe seguir destacando.
// `header`: para la barra superior de cada columna del Kanban (ver KanbanColumn en
// TareasTechLeapPage.tsx) — Pendiente gris suave, En progreso azul pastel, Completada verde
// pastel. Más marcado que `badge` (bg-color-500/10, pensado para texto encima, no para leerse
// como el color de fondo de toda una barra) en modo claro; en oscuro se queda en ese mismo tono
// tenue de `badge` porque un pastel-100 sólido ahí se ve lavado/demasiado brillante sobre la
// tarjeta oscura.
export const ESTADO_TAREA_TECH_LEAP_STYLES: Record<EstadoTareaTechLeap, { badge: string; dot: string; header: string }> = {
  Pendiente: { badge: 'border-slate-500/40 bg-slate-500/10 text-slate-700 dark:text-slate-300', dot: 'bg-slate-400/60', header: 'bg-slate-200/70 dark:bg-slate-500/10' },
  'En progreso': { badge: 'border-sky-500/40 bg-sky-500/10 text-sky-700 dark:text-sky-400', dot: 'bg-sky-500/60', header: 'bg-sky-100 dark:bg-sky-500/10' },
  Pausada: { badge: 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-400', dot: 'bg-amber-500/60', header: 'bg-amber-100 dark:bg-amber-500/10' },
  Completada: { badge: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400', dot: 'bg-emerald-500/60', header: 'bg-emerald-100 dark:bg-emerald-500/10' },
};

export type PrioridadTareaTechLeap = 'Baja' | 'Media' | 'Alta' | 'Urgente';

export const PRIORIDADES_TAREA_TECH_LEAP: PrioridadTareaTechLeap[] = ['Baja', 'Media', 'Alta', 'Urgente'];

export const PRIORIDAD_TAREA_TECH_LEAP_STYLES: Record<PrioridadTareaTechLeap, { badge: string; bar: string }> = {
  Baja: { badge: 'border-slate-400/30 bg-slate-500/[0.07] text-slate-600 dark:text-slate-300', bar: 'bg-slate-300/60' },
  Media: { badge: 'border-sky-400/30 bg-sky-500/[0.07] text-sky-700 dark:text-sky-400', bar: 'bg-sky-300/60' },
  Alta: { badge: 'border-amber-400/35 bg-amber-500/8 text-amber-700 dark:text-amber-300', bar: 'bg-amber-300/70' },
  // Urgente sigue siendo el único rojo del tablero, pero suavizado: se distingue sin gritar.
  Urgente: { badge: 'border-rose-400/35 bg-rose-500/8 text-rose-700 dark:text-rose-400', bar: 'bg-rose-400/70' },
};

/**
 * Estilo de la prioridad de una tarea. Una prioridad que no es una de las cuatro (dato antiguo o importado) se muestra como Media: la pantalla
 * sigue funcionando y la tarea se puede corregir, en vez de romperse al leer una propiedad de algo que no existe.
 */
export const estiloPrioridadTarea = (prioridad: string) => PRIORIDAD_TAREA_TECH_LEAP_STYLES[prioridad as PrioridadTareaTechLeap] ?? PRIORIDAD_TAREA_TECH_LEAP_STYLES.Media;

/** Estilo del estado de una tarea; uno desconocido se muestra como Pendiente (mismo criterio que el tablero, que lo agrupa ahí). */
export const estiloEstadoTarea = (estado: string) => ESTADO_TAREA_TECH_LEAP_STYLES[estado as EstadoTareaTechLeap] ?? ESTADO_TAREA_TECH_LEAP_STYLES.Pendiente;

/** A diferencia de Actividad, una Tarea puede no estar ligada a ninguna entidad ('General') —
 * por ejemplo "Preparar el reporte mensual para el área". */
export type EntidadTareaTechLeap = 'Oportunidad' | 'Vacante' | 'Candidato' | 'Vinculacion' | 'General';

export interface TareaTechLeap {
  id: string;
  titulo: string;
  descripcion?: string;
  entidadTipo: EntidadTareaTechLeap;
  entidadId?: string;
  /** Desnormalizado, para no resolver la entidad por separado en la lista/kanban. */
  entidadNombre?: string;
  prioridad: PrioridadTareaTechLeap;
  estado: EstadoTareaTechLeap;
  /** A quién se le asignó la tarea — puede ser distinto de quien la creó. */
  responsable: string;
  creadoPor: string;
  fechaVencimiento: string;
  fechaCompletada?: string;
  createdAt: Date;
  updatedAt?: string;
}

// Reexportada tal cual para no tener que tocar cada archivo que ya la importa de aquí — ahora
// vive en fechaUtils.ts porque Factura/Recaudo (facturasTechLeapData.ts) también la necesitan.
export { fechaSoloDiaALocal } from './fechaUtils';
import { fechaSoloDiaALocal } from './fechaUtils';
import { esTareaSinVencimiento } from '../reglas/alertas';

export function esTareaTechLeapVencida(tarea: TareaTechLeap): boolean {
  if (esTareaSinVencimiento(tarea.estado)) return false;
  return fechaSoloDiaALocal(tarea.fechaVencimiento) < new Date();
}

export interface MetricasTareasTechLeap {
  totalPendientes: number;
  totalEnProgreso: number;
  totalVencidas: number;
  totalCompletadasSemana: number;
}

/** Métricas resumen para la franja de KPIs de Tareas — mismo patrón que
 * `calcularMetricasTechLeap` en oportunidadesData.ts. "Completadas esta semana" mira
 * `fechaCompletada` (no `updatedAt`) porque es el campo que efectivamente marca el cierre. */
export function calcularMetricasTareasTechLeap(tareas: TareaTechLeap[]): MetricasTareasTechLeap {
  const haceUnaSemana = new Date();
  haceUnaSemana.setDate(haceUnaSemana.getDate() - 7);

  let totalPendientes = 0;
  let totalEnProgreso = 0;
  let totalVencidas = 0;
  let totalCompletadasSemana = 0;

  tareas.forEach((tarea) => {
    if (tarea.estado === 'Pendiente') totalPendientes += 1;
    if (tarea.estado === 'En progreso') totalEnProgreso += 1;
    if (esTareaTechLeapVencida(tarea)) totalVencidas += 1;
    if (tarea.estado === 'Completada' && tarea.fechaCompletada && new Date(tarea.fechaCompletada) >= haceUnaSemana) {
      totalCompletadasSemana += 1;
    }
  });

  return { totalPendientes, totalEnProgreso, totalVencidas, totalCompletadasSemana };
}

/** Texto relativo a la fecha de vencimiento ("Vence hoy", "Vence en 3 días", "Vencida hace 2
 * días") — más útil de un vistazo que solo la fecha corta, sobre todo en el tablero donde no
 * hay espacio para mucho texto. */
export function formatVencimientoRelativo(tarea: TareaTechLeap): string {
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  const vencimiento = fechaSoloDiaALocal(tarea.fechaVencimiento);
  const diffDias = Math.round((vencimiento.getTime() - hoy.getTime()) / (1000 * 60 * 60 * 24));

  if (tarea.estado === 'Completada') return 'Completada';
  if (tarea.estado === 'Pausada') return 'Pausada';
  if (diffDias === 0) return 'Vence hoy';
  if (diffDias === 1) return 'Vence mañana';
  if (diffDias > 1) return `Vence en ${diffDias} días`;
  if (diffDias === -1) return 'Vencida hace 1 día';
  return `Vencida hace ${Math.abs(diffDias)} días`;
}

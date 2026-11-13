// Cronograma de actividades de un proyecto o convenio de Red Campus (Fase 2): cada actividad tiene responsable, fechas y estado. «Atrasada» no se
// guarda: se calcula contra la fecha de hoy. firestore.rules no puede importar este código; reglas.test.ts comprueba que la lista de estados de las
// reglas coincide con esta.
//
// PROVISIONAL, a confirmar con el área: los cuatro estados y los 7 días de aviso de una actividad próxima (el levantamiento pide «alertas de fechas
// críticas» y «riesgo de retraso en proyectos», preg. 17 y 27, sin fijar los números).

import { diasRestantes, fechaDeCalendarioValida } from './compromisos';

export const ESTADOS_ACTIVIDAD = ['Pendiente', 'En curso', 'Completada', 'Cancelada'] as const;
export type EstadoActividad = (typeof ESTADOS_ACTIVIDAD)[number];

/** Las que todavía están por hacerse: solo estas pueden estar atrasadas o próximas. */
export const ESTADOS_ABIERTOS_ACTIVIDAD: readonly EstadoActividad[] = ['Pendiente', 'En curso'];

/** PROVISIONAL: con cuántos días de anticipación se avisa de una actividad que vence. Mismo horizonte que compromisos y seguimientos. */
export const DIAS_AVISO_ACTIVIDAD = 7;

/** Las fechas de una actividad: el fin es obligatorio; el inicio es opcional y, si existe, no puede ser posterior al fin. */
export function fechasActividadValidas(inicio: string | undefined, fin: string | undefined): boolean {
  if (!fechaDeCalendarioValida(fin)) return false;
  if (inicio && !fechaDeCalendarioValida(inicio)) return false;
  return !(inicio && fin && fin < inicio);
}

type ConFechas = { estado: EstadoActividad; fechaFin: string };

const estaAbierta = (a: ConFechas) => ESTADOS_ABIERTOS_ACTIVIDAD.includes(a.estado);

/** Una actividad abierta cuya fecha de fin ya pasó. Una completada o cancelada nunca está atrasada. */
export const estaAtrasada = (a: ConFechas, hoy: string): boolean => estaAbierta(a) && diasRestantes(a.fechaFin, hoy) < 0;

/** Completada a más tardar en su fecha de fin. */
export const completadaATiempo = (a: ConFechas & { fechaCompletada?: string }): boolean =>
  a.estado === 'Completada' && !!a.fechaCompletada && a.fechaCompletada <= a.fechaFin;

export interface ResumenCronograma {
  total: number;
  completadas: number;
  /** Las que siguen abiertas (pendientes o en curso). */
  abiertas: number;
  atrasadas: number;
  /** Completadas sobre las que cuentan (sin las canceladas), de 0 a 100; null si no hay ninguna que cuente. */
  porcentaje: number | null;
}

/** Cómo va el cronograma: cuántas hay, cuántas se completaron, cuántas están atrasadas y el porcentaje completado. */
export function resumenCronograma(actividades: readonly ConFechas[], hoy: string): ResumenCronograma {
  const cuentan = actividades.filter((a) => a.estado !== 'Cancelada');
  const completadas = cuentan.filter((a) => a.estado === 'Completada').length;
  return {
    total: actividades.length,
    completadas,
    abiertas: actividades.filter(estaAbierta).length,
    atrasadas: actividades.filter((a) => estaAtrasada(a, hoy)).length,
    porcentaje: cuentan.length === 0 ? null : Math.round((completadas / cuentan.length) * 100),
  };
}

export interface AtencionActividades<T> {
  /** Abiertas cuyo fin ya pasó, las que llevan más tiempo atrasadas primero. */
  atrasadas: T[];
  /** Abiertas que terminan hoy o en los próximos `dias` días, la más cercana primero. */
  proximas: T[];
}

/** Las actividades abiertas que están atrasadas o por vencer. */
export function actividadesQueRequierenAtencion<T extends ConFechas>(actividades: readonly T[], hoy: string, dias: number = DIAS_AVISO_ACTIVIDAD): AtencionActividades<T> {
  const abiertas = actividades.filter(estaAbierta);
  const porFin = (a: T, b: T) => a.fechaFin.localeCompare(b.fechaFin);
  return {
    atrasadas: abiertas.filter((a) => estaAtrasada(a, hoy)).sort(porFin),
    proximas: abiertas.filter((a) => { const d = diasRestantes(a.fechaFin, hoy); return d >= 0 && d <= dias; }).sort(porFin),
  };
}

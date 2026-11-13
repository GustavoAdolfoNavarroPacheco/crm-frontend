// Proyectos y convenios de Red Campus (Fase 2): lo que nace de una alianza formalizada, con su vigencia, su avance y su territorio. Funciones puras
// sobre fechas de calendario (aaaa-mm-dd); «vigente», «por vencer» y «vencido» no se guardan, se calculan contra la fecha de hoy. firestore.rules no
// puede importar este código; reglas.test.ts comprueba que las listas de estados y tipos de las reglas coinciden con estas.
//
// PROVISIONAL, a confirmar con el área: los cinco estados (el levantamiento solo dice que «un proyecto puede volver a revisión», preg. 22) y los
// 30 días de aviso de un convenio por vencer (decisión 9 de la reunión: el área no fijó el número).

import { diasRestantes, fechaDeCalendarioValida } from './compromisos';

export const TIPOS_PROYECTO = ['Proyecto', 'Convenio'] as const;
export type TipoProyecto = (typeof TIPOS_PROYECTO)[number];

export const ESTADOS_PROYECTO = ['En revisión', 'En ejecución', 'Suspendido', 'Finalizado', 'Cancelado'] as const;
export type EstadoProyecto = (typeof ESTADOS_PROYECTO)[number];

/** Con qué estado puede nacer un proyecto: en revisión, o ya en ejecución si se registra uno que ya arrancó. */
export const ESTADOS_INICIALES_PROYECTO: readonly EstadoProyecto[] = ['En revisión', 'En ejecución'];

/** Estados en los que el proyecto ya terminó: no se avisa de su vigencia. */
export const ESTADOS_CERRADOS_PROYECTO: readonly EstadoProyecto[] = ['Finalizado', 'Cancelado'];

/** PROVISIONAL: con cuántos días de anticipación se avisa de una vigencia que termina (preg. 27: «convenios por vencer»). */
export const DIAS_AVISO_VIGENCIA = 30;

/** El avance técnico es un entero de 0 a 100. */
export const avanceValido = (avance: unknown): avance is number => typeof avance === 'number' && Number.isInteger(avance) && avance >= 0 && avance <= 100;

/** La vigencia es opcional, pero si trae las dos fechas el fin no puede ser anterior al inicio. Cada fecha, si existe, debe ser de calendario. */
export function vigenciaValida(inicio: string | undefined, fin: string | undefined): boolean {
  if (inicio && !fechaDeCalendarioValida(inicio)) return false;
  if (fin && !fechaDeCalendarioValida(fin)) return false;
  return !(inicio && fin && fin < inicio);
}

type ConVigencia = { estado: EstadoProyecto; vigenciaFin?: string };

export type EstadoVigencia = 'Sin vigencia' | 'Vigente' | 'Por vencer' | 'Vencida';

/** Cómo va la vigencia de un proyecto abierto. Uno finalizado o cancelado ya no está «vigente» ni «vencido»: no aplica. */
export function estadoVigencia(p: ConVigencia, hoy: string, dias: number = DIAS_AVISO_VIGENCIA): EstadoVigencia | null {
  if (ESTADOS_CERRADOS_PROYECTO.includes(p.estado)) return null;
  if (!p.vigenciaFin) return 'Sin vigencia';
  const restantes = diasRestantes(p.vigenciaFin, hoy);
  if (restantes < 0) return 'Vencida';
  return restantes <= dias ? 'Por vencer' : 'Vigente';
}

export interface AtencionVigencias<T> {
  /** Abiertos cuya vigencia ya terminó, los que llevan más tiempo vencidos primero. */
  vencidos: T[];
  /** Abiertos cuya vigencia termina hoy o en los próximos `dias` días, el más cercano primero. */
  porVencer: T[];
}

/** Los proyectos y convenios abiertos cuya vigencia terminó o está por terminar. */
export function vigenciasQueRequierenAtencion<T extends ConVigencia>(proyectos: readonly T[], hoy: string, dias: number = DIAS_AVISO_VIGENCIA): AtencionVigencias<T> {
  const porFin = (a: T, b: T) => (a.vigenciaFin ?? '').localeCompare(b.vigenciaFin ?? '');
  return {
    vencidos: proyectos.filter((p) => estadoVigencia(p, hoy, dias) === 'Vencida').sort(porFin),
    porVencer: proyectos.filter((p) => estadoVigencia(p, hoy, dias) === 'Por vencer').sort(porFin),
  };
}

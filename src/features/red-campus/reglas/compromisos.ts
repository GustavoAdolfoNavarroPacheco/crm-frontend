// Compromisos de Red Campus (Fase 2): lo que un aliado o el equipo se comprometió a hacer, con responsable y fecha límite. Funciones puras sobre
// fechas de calendario (aaaa-mm-dd): «vencido» no se guarda, se calcula contra la fecha de hoy. firestore.rules no puede importar este código;
// reglas.test.ts comprueba que las listas de estados y orígenes de las reglas coinciden con estas.

export const ESTADOS_COMPROMISO = ['Pendiente', 'Cumplido', 'Cancelado'] as const;
export type EstadoCompromiso = (typeof ESTADOS_COMPROMISO)[number];

/** De dónde nace el compromiso (el levantamiento: una reunión o un convenio). «Convenio» se enlaza con el módulo de proyectos y convenios cuando exista. */
export const ORIGENES_COMPROMISO = ['Reunión', 'Convenio', 'Otro'] as const;
export type OrigenCompromiso = (typeof ORIGENES_COMPROMISO)[number];

/**
 * PROVISIONAL: con cuántos días de anticipación se avisa de un compromiso por vencer. El área no fijó el número (decisión 9 de la reunión);
 * 7 es el mismo horizonte que ya usa el Dashboard para los seguimientos próximos.
 */
export const DIAS_AVISO_COMPROMISO = 7;

const MS_DIA = 24 * 60 * 60 * 1000;
const FORMATO_FECHA = /^\d{4}-\d{2}-\d{2}$/;

const aUTC = (fecha: string): number => {
  const [anio, mes, dia] = fecha.slice(0, 10).split('-').map(Number);
  return Date.UTC(anio, (mes || 1) - 1, dia || 1);
};

/** ¿Es una fecha de calendario aaaa-mm-dd que existe (no 2026-02-31)? */
export function fechaDeCalendarioValida(fecha: string | null | undefined): fecha is string {
  if (!fecha || !FORMATO_FECHA.test(fecha)) return false;
  const [anio, mes, dia] = fecha.split('-').map(Number);
  const f = new Date(Date.UTC(anio, mes - 1, dia));
  return f.getUTCFullYear() === anio && f.getUTCMonth() === mes - 1 && f.getUTCDate() === dia;
}

/** Días que faltan para la fecha límite (0 = vence hoy, negativo = ya venció). */
export const diasRestantes = (fechaLimite: string, hoy: string): number => Math.round((aUTC(fechaLimite) - aUTC(hoy)) / MS_DIA);

type ConEstado = { estado: EstadoCompromiso; fechaLimite: string };

/** Un compromiso pendiente cuya fecha límite ya pasó. Uno cumplido o cancelado nunca está vencido. */
export const estaVencido = (c: ConEstado, hoy: string): boolean => c.estado === 'Pendiente' && diasRestantes(c.fechaLimite, hoy) < 0;

/** Cumplido a más tardar en su fecha límite. Base del indicador «% de compromisos cumplidos a tiempo» (Fase 3). */
export const cumplidoATiempo = (c: ConEstado & { fechaCumplimiento?: string }): boolean =>
  c.estado === 'Cumplido' && !!c.fechaCumplimiento && c.fechaCumplimiento <= c.fechaLimite;

export interface AtencionCompromisos<T> {
  /** Pendientes cuya fecha ya pasó, los que llevan más tiempo vencidos primero. */
  vencidos: T[];
  /** Pendientes que vencen hoy o en los próximos `dias` días, el más cercano primero. */
  porVencer: T[];
}

/** Lo que pide atención: los compromisos vencidos y los que están por vencer. */
export function compromisosQueRequierenAtencion<T extends ConEstado>(compromisos: readonly T[], hoy: string, dias: number = DIAS_AVISO_COMPROMISO): AtencionCompromisos<T> {
  const pendientes = compromisos.filter((c) => c.estado === 'Pendiente');
  const porFecha = (a: T, b: T) => a.fechaLimite.localeCompare(b.fechaLimite);
  return {
    vencidos: pendientes.filter((c) => estaVencido(c, hoy)).sort(porFecha),
    porVencer: pendientes.filter((c) => { const d = diasRestantes(c.fechaLimite, hoy); return d >= 0 && d <= dias; }).sort(porFecha),
  };
}

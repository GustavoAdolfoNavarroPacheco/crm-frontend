// Seguimiento de aliados y oportunidades (preg. 26, 27, 40): días sin contacto, próximo seguimiento y lo que lleva tiempo sin gestión. Son
// funciones puras sobre las listas ya leídas; ni el aliado ni la oportunidad guardan «última interacción»: se calcula de las interacciones
// (así el Gestor, que no edita el aliado, puede registrar una y todo se actualiza).

import { CIERRES_INACTIVOS, DIAS_SIN_SEGUIMIENTO_RED_CAMPUS } from '../reglas/etapas';
import type { AliadoRedCampus, InteraccionRedCampus, OportunidadRedCampus } from './redCampusData';

const MS_DIA = 24 * 60 * 60 * 1000;

/** Medianoche local de una fecha aaaa-mm-dd (o de un Date). Las fechas de negocio son de calendario, no instantes. */
export function inicioDeDia(fecha: string | Date): Date {
  if (fecha instanceof Date) return new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate());
  const [anio, mes, dia] = fecha.slice(0, 10).split('-').map(Number);
  return new Date(anio, (mes || 1) - 1, dia || 1);
}

/** Días completos entre dos fechas de calendario (hoy - antes). Negativo si `antes` es futura. */
export function diasEntre(antes: string | Date, hoy: Date): number {
  return Math.round((inicioDeDia(hoy).getTime() - inicioDeDia(antes).getTime()) / MS_DIA);
}

/** Fecha (aaaa-mm-dd) de la interacción más reciente de cada aliado. */
export function ultimaInteraccionPorAliado(interacciones: readonly InteraccionRedCampus[]): Map<string, string> {
  const mapa = new Map<string, string>();
  for (const i of interacciones) {
    const actual = mapa.get(i.aliadoId);
    if (!actual || i.fecha > actual) mapa.set(i.aliadoId, i.fecha);
  }
  return mapa;
}

/** Último contacto relevante con una oportunidad: su última interacción propia o, si no tiene, la del aliado en general. */
export function ultimaDeOportunidad(op: OportunidadRedCampus, interacciones: readonly InteraccionRedCampus[]): string | undefined {
  let ultima: string | undefined;
  for (const i of interacciones) {
    if (i.aliadoId !== op.aliadoId) continue;
    if (i.oportunidadId && i.oportunidadId !== op.id) continue;
    if (!ultima || i.fecha > ultima) ultima = i.fecha;
  }
  return ultima;
}

export interface SinSeguimiento<T> {
  registro: T;
  /** Días desde el último contacto; si nunca hubo, desde que se creó el registro. */
  dias: number;
  /** false = nunca hubo una interacción. */
  hubo: boolean;
}

function creado(registro: { createdAt?: Date }, hoy: Date): Date {
  return registro.createdAt ?? hoy;
}

/** Aliados potenciales o activos sin interacción en los últimos `umbral` días, los más antiguos primero. */
export function aliadosSinSeguimiento(
  aliados: readonly AliadoRedCampus[],
  interacciones: readonly InteraccionRedCampus[],
  hoy: Date,
  umbral: number = DIAS_SIN_SEGUIMIENTO_RED_CAMPUS,
): SinSeguimiento<AliadoRedCampus>[] {
  const ultimas = ultimaInteraccionPorAliado(interacciones);
  return aliados
    .filter((a) => a.estadoGestion !== 'Inactivo')
    .map((registro) => {
      const ultima = ultimas.get(registro.id);
      return { registro, hubo: !!ultima, dias: diasEntre(ultima ?? creado(registro, hoy), hoy) };
    })
    .filter((x) => x.dias >= umbral)
    .sort((a, b) => b.dias - a.dias);
}

/** Oportunidades activas (no pausadas, rechazadas ni canceladas, ni finalizadas) sin contacto en `umbral` días, las más antiguas primero. */
export function oportunidadesSinSeguimiento(
  oportunidades: readonly OportunidadRedCampus[],
  interacciones: readonly InteraccionRedCampus[],
  hoy: Date,
  umbral: number = DIAS_SIN_SEGUIMIENTO_RED_CAMPUS,
): SinSeguimiento<OportunidadRedCampus>[] {
  return oportunidades
    .filter((o) => !CIERRES_INACTIVOS.includes(o.estadoCierre) && o.etapa !== 'Finalizado')
    .map((registro) => {
      const ultima = ultimaDeOportunidad(registro, interacciones);
      return { registro, hubo: !!ultima, dias: diasEntre(ultima ?? creado(registro, hoy), hoy) };
    })
    .filter((x) => x.dias >= umbral)
    .sort((a, b) => b.dias - a.dias);
}

export interface SeguimientoProgramado {
  aliadoId: string;
  /** aaaa-mm-dd */
  fecha: string;
  /** Días que faltan (negativo = vencido). */
  dias: number;
  interaccion: InteraccionRedCampus;
}

/**
 * Próximo seguimiento de cada aliado: el que dejó marcado su interacción más reciente. Si se hizo un contacto posterior sin fecha
 * siguiente, el seguimiento anterior ya se cumplió y no aparece (no se arrastran fechas viejas).
 */
export function seguimientosProgramados(interacciones: readonly InteraccionRedCampus[], hoy: Date): SeguimientoProgramado[] {
  const ultimaPorAliado = new Map<string, InteraccionRedCampus>();
  for (const i of interacciones) {
    const actual = ultimaPorAliado.get(i.aliadoId);
    if (!actual || i.fecha > actual.fecha || (i.fecha === actual.fecha && (i.createdAt?.getTime() ?? 0) > (actual.createdAt?.getTime() ?? 0))) {
      ultimaPorAliado.set(i.aliadoId, i);
    }
  }
  return [...ultimaPorAliado.values()]
    .filter((i) => !!i.proximaInteraccion)
    .map((i) => ({ aliadoId: i.aliadoId, fecha: i.proximaInteraccion as string, dias: diasEntre(hoy, inicioDeDia(i.proximaInteraccion as string)), interaccion: i }))
    .sort((a, b) => a.fecha.localeCompare(b.fecha));
}

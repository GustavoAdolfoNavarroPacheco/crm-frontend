// Metas mensuales de FullService (facturación y recaudo) frente a lo real de cada mes. Sin
// Firestore, para poder probarlo aislado. La meta de un mes es la primera que coincide con
// mes/año/tipo — mismo criterio que el Dashboard de FullService (resumirMesFullService).
import type { Factura, Meta, Recaudo } from '@/types';

export type TipoMeta = Meta['tipo'];

export const TIPOS_META: { tipo: TipoMeta; etiqueta: string; real: string }[] = [
  { tipo: 'facturacion', etiqueta: 'Facturación', real: 'Facturado' },
  { tipo: 'recaudo', etiqueta: 'Recaudo', real: 'Recaudado' },
];

export const NOMBRES_MES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];

export interface CeldaMeta {
  /** Meta guardada (id + valor), o null si el mes no tiene meta de este tipo. */
  meta: { id: string; valor: number } | null;
  real: number;
  /** Avance real/meta en %, o null sin meta. */
  avance: number | null;
}

export interface FilaMetaMes {
  mes: number;
  celdas: Record<TipoMeta, CeldaMeta>;
}

export interface TotalMetaAnio {
  meta: number;
  real: number;
  /** Avance del año solo sobre los meses que tienen meta, para no inflarlo con meses sin meta. */
  realConMeta: number;
  mesesConMeta: number;
}

function comoFecha(valor: Date | string | undefined): Date | null {
  if (!valor) return null;
  const fecha = valor instanceof Date ? valor : new Date(valor);
  return Number.isNaN(fecha.getTime()) ? null : fecha;
}

function sumarPorMes<T>(registros: T[], anio: number, fechaDe: (r: T) => Date | string | undefined, valorDe: (r: T) => number): number[] {
  const meses = Array<number>(12).fill(0);
  registros.forEach((r) => {
    const f = comoFecha(fechaDe(r));
    if (f && f.getFullYear() === anio) meses[f.getMonth()] += valorDe(r) || 0;
  });
  return meses;
}

export function resumirMetasAnio(datos: { metas: Meta[]; facturas: Factura[]; recaudos: Recaudo[]; anio: number }): FilaMetaMes[] {
  const { anio } = datos;
  const reales: Record<TipoMeta, number[]> = {
    facturacion: sumarPorMes(datos.facturas, anio, (f) => f.fecha, (f) => f.valorTotal),
    recaudo: sumarPorMes(datos.recaudos, anio, (r) => r.fecha, (r) => r.valor),
  };
  return NOMBRES_MES.map((_, mes) => {
    const celda = (tipo: TipoMeta): CeldaMeta => {
      const m = datos.metas.find((x) => x.tipo === tipo && Number(x.mes) === mes && Number(x.anio) === anio);
      const real = reales[tipo][mes];
      return {
        meta: m ? { id: m.id, valor: m.valor } : null,
        real,
        avance: m && m.valor > 0 ? Math.round((real / m.valor) * 100) : null,
      };
    };
    return { mes, celdas: { facturacion: celda('facturacion'), recaudo: celda('recaudo') } };
  });
}

export function totalAnio(filas: FilaMetaMes[], tipo: TipoMeta): TotalMetaAnio {
  return filas.reduce<TotalMetaAnio>(
    (t, f) => {
      const c = f.celdas[tipo];
      return {
        meta: t.meta + (c.meta?.valor ?? 0),
        real: t.real + c.real,
        realConMeta: t.realConMeta + (c.meta ? c.real : 0),
        mesesConMeta: t.mesesConMeta + (c.meta ? 1 : 0),
      };
    },
    { meta: 0, real: 0, realConMeta: 0, mesesConMeta: 0 },
  );
}

/** Años que se pueden navegar: desde el primer año con metas (o el anterior al actual) hasta el
 * siguiente al actual. */
export function aniosDisponibles(metas: Meta[], anioActual: number): number[] {
  const conMetas = metas.map((m) => Number(m.anio)).filter((a) => Number.isFinite(a) && a > 2000);
  const desde = Math.min(anioActual - 1, ...conMetas);
  const hasta = Math.max(anioActual + 1, ...conMetas);
  return Array.from({ length: hasta - desde + 1 }, (_, i) => desde + i);
}

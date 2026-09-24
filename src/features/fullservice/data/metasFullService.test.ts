import { describe, expect, it } from 'vitest';
import type { Factura, Meta, Recaudo } from '@/types';
import { aniosDisponibles, resumirMetasAnio, totalAnio } from './metasFullServiceData';

const meta = (id: string, mes: number, anio: number, tipo: Meta['tipo'], valor: number) =>
  ({ id, mes: String(mes), anio: String(anio), tipo, valor, createdAt: new Date(2026, 0, 1) }) as Meta;
const factura = (fecha: Date, valorTotal: number) => ({ id: String(Math.random()), fecha, valorTotal }) as Factura;
const recaudo = (fecha: Date, valor: number) => ({ id: String(Math.random()), fecha, valor }) as Recaudo;

describe('resumirMetasAnio', () => {
  const filas = resumirMetasAnio({
    anio: 2026,
    metas: [
      meta('m1', 8, 2026, 'facturacion', 10_000_000),
      meta('m-dup', 8, 2026, 'facturacion', 99), // duplicada: gana la primera
      meta('m2', 8, 2025, 'facturacion', 5), // otro año
      meta('m3', 0, 2026, 'recaudo', 4_000_000),
    ],
    facturas: [factura(new Date(2026, 8, 3), 6_000_000), factura(new Date(2026, 8, 20), 1_500_000), factura(new Date(2025, 8, 3), 777)],
    recaudos: [recaudo(new Date(2026, 0, 15), 5_000_000)],
  });

  it('da 12 meses con la meta y lo real de cada tipo', () => {
    expect(filas).toHaveLength(12);
    expect(filas[8].celdas.facturacion).toEqual({ meta: { id: 'm1', valor: 10_000_000 }, real: 7_500_000, avance: 75 });
    expect(filas[0].celdas.recaudo).toEqual({ meta: { id: 'm3', valor: 4_000_000 }, real: 5_000_000, avance: 125 });
    expect(filas[3].celdas.facturacion).toEqual({ meta: null, real: 0, avance: null });
  });

  it('totaliza el año y el avance solo sobre meses con meta', () => {
    expect(totalAnio(filas, 'facturacion')).toEqual({ meta: 10_000_000, real: 7_500_000, realConMeta: 7_500_000, mesesConMeta: 1 });
  });
});

describe('aniosDisponibles', () => {
  it('cubre del año anterior al siguiente y se extiende a los años con metas', () => {
    expect(aniosDisponibles([], 2026)).toEqual([2025, 2026, 2027]);
    expect(aniosDisponibles([meta('a', 0, 2023, 'recaudo', 1)], 2026)).toEqual([2023, 2024, 2025, 2026, 2027]);
  });
});

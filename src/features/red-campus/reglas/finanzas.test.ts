import { describe, expect, it } from 'vitest';
import {
  ESTADOS_VALIDACION, faltantePorFinanciar, MONTO_MAXIMO, montoDeMovimientoValido, montoValido, resumenFinanciero, TIPOS_MOVIMIENTO, totalAportes,
  type MovimientoMonto,
} from './finanzas';

describe('montos', () => {
  it('un monto es un entero de 0 a 10 billones; un movimiento debe ser mayor que 0', () => {
    for (const bueno of [0, 1, 2_500_000, MONTO_MAXIMO]) expect(montoValido(bueno), String(bueno)).toBe(true);
    for (const malo of [-1, 1.5, MONTO_MAXIMO + 1, NaN, Infinity, '100', null, undefined]) expect(montoValido(malo), String(malo)).toBe(false);
    expect(montoDeMovimientoValido(0)).toBe(false);
    expect(montoDeMovimientoValido(1)).toBe(true);
    expect(montoDeMovimientoValido(-5)).toBe(false);
  });

  it('los estados de validación y los tipos de movimiento son los pactados', () => {
    expect(ESTADOS_VALIDACION).toEqual(['En elaboración', 'Validado']);
    expect(TIPOS_MOVIMIENTO).toEqual(['Aporte recibido', 'Inversión', 'Desembolso']);
  });
});

describe('aportes y faltante', () => {
  const presupuesto = { presupuestoTotal: 100_000_000, aporteCampuslands: 40_000_000, aporteAliado: 30_000_000, aporteTerceros: 10_000_000 };

  it('suma los aportes y dice cuánto falta por financiar', () => {
    expect(totalAportes(presupuesto)).toBe(80_000_000);
    expect(faltantePorFinanciar(presupuesto)).toBe(20_000_000);
  });

  it('el faltante es negativo si los aportes superan el presupuesto, y cero si cuadran', () => {
    expect(faltantePorFinanciar({ ...presupuesto, aporteTerceros: 40_000_000 })).toBe(-10_000_000);
    expect(faltantePorFinanciar({ ...presupuesto, aporteTerceros: 30_000_000 })).toBe(0);
  });
});

describe('resumen financiero', () => {
  const mov = (tipo: MovimientoMonto['tipo'], monto: number): MovimientoMonto => ({ tipo, monto });

  it('separa lo recibido de lo ejecutado (inversiones y desembolsos) y calcula el saldo y el porcentaje', () => {
    const r = resumenFinanciero(100_000_000, [mov('Aporte recibido', 60_000_000), mov('Inversión', 10_000_000), mov('Desembolso', 15_000_000), mov('Desembolso', 5_000_000)]);
    expect(r).toEqual({ recibido: 60_000_000, ejecutado: 30_000_000, saldo: 70_000_000, porcentajeEjecutado: 30, sobreejecutado: false });
  });

  it('un aporte recibido no cuenta como gasto', () => {
    expect(resumenFinanciero(100, [mov('Aporte recibido', 100)])).toMatchObject({ ejecutado: 0, saldo: 100, porcentajeEjecutado: 0 });
  });

  it('si se ejecuta más de lo presupuestado, el saldo es negativo y se marca la sobreejecución', () => {
    expect(resumenFinanciero(100, [mov('Desembolso', 130)])).toEqual({ recibido: 0, ejecutado: 130, saldo: -30, porcentajeEjecutado: 130, sobreejecutado: true });
  });

  it('con presupuesto 0 no hay porcentaje; sin movimientos todo es cero', () => {
    expect(resumenFinanciero(0, [mov('Desembolso', 10)]).porcentajeEjecutado).toBeNull();
    expect(resumenFinanciero(100, [])).toEqual({ recibido: 0, ejecutado: 0, saldo: 100, porcentajeEjecutado: 0, sobreejecutado: false });
  });

  it('el porcentaje se redondea', () => {
    expect(resumenFinanciero(3, [mov('Desembolso', 1)]).porcentajeEjecutado).toBe(33);
    expect(resumenFinanciero(3, [mov('Desembolso', 2)]).porcentajeEjecutado).toBe(67);
  });
});

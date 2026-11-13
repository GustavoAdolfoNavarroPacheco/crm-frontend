import { describe, expect, it } from 'vitest';
import {
  compromisosQueRequierenAtencion, cumplidoATiempo, diasRestantes, DIAS_AVISO_COMPROMISO, estaVencido, fechaDeCalendarioValida,
  type EstadoCompromiso,
} from './compromisos';

const c = (fechaLimite: string, estado: EstadoCompromiso = 'Pendiente', extra: { fechaCumplimiento?: string } = {}) => ({ fechaLimite, estado, ...extra });

describe('fechas de compromisos', () => {
  it('reconoce fechas de calendario que existen', () => {
    expect(fechaDeCalendarioValida('2026-11-10')).toBe(true);
    expect(fechaDeCalendarioValida('2028-02-29')).toBe(true);
    for (const mala of ['2026-02-30', '2027-02-29', '2026-13-01', '2026-1-1', '10/11/2026', '', undefined, null]) expect(fechaDeCalendarioValida(mala), String(mala)).toBe(false);
  });

  it('cuenta los días que faltan, también al cruzar meses, años y el cambio de hora', () => {
    expect(diasRestantes('2026-11-10', '2026-11-10')).toBe(0);
    expect(diasRestantes('2026-11-17', '2026-11-10')).toBe(7);
    expect(diasRestantes('2026-11-09', '2026-11-10')).toBe(-1);
    expect(diasRestantes('2027-01-02', '2026-12-30')).toBe(3);
    expect(diasRestantes('2028-03-01', '2028-02-28')).toBe(2);
  });
});

describe('vencido y cumplido a tiempo', () => {
  it('solo un compromiso pendiente cuya fecha ya pasó está vencido; el que vence hoy no', () => {
    expect(estaVencido(c('2026-11-09'), '2026-11-10')).toBe(true);
    expect(estaVencido(c('2026-11-10'), '2026-11-10')).toBe(false);
    expect(estaVencido(c('2026-11-09', 'Cumplido'), '2026-11-10')).toBe(false);
    expect(estaVencido(c('2026-11-09', 'Cancelado'), '2026-11-10')).toBe(false);
  });

  it('cumplido a tiempo: se cumplió a más tardar en la fecha límite', () => {
    expect(cumplidoATiempo(c('2026-11-10', 'Cumplido', { fechaCumplimiento: '2026-11-10' }))).toBe(true);
    expect(cumplidoATiempo(c('2026-11-10', 'Cumplido', { fechaCumplimiento: '2026-11-08' }))).toBe(true);
    expect(cumplidoATiempo(c('2026-11-10', 'Cumplido', { fechaCumplimiento: '2026-11-11' }))).toBe(false);
    expect(cumplidoATiempo(c('2026-11-10', 'Cumplido'))).toBe(false);
    expect(cumplidoATiempo(c('2026-11-10', 'Pendiente', { fechaCumplimiento: '2026-11-08' }))).toBe(false);
  });
});

describe('lo que requiere atención', () => {
  const hoy = '2026-11-10';
  const lista = [
    c('2026-11-01'), c('2026-11-09'), c('2026-11-10'), c('2026-11-17'), c('2026-11-18'),
    c('2026-11-02', 'Cumplido'), c('2026-11-03', 'Cancelado'), c('2026-11-12', 'Cumplido'),
  ];

  it('separa vencidos (los más viejos primero) de por vencer (el más cercano primero) y deja fuera lo cumplido y lo cancelado', () => {
    const { vencidos, porVencer } = compromisosQueRequierenAtencion(lista, hoy);
    expect(vencidos.map((x) => x.fechaLimite)).toEqual(['2026-11-01', '2026-11-09']);
    expect(porVencer.map((x) => x.fechaLimite)).toEqual(['2026-11-10', '2026-11-17']);
  });

  it('el horizonte de aviso es de 7 días por defecto y se puede cambiar', () => {
    expect(DIAS_AVISO_COMPROMISO).toBe(7);
    expect(compromisosQueRequierenAtencion(lista, hoy, 8).porVencer.map((x) => x.fechaLimite)).toEqual(['2026-11-10', '2026-11-17', '2026-11-18']);
    expect(compromisosQueRequierenAtencion(lista, hoy, 0).porVencer.map((x) => x.fechaLimite)).toEqual(['2026-11-10']);
  });

  it('sin compromisos no hay nada que atender', () => {
    expect(compromisosQueRequierenAtencion([], hoy)).toEqual({ vencidos: [], porVencer: [] });
  });
});

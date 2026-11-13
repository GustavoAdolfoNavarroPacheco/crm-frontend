import { describe, expect, it } from 'vitest';
import {
  actividadesQueRequierenAtencion, completadaATiempo, DIAS_AVISO_ACTIVIDAD, ESTADOS_ABIERTOS_ACTIVIDAD, ESTADOS_ACTIVIDAD, estaAtrasada, fechasActividadValidas,
  resumenCronograma, type EstadoActividad,
} from './actividades';

const a = (fechaFin: string, estado: EstadoActividad = 'Pendiente', extra: { fechaCompletada?: string } = {}) => ({ fechaFin, estado, ...extra });
const hoy = '2026-11-10';

describe('estados y fechas', () => {
  it('hay cuatro estados y solo pendiente y en curso están abiertos', () => {
    expect(ESTADOS_ACTIVIDAD).toEqual(['Pendiente', 'En curso', 'Completada', 'Cancelada']);
    expect(ESTADOS_ABIERTOS_ACTIVIDAD).toEqual(['Pendiente', 'En curso']);
  });

  it('el fin es obligatorio; el inicio es opcional y no puede ser posterior al fin', () => {
    expect(fechasActividadValidas(undefined, '2026-12-01')).toBe(true);
    expect(fechasActividadValidas('2026-11-01', '2026-12-01')).toBe(true);
    expect(fechasActividadValidas('2026-12-01', '2026-12-01')).toBe(true);
    expect(fechasActividadValidas('2026-12-02', '2026-12-01')).toBe(false);
    expect(fechasActividadValidas('2026-11-01', undefined)).toBe(false);
    expect(fechasActividadValidas(undefined, '2026-02-30')).toBe(false);
    expect(fechasActividadValidas('mañana', '2026-12-01')).toBe(false);
  });
});

describe('atrasada y completada a tiempo', () => {
  it('solo una actividad abierta cuyo fin ya pasó está atrasada; la que termina hoy no', () => {
    expect(estaAtrasada(a('2026-11-09'), hoy)).toBe(true);
    expect(estaAtrasada(a('2026-11-09', 'En curso'), hoy)).toBe(true);
    expect(estaAtrasada(a('2026-11-10'), hoy)).toBe(false);
    expect(estaAtrasada(a('2026-11-09', 'Completada'), hoy)).toBe(false);
    expect(estaAtrasada(a('2026-11-09', 'Cancelada'), hoy)).toBe(false);
  });

  it('completada a tiempo: se completó a más tardar en su fecha de fin', () => {
    expect(completadaATiempo(a('2026-11-10', 'Completada', { fechaCompletada: '2026-11-10' }))).toBe(true);
    expect(completadaATiempo(a('2026-11-10', 'Completada', { fechaCompletada: '2026-11-11' }))).toBe(false);
    expect(completadaATiempo(a('2026-11-10', 'Completada'))).toBe(false);
    expect(completadaATiempo(a('2026-11-10', 'En curso', { fechaCompletada: '2026-11-01' }))).toBe(false);
  });
});

describe('resumen del cronograma', () => {
  it('cuenta total, completadas, abiertas y atrasadas, y el porcentaje sin contar las canceladas', () => {
    const lista = [a('2026-10-01', 'Completada'), a('2026-11-05'), a('2026-11-20', 'En curso'), a('2026-10-10', 'Cancelada'), a('2026-12-01', 'Completada')];
    expect(resumenCronograma(lista, hoy)).toEqual({ total: 5, completadas: 2, abiertas: 2, atrasadas: 1, porcentaje: 50 });
  });

  it('sin actividades, o con solo canceladas, no hay porcentaje', () => {
    expect(resumenCronograma([], hoy)).toEqual({ total: 0, completadas: 0, abiertas: 0, atrasadas: 0, porcentaje: null });
    expect(resumenCronograma([a('2026-10-10', 'Cancelada')], hoy).porcentaje).toBeNull();
  });

  it('el porcentaje se redondea', () => {
    expect(resumenCronograma([a('2026-12-01', 'Completada'), a('2026-12-01'), a('2026-12-01')], hoy).porcentaje).toBe(33);
    expect(resumenCronograma([a('2026-12-01', 'Completada'), a('2026-12-01', 'Completada'), a('2026-12-01')], hoy).porcentaje).toBe(67);
  });
});

describe('lo que requiere atención', () => {
  const lista = [a('2026-11-01'), a('2026-11-09', 'En curso'), a('2026-11-10'), a('2026-11-17'), a('2026-11-18'), a('2026-11-02', 'Completada'), a('2026-11-03', 'Cancelada')];

  it('separa atrasadas (las más viejas primero) de próximas (la más cercana primero) y deja fuera lo completado y lo cancelado', () => {
    const { atrasadas, proximas } = actividadesQueRequierenAtencion(lista, hoy);
    expect(atrasadas.map((x) => x.fechaFin)).toEqual(['2026-11-01', '2026-11-09']);
    expect(proximas.map((x) => x.fechaFin)).toEqual(['2026-11-10', '2026-11-17']);
  });

  it('el horizonte de aviso es de 7 días por defecto y se puede cambiar', () => {
    expect(DIAS_AVISO_ACTIVIDAD).toBe(7);
    expect(actividadesQueRequierenAtencion(lista, hoy, 8).proximas.map((x) => x.fechaFin)).toEqual(['2026-11-10', '2026-11-17', '2026-11-18']);
  });

  it('sin actividades no hay nada que atender', () => {
    expect(actividadesQueRequierenAtencion([], hoy)).toEqual({ atrasadas: [], proximas: [] });
  });
});

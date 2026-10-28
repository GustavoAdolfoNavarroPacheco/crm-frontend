import { describe, expect, it } from 'vitest';
import {
  PARAMETROS_COTIZACION_POR_DEFECTO as DEFECTO,
  combinarParametrosCotizacion,
  diferenciasParametrosCotizacion,
  valorHoraRol,
  type ParametrosCotizacion,
} from './parametrosCotizacionData';

/** El cálculo original de FaseCotizacion.tsx (antes de mover los parámetros), copiado como referencia; desde el 2026-10-28 con el AIU de la hoja de cálculo. */
function valorHoraOriginal(basico: number, bono: number, otros: number) {
  const CARGA_LABORAL = 1.405;
  const HORAS_MENSUALES = 156.36923076923077;
  const COSTOS_FIJOS = 520000;
  const SALARIO_MINIMO = 1750905;
  const AUXILIO_TRANSPORTE = 249095;
  const AIU = 0.1;
  const valorAuxilio = basico <= SALARIO_MINIMO * 2 ? AUXILIO_TRANSPORTE : 0;
  return ((basico * CARGA_LABORAL + bono + otros + COSTOS_FIJOS + valorAuxilio) / HORAS_MENSUALES) * (1 + AIU);
}

describe('valorHoraRol', () => {
  it('con los parámetros por defecto da exactamente el mismo valor que el cálculo original, para cada perfil', () => {
    for (const rol of DEFECTO.roles) {
      expect(valorHoraRol(rol.id, DEFECTO)).toBe(valorHoraOriginal(rol.basico, rol.bono, rol.otros));
    }
  });

  it('un perfil que no existe vale 0', () => {
    expect(valorHoraRol('XX', DEFECTO)).toBe(0);
  });

  it('el auxilio de transporte solo se suma a quien gana hasta 2 salarios mínimos (límite incluido)', () => {
    const p: ParametrosCotizacion = {
      ...DEFECTO,
      roles: [
        { id: 'A', label: 'A', fullLabel: 'A', basico: DEFECTO.salarioMinimo * 2, bono: 0, otros: 0 },
        { id: 'B', label: 'B', fullLabel: 'B', basico: DEFECTO.salarioMinimo * 2 + 1, bono: 0, otros: 0 },
      ],
    };
    const conAiu = 1 + DEFECTO.aiu;
    const sinAuxilio = (basico: number) => ((basico * DEFECTO.cargaLaboral + DEFECTO.costosFijos) / DEFECTO.horasMensuales) * conAiu;
    expect(valorHoraRol('A', p)).toBeCloseTo(sinAuxilio(DEFECTO.salarioMinimo * 2) + (DEFECTO.auxilioTransporte / DEFECTO.horasMensuales) * conAiu, 6);
    expect(valorHoraRol('B', p)).toBeCloseTo(sinAuxilio(DEFECTO.salarioMinimo * 2 + 1), 6);
  });

  it('el AIU sube el valor hora en ese porcentaje, y con AIU 0 no suma nada', () => {
    const base = valorHoraRol('BS', { ...DEFECTO, aiu: 0 });
    expect(valorHoraRol('BS', { ...DEFECTO, aiu: 0.1 })).toBeCloseTo(base * 1.1, 6);
    expect(valorHoraRol('BS', { ...DEFECTO, aiu: 0.25 })).toBeCloseTo(base * 1.25, 6);
  });

  it('refleja un cambio de parámetros (p. ej. nuevo salario mínimo o nueva carga laboral)', () => {
    const antes = valorHoraRol('BS', DEFECTO);
    const despues = valorHoraRol('BS', { ...DEFECTO, cargaLaboral: 1.5 });
    expect(despues).toBeGreaterThan(antes);
    expect(despues - antes).toBeCloseTo(((4320000 * 0.095) / DEFECTO.horasMensuales) * (1 + DEFECTO.aiu), 6);
  });
});

describe('combinarParametrosCotizacion', () => {
  it('sin nada guardado (o con datos que no son un objeto) devuelve el respaldo', () => {
    expect(combinarParametrosCotizacion(null)).toBe(DEFECTO);
    expect(combinarParametrosCotizacion(undefined)).toBe(DEFECTO);
    expect(combinarParametrosCotizacion('texto')).toBe(DEFECTO);
  });

  it('respeta lo guardado y completa con el respaldo lo que falte', () => {
    const r = combinarParametrosCotizacion({ salarioMinimo: 2000000, roles: [{ id: 'DB', basico: 7000000 }] });
    expect(r.salarioMinimo).toBe(2000000);
    expect(r.auxilioTransporte).toBe(DEFECTO.auxilioTransporte);
    expect(r.roles.find((x) => x.id === 'DB')).toMatchObject({ basico: 7000000, bono: 1080000, otros: 0 });
    expect(r.roles.find((x) => x.id === 'UX')).toEqual(DEFECTO.roles.find((x) => x.id === 'UX'));
  });

  it('descarta valores inválidos (NaN, negativos, texto, cero donde no se puede) y usa el respaldo', () => {
    const r = combinarParametrosCotizacion({ cargaLaboral: 0, horasMensuales: -5, jornada: 'ocho', costosFijos: NaN, salarioMinimo: Infinity, auxilioTransporte: -1, roles: [{ id: 'BS', basico: 'x', bono: -3 }] });
    expect(r).toEqual(DEFECTO);
  });

  it('permite cero en los costos que pueden valer cero, pero no en los divisores', () => {
    const r = combinarParametrosCotizacion({ costosFijos: 0, auxilioTransporte: 0, horasMensuales: 0 });
    expect(r.costosFijos).toBe(0);
    expect(r.auxilioTransporte).toBe(0);
    expect(r.horasMensuales).toBe(DEFECTO.horasMensuales);
  });

  it('el AIU: lo guardado se respeta (incluido 0); si el documento es anterior al AIU o es inválido, vale el 10 % de la hoja', () => {
    expect(combinarParametrosCotizacion({ aiu: 0.15 }).aiu).toBe(0.15);
    expect(combinarParametrosCotizacion({ aiu: 0 }).aiu).toBe(0);
    expect(combinarParametrosCotizacion({ salarioMinimo: 2000000 }).aiu).toBe(0.1);
    expect(combinarParametrosCotizacion({ aiu: -0.2 }).aiu).toBe(0.1);
    expect(combinarParametrosCotizacion({ aiu: 'diez' }).aiu).toBe(0.1);
  });

  it('los perfiles son siempre los del respaldo (mismos ids y orden): ignora perfiles desconocidos', () => {
    const r = combinarParametrosCotizacion({ roles: [{ id: 'NUEVO', basico: 1, bono: 1, otros: 1 }, { id: 'IA', basico: 5000000 }] });
    expect(r.roles.map((x) => x.id)).toEqual(DEFECTO.roles.map((x) => x.id));
    expect(r.roles.find((x) => x.id === 'IA')?.basico).toBe(5000000);
  });
});

describe('parámetros por proyecto', () => {
  const porDefecto: ParametrosCotizacion = { ...DEFECTO, aiu: 0.4, salarioMinimo: 2000000 };

  it('combinar usa como base los valores por defecto vigentes, no los del código', () => {
    expect(combinarParametrosCotizacion(null, porDefecto)).toBe(porDefecto);
    const r = combinarParametrosCotizacion({ aiu: 0.1 }, porDefecto);
    expect(r.aiu).toBe(0.1);
    expect(r.salarioMinimo).toBe(2000000);
    expect(r.roles).toEqual(porDefecto.roles);
  });

  it('un valor null (vuelto al por defecto) sigue a la base', () => {
    expect(combinarParametrosCotizacion({ aiu: null, cargaLaboral: null }, porDefecto)).toEqual(porDefecto);
  });

  it('sin cambios no hay nada que guardar (null): el proyecto usa los valores por defecto', () => {
    expect(diferenciasParametrosCotizacion(porDefecto, porDefecto)).toBeNull();
    expect(diferenciasParametrosCotizacion(porDefecto, { ...porDefecto, roles: porDefecto.roles.map((r) => ({ ...r })) })).toBeNull();
  });

  it('guarda solo lo que cambia: escalares distintos y, de los perfiles, solo los montos distintos', () => {
    const editados: ParametrosCotizacion = {
      ...porDefecto,
      aiu: 0.15,
      roles: porDefecto.roles.map((r) => (r.id === 'BS' ? { ...r, basico: 5000000 } : r)),
    };
    const d = diferenciasParametrosCotizacion(porDefecto, editados);
    expect(d).toMatchObject({ aiu: 0.15, cargaLaboral: null, salarioMinimo: null, roles: [{ id: 'BS', basico: 5000000 }] });
    expect(d?.roles).toHaveLength(1);
    expect(d?.roles?.[0]).not.toHaveProperty('bono');
  });

  it('ida y vuelta: diferencias + combinar reconstruye exactamente los parámetros editados', () => {
    const editados: ParametrosCotizacion = { ...porDefecto, aiu: 0.15, jornada: 7, roles: porDefecto.roles.map((r) => (r.id === 'QA' ? { ...r, otros: 99000, bono: 1 } : r)) };
    expect(combinarParametrosCotizacion(diferenciasParametrosCotizacion(porDefecto, editados), porDefecto)).toEqual(editados);
  });

  it('si luego cambian los valores por defecto, el proyecto conserva solo lo propio y sigue al resto', () => {
    const propios = diferenciasParametrosCotizacion(porDefecto, { ...porDefecto, aiu: 0.15 });
    const nuevosPorDefecto = { ...porDefecto, salarioMinimo: 2100000, aiu: 0.5 };
    const r = combinarParametrosCotizacion(propios, nuevosPorDefecto);
    expect(r.aiu).toBe(0.15);
    expect(r.salarioMinimo).toBe(2100000);
  });
});

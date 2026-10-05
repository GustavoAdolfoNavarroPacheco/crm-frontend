import { describe, expect, it } from 'vitest';
import {
  PARAMETROS_COTIZACION_POR_DEFECTO as DEFECTO,
  combinarParametrosCotizacion,
  valorHoraRol,
  type ParametrosCotizacion,
} from './parametrosCotizacionData';

/** El cálculo original de FaseCotizacion.tsx (antes de mover los parámetros), copiado literal como referencia. */
function valorHoraOriginal(basico: number, bono: number, otros: number) {
  const CARGA_LABORAL = 1.405;
  const HORAS_MENSUALES = 156.36923076923077;
  const COSTOS_FIJOS = 520000;
  const SALARIO_MINIMO = 1750905;
  const AUXILIO_TRANSPORTE = 249095;
  const valorAuxilio = basico <= SALARIO_MINIMO * 2 ? AUXILIO_TRANSPORTE : 0;
  return (basico * CARGA_LABORAL + bono + otros + COSTOS_FIJOS + valorAuxilio) / HORAS_MENSUALES;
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
    const sinAuxilio = (basico: number) => (basico * DEFECTO.cargaLaboral + DEFECTO.costosFijos) / DEFECTO.horasMensuales;
    expect(valorHoraRol('A', p)).toBeCloseTo(sinAuxilio(DEFECTO.salarioMinimo * 2) + DEFECTO.auxilioTransporte / DEFECTO.horasMensuales, 6);
    expect(valorHoraRol('B', p)).toBeCloseTo(sinAuxilio(DEFECTO.salarioMinimo * 2 + 1), 6);
  });

  it('refleja un cambio de parámetros (p. ej. nuevo salario mínimo o nueva carga laboral)', () => {
    const antes = valorHoraRol('BS', DEFECTO);
    const despues = valorHoraRol('BS', { ...DEFECTO, cargaLaboral: 1.5 });
    expect(despues).toBeGreaterThan(antes);
    expect(despues - antes).toBeCloseTo((4320000 * 0.095) / DEFECTO.horasMensuales, 6);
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

  it('los perfiles son siempre los del respaldo (mismos ids y orden): ignora perfiles desconocidos', () => {
    const r = combinarParametrosCotizacion({ roles: [{ id: 'NUEVO', basico: 1, bono: 1, otros: 1 }, { id: 'IA', basico: 5000000 }] });
    expect(r.roles.map((x) => x.id)).toEqual(DEFECTO.roles.map((x) => x.id));
    expect(r.roles.find((x) => x.id === 'IA')?.basico).toBe(5000000);
  });
});

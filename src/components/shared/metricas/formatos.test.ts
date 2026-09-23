import { describe, expect, it } from 'vitest';
import { dentroDeRango, describirRango, pct, plural, rangoAnterior, variacion } from './formatos';

describe('rangoAnterior', () => {
  it('devuelve la ventana inmediatamente anterior de la misma duración', () => {
    expect(rangoAnterior({ desde: '2026-06-01', hasta: '2026-06-30' })).toEqual({ desde: '2026-05-02', hasta: '2026-05-31' });
  });

  it('cruza de año correctamente', () => {
    expect(rangoAnterior({ desde: '2026-01-01', hasta: '2026-01-07' })).toEqual({ desde: '2025-12-25', hasta: '2025-12-31' });
  });

  it('no existe con un rango abierto', () => {
    expect(rangoAnterior({ desde: '2026-01-01', hasta: '' })).toBeNull();
    expect(rangoAnterior({ desde: '', hasta: '' })).toBeNull();
  });
});

describe('dentroDeRango', () => {
  const junio = { desde: '2026-06-01', hasta: '2026-06-30' };

  it('incluye el día final completo (hora local)', () => {
    expect(dentroDeRango(new Date(2026, 5, 30, 23, 30), junio)).toBe(true);
    expect(dentroDeRango(new Date(2026, 6, 1, 0, 0), junio)).toBe(false);
  });

  it('sin rango acepta todo, incluso fechas vacías', () => {
    expect(dentroDeRango(undefined, { desde: '', hasta: '' })).toBe(true);
  });

  it('con rango descarta fechas vacías o inválidas', () => {
    expect(dentroDeRango(undefined, junio)).toBe(false);
    expect(dentroDeRango('no-es-fecha', junio)).toBe(false);
  });
});

describe('variacion', () => {
  it('calcula el cambio porcentual', () => {
    expect(variacion(15, 10)).toBe(50);
    expect(variacion(5, 10)).toBe(-50);
  });

  it('sin base (anterior 0) no inventa un porcentaje', () => {
    expect(variacion(8, 0)).toBeNull();
    expect(variacion(0, 0)).toBe(0);
  });
});

describe('utilidades de texto', () => {
  it('pct es seguro con total 0', () => {
    expect(pct(3, 0)).toBe(0);
    expect(pct(1, 4)).toBe(25);
  });

  it('plural concuerda con la cantidad', () => {
    expect(plural(1, 'ganada')).toBe('1 ganada');
    expect(plural(2, 'ciudad', 'ciudades')).toBe('2 ciudades');
  });

  it('describe el período', () => {
    expect(describirRango({ desde: '', hasta: '' })).toBe('Todo el período');
  });
});

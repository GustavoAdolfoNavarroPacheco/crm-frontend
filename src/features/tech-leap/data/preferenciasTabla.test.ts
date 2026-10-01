import { describe, expect, it } from 'vitest';
import { alternarColumnaOculta, leerPreferenciasTabla, sonPreferenciasPorDefecto } from './preferenciasTabla';

describe('leerPreferenciasTabla', () => {
  it('sin nada guardado usa los valores por defecto', () => {
    expect(leerPreferenciasTabla(null, ['duracion'])).toEqual({ densidad: 'comoda', ocultas: ['duracion'] });
  });
  it('lee lo guardado', () => {
    expect(leerPreferenciasTabla('{"densidad":"compacta","ocultas":["a","b"]}')).toEqual({ densidad: 'compacta', ocultas: ['a', 'b'] });
  });
  it('un JSON roto o de otra forma vuelve a los valores por defecto', () => {
    expect(leerPreferenciasTabla('{no es json', ['x'])).toEqual({ densidad: 'comoda', ocultas: ['x'] });
    expect(leerPreferenciasTabla('"texto"', ['x'])).toEqual({ densidad: 'comoda', ocultas: ['x'] });
  });
  it('descarta valores inválidos pero conserva lo válido', () => {
    expect(leerPreferenciasTabla('{"densidad":"gigante","ocultas":["a",5,null]}')).toEqual({ densidad: 'comoda', ocultas: ['a'] });
  });
});

describe('alternarColumnaOculta / sonPreferenciasPorDefecto', () => {
  it('oculta y vuelve a mostrar', () => {
    expect(alternarColumnaOculta([], 'x')).toEqual(['x']);
    expect(alternarColumnaOculta(['x', 'y'], 'x')).toEqual(['y']);
  });
  it('detecta cuándo no hay cambios respecto al defecto (sin importar el orden)', () => {
    expect(sonPreferenciasPorDefecto({ densidad: 'comoda', ocultas: ['b', 'a'] }, ['a', 'b'])).toBe(true);
    expect(sonPreferenciasPorDefecto({ densidad: 'compacta', ocultas: [] })).toBe(false);
    expect(sonPreferenciasPorDefecto({ densidad: 'comoda', ocultas: ['a'] })).toBe(false);
  });
});

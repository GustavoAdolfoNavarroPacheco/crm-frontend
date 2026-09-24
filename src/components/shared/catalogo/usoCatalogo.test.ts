import { describe, expect, it } from 'vitest';
import { nombreRepetido, normalizarNombre, usoPorId, usoPorNombre } from './usoCatalogo';

const items = [
  { id: 'c1', nombre: 'Juan Pérez' },
  { id: 'c2', nombre: 'Ana Gómez' },
];

describe('usoCatalogo', () => {
  it('normaliza tildes, mayúsculas y espacios', () => {
    expect(normalizarNombre('  Juan   PÉREZ ')).toBe('juan perez');
  });

  it('cuenta registros por id e ignora los vacíos', () => {
    const uso = usoPorId([{ c: 'a' }, { c: 'a' }, { c: 'b' }, { c: '' }], (r) => r.c);
    expect(uso.get('a')).toEqual({ cantidad: 2 });
    expect(uso.get('b')).toEqual({ cantidad: 1 });
    expect(uso.has('')).toBe(false);
  });

  it('cuenta y suma por nombre aunque el texto guardado varíe en tildes o mayúsculas', () => {
    const facturas = [
      { comercial: 'juan perez', total: 100 },
      { comercial: 'Juan Pérez', total: 50 },
      { comercial: 'Otro', total: 999 },
    ];
    const uso = usoPorNombre(items, facturas, (f) => f.comercial, (f) => f.total);
    expect(uso.get('c1')).toEqual({ cantidad: 2, valor: 150 });
    expect(uso.has('c2')).toBe(false);
  });

  it('detecta nombres repetidos sin contar el que se edita', () => {
    expect(nombreRepetido(items, 'ana gomez')?.id).toBe('c2');
    expect(nombreRepetido(items, 'Ana Gómez', 'c2')).toBeUndefined();
    expect(nombreRepetido(items, '   ')).toBeUndefined();
  });
});

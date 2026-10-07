import { describe, expect, it } from 'vitest';
import { densidadPorAlto, filasVisibles, tamanoAnillo } from './ajusteAlto';

describe('filasVisibles', () => {
  const base = { altoFila: 40, hueco: 12, altoAviso: 16 };

  it('sin medir (alto 0) muestra todo', () => {
    expect(filasVisibles({ ...base, alto: 0, total: 6 })).toBe(6);
  });

  it('si caben todas, las muestra todas (sin reservar el aviso)', () => {
    // 3 filas = 3×40 + 2×12 = 144
    expect(filasVisibles({ ...base, alto: 144, total: 3 })).toBe(3);
    expect(filasVisibles({ ...base, alto: 400, total: 6 })).toBe(6);
  });

  it('si no caben, reserva sitio para «+N más»', () => {
    // 6 filas necesitan 6×40 + 5×12 = 300. Con 200: n filas + hueco + aviso ≤ 200 → 4 filas = 4×40+3×12+12+16 = 224 (no), 3 filas = 3×40+2×12+28 = 172 (sí)
    expect(filasVisibles({ ...base, alto: 200, total: 6 })).toBe(3);
  });

  it('siempre deja al menos una fila, aunque el espacio sea mínimo', () => {
    expect(filasVisibles({ ...base, alto: 10, total: 6 })).toBe(1);
  });

  it('una lista vacía no muestra nada', () => {
    expect(filasVisibles({ ...base, alto: 300, total: 0 })).toBe(0);
  });

  it('nunca devuelve más filas de las que hay', () => {
    for (let alto = 0; alto <= 600; alto += 17) {
      expect(filasVisibles({ ...base, alto, total: 5 })).toBeLessThanOrEqual(5);
    }
  });
});

describe('densidadPorAlto', () => {
  const umbrales = { amplia: 230, media: 170 };
  it('sin medir muestra el máximo detalle', () => expect(densidadPorAlto(0, umbrales)).toBe('amplia'));
  it('según el alto', () => {
    expect(densidadPorAlto(300, umbrales)).toBe('amplia');
    expect(densidadPorAlto(230, umbrales)).toBe('amplia');
    expect(densidadPorAlto(200, umbrales)).toBe('media');
    expect(densidadPorAlto(170, umbrales)).toBe('media');
    expect(densidadPorAlto(169, umbrales)).toBe('compacta');
  });
});

describe('tamanoAnillo', () => {
  it('se acota entre el mínimo y el máximo', () => {
    expect(tamanoAnillo(0)).toBe(104);
    expect(tamanoAnillo(20)).toBe(56);
    expect(tamanoAnillo(80)).toBe(80);
    expect(tamanoAnillo(400)).toBe(104);
  });
});

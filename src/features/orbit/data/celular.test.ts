import { describe, expect, it } from 'vitest';
import { formatearCelular, normalizarCelular, tieneCelularRegistrado } from './celular';

// Los mismos casos que pruebas-functions/orbit.test.js: esta validación es un espejo de la del servidor (functions/asistenteAreas/perfil.js).
describe('normalizarCelular (espejo del servidor)', () => {
  it('un celular colombiano de 10 dígitos recibe el 57; con indicativo o con símbolos se respeta', () => {
    for (const valor of ['300 123 4567', '3001234567', '+57 300 123 4567', '57-300-123-4567', '(300) 123-4567']) {
      expect(normalizarCelular(valor), valor).toEqual({ digitos: '573001234567' });
    }
    expect(normalizarCelular('+1 415 555 2671')).toEqual({ digitos: '14155552671' });
  });

  it('rechaza lo vacío, lo corto, lo largo y un colombiano mal formado, cada uno con su motivo', () => {
    for (const valor of ['', '   ', 'abc', '12345', '2012345678', '57 200 123 4567', '57 300 123 456', '1'.repeat(16)]) {
      expect(normalizarCelular(valor).error, `«${valor}» debería rechazarse`).toBeTruthy();
    }
    expect(normalizarCelular('').error).toBe('Escribe tu número de celular.');
    expect(normalizarCelular('57 300 123 456').error).toMatch(/10 dígitos y empieza por 3/);
    expect(normalizarCelular('12345').error).toMatch(/indicativo de país/);
  });

  it('«registrado» exige al menos 10 dígitos (los números anteriores, sin indicativo, también cuentan)', () => {
    expect(tieneCelularRegistrado('3001234567')).toBe(true);
    expect(tieneCelularRegistrado('+57 300 123 4567')).toBe(true);
    for (const v of [undefined, null, '', '12345', '300123']) expect(tieneCelularRegistrado(v), String(v)).toBe(false);
  });
});

describe('formatearCelular', () => {
  it('un celular colombiano se muestra como «+57 300 123 4567», con o sin el indicativo guardado', () => {
    expect(formatearCelular('573001234567')).toBe('+57 300 123 4567');
    expect(formatearCelular('3001234567')).toBe('+57 300 123 4567');
    expect(formatearCelular('+57 300 123 4567')).toBe('+57 300 123 4567');
  });

  it('cualquier otro se muestra con «+» y sus dígitos; sin número, vacío', () => {
    expect(formatearCelular('14155552671')).toBe('+14155552671');
    expect(formatearCelular('')).toBe('');
    expect(formatearCelular(undefined)).toBe('');
  });

  it('lo que se muestra vuelve a ser válido al editarlo (el campo de edición parte de aquí)', () => {
    expect(normalizarCelular(formatearCelular('573001234567'))).toEqual({ digitos: '573001234567' });
    expect(normalizarCelular(formatearCelular('14155552671'))).toEqual({ digitos: '14155552671' });
  });
});

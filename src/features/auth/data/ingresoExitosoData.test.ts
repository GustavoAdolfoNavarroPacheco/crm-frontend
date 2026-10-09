import { describe, expect, it } from 'vitest';
import { DURACION_INGRESO_MS, DURACION_INGRESO_REDUCIDA_MS, primerNombre } from './ingresoExitosoData';

describe('primerNombre', () => {
  it('toma solo el primer nombre del nombre completo de la cuenta', () => {
    expect(primerNombre('Gustavo Adolfo Navarro Pacheco')).toBe('Gustavo');
    expect(primerNombre('Ana')).toBe('Ana');
  });

  it('ignora espacios de sobra, también al inicio y al final', () => {
    expect(primerNombre('   María   José  ')).toBe('María');
  });

  it('pone la inicial en mayúscula si viene en minúscula, y baja un nombre escrito todo en mayúsculas', () => {
    expect(primerNombre('ana pérez')).toBe('Ana');
    expect(primerNombre('GUSTAVO ADOLFO NAVARRO')).toBe('Gustavo');
  });

  it('respeta las mayúsculas internas de un nombre normal', () => {
    expect(primerNombre('McDonald Smith')).toBe('McDonald');
    expect(primerNombre('DeAndre')).toBe('DeAndre');
  });

  it('una inicial sola se conserva', () => {
    expect(primerNombre('J')).toBe('J');
  });

  it('sin nombre devuelve vacío (la pantalla saluda sin nombre en vez de inventarlo)', () => {
    expect(primerNombre('')).toBe('');
    expect(primerNombre('   ')).toBe('');
    expect(primerNombre(null)).toBe('');
    expect(primerNombre(undefined)).toBe('');
  });
});

describe('tiempos de la pantalla de ingreso', () => {
  it('con «reducir movimiento» dura menos que con animación, pero deja leer el mensaje', () => {
    expect(DURACION_INGRESO_REDUCIDA_MS).toBeLessThan(DURACION_INGRESO_MS);
    expect(DURACION_INGRESO_REDUCIDA_MS).toBeGreaterThanOrEqual(1000);
  });
});

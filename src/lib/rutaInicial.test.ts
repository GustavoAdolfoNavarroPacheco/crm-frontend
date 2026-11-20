import { describe, expect, it } from 'vitest';
import { destinoInicial, guiaInicial } from './rutaInicial';

describe('guiaInicial', () => {
  it('lleva cada rol de área a su Guía', () => {
    expect(guiaInicial(['ia-academy'])).toBe('/ia-academy/guia');
    expect(guiaInicial(['tech-leap'])).toBe('/tech-leap/guia');
    expect(guiaInicial(['hubux'])).toBe('/hubux/guia');
  });

  it('una cuenta de acceso total no aterriza en una Guía aunque tenga rol de área', () => {
    expect(guiaInicial(['dev', 'tech-leap'])).toBeUndefined();
  });

  it('los roles sin Guía propia no tienen destino especial', () => {
    expect(guiaInicial(['fullservice'])).toBeUndefined();
    expect(guiaInicial([])).toBeUndefined();
  });
});

describe('destinoInicial', () => {
  it('DEV, CEO y Coordinador de Operaciones abren Dirección', () => {
    expect(destinoInicial(['dev'])).toBe('/direccion');
    expect(destinoInicial(['ceo'])).toBe('/direccion');
    expect(destinoInicial(['coordinador-operaciones'])).toBe('/direccion');
    expect(destinoInicial(['dev', 'tech-leap'])).toBe('/direccion');
  });

  it('un área con Guía no pierde su entrada, y el resto cae en Empresas', () => {
    expect(destinoInicial(['ia-academy'])).toBe('/ia-academy/guia');
    expect(destinoInicial(['fullservice'])).toBe('/empresas');
    expect(destinoInicial([])).toBe('/empresas');
  });
});

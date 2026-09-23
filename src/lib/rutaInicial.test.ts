import { describe, expect, it } from 'vitest';
import { guiaInicial } from './rutaInicial';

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

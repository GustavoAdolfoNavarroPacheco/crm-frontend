import { describe, expect, it } from 'vitest';
import { conMiasPrimero, esComercialDe, filtrarPorComercial, FILTRO_COMERCIAL_MIAS, FILTRO_COMERCIAL_SIN, FILTRO_COMERCIAL_TODOS } from './comercialResponsable';

const empresa = (id: string, comercialResponsable?: string) => ({ id, comercialResponsable });
const LISTA = [empresa('a', 'luis@x.com'), empresa('b', 'ANA@x.com'), empresa('c'), empresa('d', ' ana@x.com '), empresa('e', '')];

describe('esComercialDe', () => {
  it('compara el correo sin distinguir mayúsculas ni espacios', () => {
    expect(esComercialDe(empresa('b', 'ANA@x.com'), 'ana@x.com')).toBe(true);
    expect(esComercialDe(empresa('d', ' ana@x.com '), ' Ana@X.com')).toBe(true);
    expect(esComercialDe(empresa('a', 'luis@x.com'), 'ana@x.com')).toBe(false);
  });

  it('sin comercial en la empresa o sin correo de quien mira, nunca coincide (ni «vacío con vacío»)', () => {
    expect(esComercialDe(empresa('c'), 'ana@x.com')).toBe(false);
    expect(esComercialDe(empresa('e', ''), '')).toBe(false);
    expect(esComercialDe(empresa('b', 'ana@x.com'), undefined)).toBe(false);
    expect(esComercialDe(empresa('b', 'ana@x.com'), null)).toBe(false);
  });
});

describe('conMiasPrimero', () => {
  it('pone primero las empresas de esa persona y conserva el orden de las demás y el de las suyas', () => {
    expect(conMiasPrimero(LISTA, 'ana@x.com').map((e) => e.id)).toEqual(['b', 'd', 'a', 'c', 'e']);
  });

  it('quien no es comercial de ninguna ve la lista igual; no modifica la original', () => {
    const copia = [...LISTA];
    expect(conMiasPrimero(LISTA, 'otra@x.com').map((e) => e.id)).toEqual(['a', 'b', 'c', 'd', 'e']);
    expect(conMiasPrimero(LISTA, undefined).map((e) => e.id)).toEqual(['a', 'b', 'c', 'd', 'e']);
    expect(LISTA).toEqual(copia);
  });
});

describe('filtrarPorComercial', () => {
  it('todos deja la lista completa', () => {
    expect(filtrarPorComercial(LISTA, FILTRO_COMERCIAL_TODOS, 'ana@x.com').map((e) => e.id)).toEqual(['a', 'b', 'c', 'd', 'e']);
  });

  it('«mías» deja solo las de quien mira', () => {
    expect(filtrarPorComercial(LISTA, FILTRO_COMERCIAL_MIAS, 'ana@x.com').map((e) => e.id)).toEqual(['b', 'd']);
    expect(filtrarPorComercial(LISTA, FILTRO_COMERCIAL_MIAS, undefined)).toEqual([]);
  });

  it('«sin comercial» deja las que no tienen responsable (campo ausente o vacío)', () => {
    expect(filtrarPorComercial(LISTA, FILTRO_COMERCIAL_SIN, 'ana@x.com').map((e) => e.id)).toEqual(['c', 'e']);
  });

  it('un correo deja las de ese comercial', () => {
    expect(filtrarPorComercial(LISTA, 'luis@x.com', 'ana@x.com').map((e) => e.id)).toEqual(['a']);
    expect(filtrarPorComercial(LISTA, 'ANA@x.com', 'luis@x.com').map((e) => e.id)).toEqual(['b', 'd']);
  });
});

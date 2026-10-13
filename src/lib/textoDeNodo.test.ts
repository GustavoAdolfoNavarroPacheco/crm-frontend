import { createElement } from 'react';
import { describe, expect, it } from 'vitest';
import { textoDeNodo } from './textoDeNodo';

describe('textoDeNodo', () => {
  it('devuelve cadenas y números tal cual', () => {
    expect(textoDeNodo('NIT')).toBe('NIT');
    expect(textoDeNodo(42)).toBe('42');
  });

  it('null, undefined y booleanos no dan texto', () => {
    expect(textoDeNodo(null)).toBe('');
    expect(textoDeNodo(undefined)).toBe('');
    expect(textoDeNodo(true)).toBe('');
    expect(textoDeNodo(false)).toBe('');
  });

  it('un encabezado con ícono da solo su texto: <span><Hash />NIT</span> → «NIT»', () => {
    const icono = createElement('svg', { className: 'h-3.5 w-3.5' });
    expect(textoDeNodo(createElement('span', { className: 'flex' }, icono, 'NIT'))).toBe('NIT');
  });

  it('recorre elementos anidados y listas, en orden', () => {
    const nodo = createElement('div', null, createElement('span', null, 'S1 · 12 oct'), createElement('span', null, 'Sesión 1'));
    expect(textoDeNodo(nodo)).toBe('S1 · 12 octSesión 1');
    expect(textoDeNodo(['a', 1, createElement('b', null, 'c')])).toBe('a1c');
  });

  it('un elemento sin hijos (un ícono) no da texto', () => {
    expect(textoDeNodo(createElement('svg'))).toBe('');
  });
});

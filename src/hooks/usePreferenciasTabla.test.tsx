import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { usePreferenciasTabla } from './usePreferenciasTabla';

const CLAVE = 'prueba:tabla:lista';

describe('usePreferenciasTabla', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.restoreAllMocks());

  it('sin nada guardado arranca en densidad cómoda, con todas las columnas y «Restablecer» sin efecto', () => {
    const { result } = renderHook(() => usePreferenciasTabla(CLAVE));
    expect(result.current.densidad).toBe('comoda');
    expect(result.current.ocultas.size).toBe(0);
    expect(result.current.esPorDefecto).toBe(true);
  });

  it('las columnas que arrancan ocultas por defecto lo están, y «Restablecer» vuelve a ellas', () => {
    const { result } = renderHook(() => usePreferenciasTabla(CLAVE, ['b']));
    expect([...result.current.ocultas]).toEqual(['b']);
    expect(result.current.esPorDefecto).toBe(true);

    act(() => result.current.alternarColumna('b'));
    act(() => result.current.alternarColumna('c'));
    expect([...result.current.ocultas]).toEqual(['c']);
    expect(result.current.esPorDefecto).toBe(false);

    act(() => result.current.restablecer());
    expect([...result.current.ocultas]).toEqual(['b']);
    expect(result.current.densidad).toBe('comoda');
    expect(result.current.esPorDefecto).toBe(true);
  });

  it('alterna la densidad y las columnas', () => {
    const { result } = renderHook(() => usePreferenciasTabla(CLAVE));
    act(() => result.current.cambiarDensidad('compacta'));
    act(() => result.current.alternarColumna('x'));
    expect(result.current.densidad).toBe('compacta');
    expect(result.current.ocultas.has('x')).toBe(true);
    expect(result.current.esPorDefecto).toBe(false);

    act(() => result.current.alternarColumna('x'));
    expect(result.current.ocultas.has('x')).toBe(false);
  });

  it('lo elegido se guarda con la clave de la tabla y se recupera al volver (otra visita)', () => {
    const primera = renderHook(() => usePreferenciasTabla(CLAVE));
    act(() => primera.result.current.cambiarDensidad('compacta'));
    act(() => primera.result.current.alternarColumna('y'));
    expect(JSON.parse(localStorage.getItem(CLAVE)!)).toEqual({ densidad: 'compacta', ocultas: ['y'] });
    primera.unmount();

    const segunda = renderHook(() => usePreferenciasTabla(CLAVE));
    expect(segunda.result.current.densidad).toBe('compacta');
    expect([...segunda.result.current.ocultas]).toEqual(['y']);
  });

  it('cada tabla recuerda lo suyo: dos claves no se pisan', () => {
    const a = renderHook(() => usePreferenciasTabla('area:tabla:a'));
    const b = renderHook(() => usePreferenciasTabla('area:tabla:b'));
    act(() => a.result.current.cambiarDensidad('compacta'));
    expect(a.result.current.densidad).toBe('compacta');
    expect(b.result.current.densidad).toBe('comoda');
    expect(localStorage.getItem('area:tabla:b')).toBe(JSON.stringify({ densidad: 'comoda', ocultas: [] }));
  });

  it('un valor guardado roto no tumba la tabla: vuelve a los valores por defecto', () => {
    localStorage.setItem(CLAVE, '{esto no es json');
    const { result } = renderHook(() => usePreferenciasTabla(CLAVE));
    expect(result.current.densidad).toBe('comoda');
    expect(result.current.ocultas.size).toBe(0);
  });

  it('si el navegador no deja guardar (modo privado, almacenamiento lleno), la vista funciona igual y solo no se recuerda', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('sin almacenamiento'); });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('sin almacenamiento'); });
    const { result } = renderHook(() => usePreferenciasTabla(CLAVE, ['z']));
    expect([...result.current.ocultas]).toEqual(['z']);
    act(() => result.current.cambiarDensidad('compacta'));
    expect(result.current.densidad).toBe('compacta');
  });

  it('el conjunto de ocultas no cambia de identidad entre dibujos si nada cambió (la tabla no recalcula en vano)', () => {
    const { result, rerender } = renderHook(() => usePreferenciasTabla(CLAVE, ['b']));
    const antes = result.current.ocultas;
    rerender();
    expect(result.current.ocultas).toBe(antes);
  });
});

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';

const { suscripcion, setItem } = vi.hoisted(() => ({
  suscripcion: {
    alRecibir: null as null | ((doc: unknown) => void),
    alFallar: null as null | ((e: Error) => void),
    cancelar: vi.fn(),
  },
  setItem: vi.fn().mockResolvedValue(undefined),
}));
vi.mock('@/services/firebaseService', () => ({
  subscribeToDoc: vi.fn((_col: string, _id: string, alRecibir: (d: unknown) => void, alFallar: (e: Error) => void) => {
    suscripcion.alRecibir = alRecibir;
    suscripcion.alFallar = alFallar;
    return suscripcion.cancelar;
  }),
  setItem,
}));

import { guardarParametrosCotizacion, useParametrosCotizacion } from './parametrosCotizacionStore';
import { PARAMETROS_COTIZACION_POR_DEFECTO as DEFECTO } from './parametrosCotizacionData';

beforeEach(() => {
  vi.clearAllMocks();
  suscripcion.alRecibir = null;
  suscripcion.alFallar = null;
});

describe('useParametrosCotizacion', () => {
  it('arranca con los valores por defecto, sin esperar a Firestore', () => {
    const { result } = renderHook(() => useParametrosCotizacion());
    expect(result.current.parametros).toBe(DEFECTO);
    expect(result.current.guardados).toBe(false);
  });

  it('cuando hay un documento guardado usa sus valores (completando lo que falte)', () => {
    const { result } = renderHook(() => useParametrosCotizacion());
    act(() => suscripcion.alRecibir?.({ id: 'vigente', salarioMinimo: 1900000, roles: [{ id: 'BS', basico: 4500000 }] }));
    expect(result.current.guardados).toBe(true);
    expect(result.current.parametros.salarioMinimo).toBe(1900000);
    expect(result.current.parametros.roles.find((r) => r.id === 'BS')?.basico).toBe(4500000);
    expect(result.current.parametros.costosFijos).toBe(DEFECTO.costosFijos);
  });

  it('si el documento no existe (o se borra) vuelve a los valores por defecto', () => {
    const { result } = renderHook(() => useParametrosCotizacion());
    act(() => suscripcion.alRecibir?.({ id: 'vigente', salarioMinimo: 1900000 }));
    act(() => suscripcion.alRecibir?.(null));
    expect(result.current.parametros).toBe(DEFECTO);
    expect(result.current.guardados).toBe(false);
  });

  it('si la lectura falla (p. ej. reglas sin desplegar) usa los valores por defecto y avisa en consola', () => {
    const aviso = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { result } = renderHook(() => useParametrosCotizacion());
    act(() => suscripcion.alFallar?.(new Error('Missing or insufficient permissions.')));
    expect(result.current.parametros).toBe(DEFECTO);
    expect(result.current.guardados).toBe(false);
    expect(aviso).toHaveBeenCalledTimes(1);
    aviso.mockRestore();
  });

  it('cancela la suscripción al desmontarse', () => {
    const { unmount } = renderHook(() => useParametrosCotizacion());
    unmount();
    expect(suscripcion.cancelar).toHaveBeenCalledTimes(1);
  });
});

describe('guardarParametrosCotizacion', () => {
  it('reemplaza el documento vigente y deja quién y cuándo lo cambió', async () => {
    await guardarParametrosCotizacion({ ...DEFECTO, salarioMinimo: 2000000 }, 'ana@campuslands.com');
    const [coleccion, id, datos, opciones] = setItem.mock.calls[0];
    expect(coleccion).toBe('parametros_cotizacion');
    expect(id).toBe('vigente');
    expect(opciones).toEqual({ merge: false });
    expect(datos).toMatchObject({ salarioMinimo: 2000000, actualizadoPor: 'ana@campuslands.com' });
    expect(Number.isNaN(Date.parse(datos.actualizadoEn))).toBe(false);
  });
});

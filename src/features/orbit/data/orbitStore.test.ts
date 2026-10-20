import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';

type Restriccion = { campo: string; op: string; valor: unknown };
type Suscripcion = { objetivo: unknown; alDatos: (snap: unknown) => void; alError: (e: unknown) => void; cancelar: () => void };

const mocks = vi.hoisted(() => ({
  llamadas: [] as { nombre: string; datos: unknown }[],
  respuesta: {} as unknown,
  suscripciones: [] as Suscripcion[],
}));

vi.mock('@/firebase', () => ({ db: {}, functions: {} }));
vi.mock('firebase/functions', () => ({
  httpsCallable: (_funciones: unknown, nombre: string) => async (datos: unknown) => {
    mocks.llamadas.push({ nombre, datos });
    return { data: mocks.respuesta };
  },
}));
vi.mock('firebase/firestore', () => ({
  collection: (_db: unknown, nombre: string) => ({ coleccion: nombre }),
  doc: (_db: unknown, coleccion: string, id: string) => ({ coleccion, id }),
  where: (campo: string, op: string, valor: unknown) => ({ campo, op, valor }),
  query: (_coleccion: unknown, ...restricciones: Restriccion[]) => ({ restricciones }),
  onSnapshot: (objetivo: unknown, alDatos: (snap: unknown) => void, alError: (e: unknown) => void) => {
    const cancelar = vi.fn();
    mocks.suscripciones.push({ objetivo, alDatos, alError, cancelar });
    return cancelar;
  },
}));

import { guardarPreferenciasOrbit, registrarCelularOrbit, usePerfilOrbit } from './orbitStore';

const snapDoc = (datos: Record<string, unknown> | undefined) => ({ data: () => datos });
const snapConsulta = (...datos: Record<string, unknown>[]) => ({ docs: datos.map((d) => ({ data: () => d })) });
// Orden de las suscripciones de usePerfilOrbit: cuenta (allowed_users), celular (allowed_users_privado) y preferencias.
const [CUENTA, CELULAR, PREFERENCIAS] = [0, 1, 2];

beforeEach(() => {
  mocks.llamadas.length = 0;
  mocks.suscripciones.length = 0;
  mocks.respuesta = {};
});

describe('usePerfilOrbit', () => {
  it('lee SOLO los documentos de la propia persona (cuenta y celular) y SUS preferencias de Orbit (correo en minúsculas)', () => {
    renderHook(() => usePerfilOrbit('Paola@Campuslands.com'));
    expect(mocks.suscripciones).toHaveLength(3);
    expect(mocks.suscripciones[CUENTA].objetivo).toEqual({ coleccion: 'allowed_users', id: 'paola@campuslands.com' });
    expect(mocks.suscripciones[CELULAR].objetivo).toEqual({ coleccion: 'allowed_users_privado', id: 'paola@campuslands.com' });
    expect(mocks.suscripciones[PREFERENCIAS].objetivo).toEqual({
      restricciones: [
        { campo: 'usuarioEmail', op: '==', valor: 'paola@campuslands.com' },
        { campo: 'area', op: '==', valor: 'orbit' },
      ],
    });
  });

  it('mientras llegan las tres lecturas está «cargando»; después entrega nombre, número y preferencias', () => {
    const { result } = renderHook(() => usePerfilOrbit('ana@campuslands.com'));
    expect(result.current.cargando).toBe(true);
    expect(result.current.tieneCelular).toBe(false);
    act(() => { mocks.suscripciones[CUENTA].alDatos(snapDoc({ nombre: 'Ana Pérez' })); });
    expect(result.current.cargando).toBe(true);
    act(() => { mocks.suscripciones[CELULAR].alDatos(snapDoc({ celular: '+57 300 123 4567' })); });
    expect(result.current.cargando).toBe(true);
    act(() => { mocks.suscripciones[PREFERENCIAS].alDatos(snapConsulta({ apodo: 'Jefa', tono: 'directo', nombreAgente: 'Nova' })); });
    expect(result.current).toMatchObject({
      cargando: false,
      nombre: 'Ana Pérez',
      celular: '573001234567',
      tieneCelular: true,
      preferencias: { apodo: 'Jefa', tono: 'directo', nombreAgente: 'Nova' },
    });
  });

  it('sin número o sin preferencias guardadas: «no registrado» y todo vacío (el valor original)', () => {
    const { result } = renderHook(() => usePerfilOrbit('ana@campuslands.com'));
    act(() => {
      mocks.suscripciones[CUENTA].alDatos(snapDoc({ nombre: 'Ana' }));
      mocks.suscripciones[CELULAR].alDatos(snapDoc(undefined));
      mocks.suscripciones[PREFERENCIAS].alDatos(snapConsulta());
    });
    expect(result.current).toMatchObject({ cargando: false, celular: '', tieneCelular: false, preferencias: { apodo: '', tono: '', nombreAgente: '' } });
  });

  it('un número demasiado corto no cuenta como registrado, y un tono desconocido se ignora', () => {
    const { result } = renderHook(() => usePerfilOrbit('ana@campuslands.com'));
    act(() => {
      mocks.suscripciones[CUENTA].alDatos(snapDoc({ nombre: 'Ana' }));
      mocks.suscripciones[CELULAR].alDatos(snapDoc({ celular: '12345' }));
      mocks.suscripciones[PREFERENCIAS].alDatos(snapConsulta({ tono: 'agresivo', apodo: 42 }));
    });
    expect(result.current.tieneCelular).toBe(false);
    expect(result.current.preferencias).toEqual({ apodo: '', tono: '', nombreAgente: '' });
  });

  it('si una lectura falla deja de estar «cargando» (y sin número, para que se pueda registrar)', () => {
    const consola = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { result } = renderHook(() => usePerfilOrbit('ana@campuslands.com'));
    act(() => {
      mocks.suscripciones[CUENTA].alError(new Error('permission-denied'));
      mocks.suscripciones[CELULAR].alError(new Error('permission-denied'));
      mocks.suscripciones[PREFERENCIAS].alError(new Error('permission-denied'));
    });
    expect(result.current).toMatchObject({ cargando: false, tieneCelular: false });
    consola.mockRestore();
  });

  it('sin correo no se suscribe a nada y no queda «cargando»', () => {
    const { result } = renderHook(() => usePerfilOrbit(undefined));
    expect(mocks.suscripciones).toHaveLength(0);
    expect(result.current.cargando).toBe(false);
  });

  it('al cambiar de persona cancela las lecturas anteriores y abre las de la nueva', () => {
    const { rerender, unmount } = renderHook(({ correo }: { correo: string }) => usePerfilOrbit(correo), { initialProps: { correo: 'ana@campuslands.com' } });
    rerender({ correo: 'luis@campuslands.com' });
    expect(mocks.suscripciones).toHaveLength(6);
    expect(mocks.suscripciones[CUENTA].cancelar).toHaveBeenCalledTimes(1);
    expect(mocks.suscripciones[CELULAR].cancelar).toHaveBeenCalledTimes(1);
    expect(mocks.suscripciones[PREFERENCIAS].cancelar).toHaveBeenCalledTimes(1);
    expect(mocks.suscripciones[3].objetivo).toEqual({ coleccion: 'allowed_users', id: 'luis@campuslands.com' });
    unmount();
    expect(mocks.suscripciones[3].cancelar).toHaveBeenCalledTimes(1);
    expect(mocks.suscripciones[4].cancelar).toHaveBeenCalledTimes(1);
    expect(mocks.suscripciones[5].cancelar).toHaveBeenCalledTimes(1);
  });
});

describe('escribir siempre es por Cloud Function', () => {
  it('registrar el número llama a orbitRegistrarCelular y NO envía ningún correo (el servidor usa el del token)', async () => {
    mocks.respuesta = { celular: '573001234567' };
    expect(await registrarCelularOrbit('300 123 4567')).toBe('573001234567');
    expect(mocks.llamadas).toEqual([{ nombre: 'orbitRegistrarCelular', datos: { celular: '300 123 4567' } }]);
  });

  it('guardar preferencias llama a orbitGuardarPreferencias (las de Orbit, no las de un área) y devuelve lo que el servidor dejó guardado', async () => {
    mocks.respuesta = { preferencias: { apodo: 'Jefa', tono: 'directo', nombreAgente: 'Nova' } };
    const r = await guardarPreferenciasOrbit({ apodo: 'Jefa  ', tono: 'directo', nombreAgente: 'Nova' });
    expect(r).toEqual({ apodo: 'Jefa', tono: 'directo', nombreAgente: 'Nova' });
    expect(mocks.llamadas).toEqual([{ nombre: 'orbitGuardarPreferencias', datos: { area: 'orbit', apodo: 'Jefa  ', tono: 'directo', nombreAgente: 'Nova' } }]);
  });
});

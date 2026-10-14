import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';

const mocks = vi.hoisted(() => ({
  llamadas: [] as { nombre: string; datos: unknown }[],
  respuesta: { respuesta: 'ok', repetido: false } as unknown,
  suscripciones: [] as { restricciones: { campo: string; op: string; valor: unknown }[]; alDatos: (snap: unknown) => void; alError: (e: unknown) => void; cancelar: () => void }[],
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
  where: (campo: string, op: string, valor: unknown) => ({ campo, op, valor }),
  query: (_coleccion: unknown, ...restricciones: unknown[]) => ({ restricciones }),
  onSnapshot: (q: { restricciones: { campo: string; op: string; valor: unknown }[] }, alDatos: (snap: unknown) => void, alError: (e: unknown) => void) => {
    const cancelar = vi.fn();
    mocks.suscripciones.push({ restricciones: q.restricciones, alDatos, alError, cancelar });
    return cancelar;
  },
}));
vi.mock('@/services/firebaseService', () => ({
  convertDoc: (d: { id: string; data: () => Record<string, unknown> }) => ({ id: d.id, ...d.data() }),
}));

import { borrarConversacionAsistenteArea, enviarMensajeAsistenteArea, nuevoIdMensaje, useMensajesAsistenteArea } from './asistenteAreasStore';

const doc = (id: string, createdAt: Date, extra: Record<string, unknown> = {}) => ({ id, data: () => ({ texto: id, rol: 'usuario', createdAt, ...extra }) });

beforeEach(() => {
  mocks.llamadas.length = 0;
  mocks.suscripciones.length = 0;
  mocks.respuesta = { respuesta: 'ok', repetido: false };
});

describe('enviarMensajeAsistenteArea', () => {
  it('llama a la función del asistente con el área, el mensaje y un id de mensaje', async () => {
    const r = await enviarMensajeAsistenteArea('hubux', '¿Cómo vamos?', 'id-de-prueba-1');
    expect(r).toEqual({ respuesta: 'ok', repetido: false });
    expect(mocks.llamadas).toEqual([{ nombre: 'asistenteAreaEnviarMensaje', datos: { area: 'hubux', mensaje: '¿Cómo vamos?', mensajeId: 'id-de-prueba-1' } }]);
  });

  it('si no se da un id, genera uno nuevo y válido para el servidor en cada envío', async () => {
    await enviarMensajeAsistenteArea('fullservice', 'a');
    await enviarMensajeAsistenteArea('fullservice', 'a');
    const ids = mocks.llamadas.map((l) => (l.datos as { mensajeId: string }).mensajeId);
    expect(new Set(ids).size).toBe(2);
    // El servidor solo acepta 8 a 64 caracteres entre letras, números, guion y guion bajo.
    for (const id of ids) expect(id).toMatch(/^[A-Za-z0-9_-]{8,64}$/);
    expect(nuevoIdMensaje()).toMatch(/^[A-Za-z0-9_-]{8,64}$/);
  });
});

describe('borrarConversacionAsistenteArea', () => {
  it('pide borrar la conversación SOLO del área indicada y devuelve cuántos mensajes se eliminaron', async () => {
    mocks.respuesta = { eliminados: 6 };
    expect(await borrarConversacionAsistenteArea('ia-academy')).toBe(6);
    expect(mocks.llamadas).toEqual([{ nombre: 'asistenteAreaBorrarConversacion', datos: { area: 'ia-academy' } }]);
  });
});

describe('useMensajesAsistenteArea', () => {
  it('suscribe solo los mensajes de ESA persona y de ESA área (correo en minúsculas)', () => {
    renderHook(() => useMensajesAsistenteArea('hubux', 'Paola@Campuslands.com'));
    expect(mocks.suscripciones).toHaveLength(1);
    expect(mocks.suscripciones[0].restricciones).toEqual([
      { campo: 'usuarioEmail', op: '==', valor: 'paola@campuslands.com' },
      { campo: 'area', op: '==', valor: 'hubux' },
    ]);
  });

  it('sin correo no se suscribe a nada y la lista queda vacía', () => {
    const { result } = renderHook(() => useMensajesAsistenteArea('hubux', undefined));
    expect(mocks.suscripciones).toHaveLength(0);
    expect(result.current).toEqual([]);
  });

  it('entrega los mensajes ordenados por fecha, aunque Firestore los devuelva desordenados', () => {
    const { result } = renderHook(() => useMensajesAsistenteArea('fullservice', 'ana@campuslands.com'));
    act(() => {
      mocks.suscripciones[0].alDatos({ docs: [doc('tercero', new Date(3000)), doc('primero', new Date(1000)), doc('segundo', new Date(2000))] });
    });
    expect(result.current.map((m) => m.id)).toEqual(['primero', 'segundo', 'tercero']);
  });

  it('al cambiar de área cancela la suscripción anterior y abre la del área nueva (no mezcla conversaciones)', () => {
    const { rerender, unmount } = renderHook(({ area }: { area: 'hubux' | 'fullservice' }) => useMensajesAsistenteArea(area, 'ana@campuslands.com'), { initialProps: { area: 'hubux' as 'hubux' | 'fullservice' } });
    rerender({ area: 'fullservice' });
    expect(mocks.suscripciones).toHaveLength(2);
    expect(mocks.suscripciones[0].cancelar).toHaveBeenCalledTimes(1);
    expect(mocks.suscripciones[1].restricciones[1]).toEqual({ campo: 'area', op: '==', valor: 'fullservice' });
    unmount();
    expect(mocks.suscripciones[1].cancelar).toHaveBeenCalledTimes(1);
  });

  it('si la lectura falla, la lista queda vacía y no se rompe la pantalla', () => {
    const consola = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { result } = renderHook(() => useMensajesAsistenteArea('hubux', 'ana@campuslands.com'));
    act(() => { mocks.suscripciones[0].alDatos({ docs: [doc('a', new Date(1000))] }); });
    expect(result.current).toHaveLength(1);
    act(() => { mocks.suscripciones[0].alError(new Error('permission-denied')); });
    expect(result.current).toEqual([]);
    consola.mockRestore();
  });
});

import { describe, expect, it, vi } from 'vitest';
import { firestoreBloqueadoPorElNavegador } from './diagnosticoConexion';

const bloqueaFirestore = vi.fn(async (url: string) => {
  if (url.includes('firestore.googleapis.com')) throw new TypeError('Failed to fetch');
  return {};
});

describe('firestoreBloqueadoPorElNavegador', () => {
  it('es un bloqueo cuando Firestore no se alcanza pero un recurso de Google de referencia sí', async () => {
    expect(await firestoreBloqueadoPorElNavegador(bloqueaFirestore, true)).toBe(true);
  });

  it('no es un bloqueo si Firestore responde', async () => {
    expect(await firestoreBloqueadoPorElNavegador(async () => ({}), true)).toBe(false);
  });

  it('si no se alcanza NADA es un problema de red (de eso ya avisa «sin conexión»), no un bloqueo', async () => {
    expect(await firestoreBloqueadoPorElNavegador(async () => { throw new TypeError('Failed to fetch'); }, true)).toBe(false);
  });

  it('sin conexión a Internet no hace ninguna petición ni avisa', async () => {
    const buscar = vi.fn(async () => ({}));
    expect(await firestoreBloqueadoPorElNavegador(buscar, false)).toBe(false);
    expect(buscar).not.toHaveBeenCalled();
  });

  it('las peticiones de prueba no leen la respuesta ni usan la caché', async () => {
    const buscar = vi.fn(async () => ({}));
    await firestoreBloqueadoPorElNavegador(buscar, true);
    expect(buscar).toHaveBeenCalledTimes(2);
    for (const llamada of buscar.mock.calls as unknown as [string, RequestInit][]) expect(llamada[1]).toEqual({ mode: 'no-cors', cache: 'no-store' });
  });
});

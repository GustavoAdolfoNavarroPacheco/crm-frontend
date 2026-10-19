import { describe, expect, it, vi } from 'vitest';

vi.mock('@/firebase', () => ({ db: {} }));
vi.mock('firebase/firestore', () => ({ doc: vi.fn(), updateDoc: vi.fn(), serverTimestamp: vi.fn() }));

import { registrarUltimoIngreso, type AlmacenSesion } from './ultimoIngreso';

function almacenEnMemoria(): AlmacenSesion & { datos: Map<string, string> } {
  const datos = new Map<string, string>();
  return {
    datos,
    getItem: (c) => datos.get(c) ?? null,
    setItem: (c, v) => { datos.set(c, v); },
    removeItem: (c) => { datos.delete(c); },
  };
}

describe('registrarUltimoIngreso', () => {
  it('marca el ingreso la primera vez de la sesión, con el correo en minúsculas', async () => {
    const escribir = vi.fn().mockResolvedValue(undefined);
    expect(await registrarUltimoIngreso('Ana@Campus.test', escribir, almacenEnMemoria())).toBe(true);
    expect(escribir).toHaveBeenCalledExactlyOnceWith('ana@campus.test');
  });

  it('no vuelve a marcarlo en la misma sesión (recargar la página no es un ingreso nuevo)', async () => {
    const escribir = vi.fn().mockResolvedValue(undefined);
    const almacen = almacenEnMemoria();
    await registrarUltimoIngreso('ana@campus.test', escribir, almacen);
    expect(await registrarUltimoIngreso('ana@campus.test', escribir, almacen)).toBe(false);
    expect(await registrarUltimoIngreso('ANA@campus.test', escribir, almacen)).toBe(false);
    expect(escribir).toHaveBeenCalledTimes(1);
  });

  it('cada persona tiene su propia marca de sesión', async () => {
    const escribir = vi.fn().mockResolvedValue(undefined);
    const almacen = almacenEnMemoria();
    await registrarUltimoIngreso('ana@campus.test', escribir, almacen);
    await registrarUltimoIngreso('luis@campus.test', escribir, almacen);
    expect(escribir).toHaveBeenCalledTimes(2);
  });

  it('dos avisos seguidos (la escucha del documento se dispara varias veces) escriben una sola vez', async () => {
    const escribir = vi.fn(() => new Promise<void>((resolver) => setTimeout(resolver, 5)));
    const almacen = almacenEnMemoria();
    const [a, b] = await Promise.all([
      registrarUltimoIngreso('ana@campus.test', escribir, almacen),
      registrarUltimoIngreso('ana@campus.test', escribir, almacen),
    ]);
    expect([a, b].sort()).toEqual([false, true]);
    expect(escribir).toHaveBeenCalledTimes(1);
  });

  it('si la escritura falla, propaga el error y deja la sesión sin marcar para reintentar', async () => {
    const almacen = almacenEnMemoria();
    const falla = vi.fn().mockRejectedValue(new Error('sin conexión'));
    await expect(registrarUltimoIngreso('ana@campus.test', falla, almacen)).rejects.toThrow('sin conexión');
    expect(almacen.datos.size).toBe(0);
    const bien = vi.fn().mockResolvedValue(undefined);
    expect(await registrarUltimoIngreso('ana@campus.test', bien, almacen)).toBe(true);
  });

  it('sin almacenamiento de sesión disponible, marca en cada carga', async () => {
    const escribir = vi.fn().mockResolvedValue(undefined);
    expect(await registrarUltimoIngreso('ana@campus.test', escribir, null)).toBe(true);
    expect(await registrarUltimoIngreso('ana@campus.test', escribir, null)).toBe(true);
    expect(escribir).toHaveBeenCalledTimes(2);
  });
});

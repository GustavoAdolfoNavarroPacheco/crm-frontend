import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ getDocs: vi.fn() }));

vi.mock('@/firebase', () => ({ db: {} }));
vi.mock('firebase/firestore', () => ({
  collection: (_db: unknown, coleccion: string) => ({ coleccion }),
  query: (referencia: unknown, ...restricciones: unknown[]) => ({ referencia, restricciones }),
  where: (campo: string, operador: string, valor: unknown) => ({ campo, operador, valor }),
  getDocs: mocks.getDocs,
}));

import { empresaTieneClienteFormal } from './clienteFormalStore';

const clientes = (...datos: object[]) => ({ docs: datos.map((d) => ({ data: () => d })), empty: datos.length === 0 });

beforeEach(() => mocks.getDocs.mockReset());

describe('empresaTieneClienteFormal (G-10)', () => {
  it('consulta los clientes de ESA empresa', async () => {
    mocks.getDocs.mockResolvedValue(clientes());
    await empresaTieneClienteFormal('e1');
    expect(mocks.getDocs.mock.calls[0][0].restricciones).toEqual([{ campo: 'empresaId', operador: '==', valor: 'e1' }]);
  });

  it('es formal si ALGÚN cliente de la empresa tiene el RUT y la Cámara', async () => {
    mocks.getDocs.mockResolvedValue(clientes({ rutArchivo: 'a' }, { rutArchivo: 'https://x/rut', camaraComercioArchivo: 'https://x/cc' }));
    await expect(empresaTieneClienteFormal('e1')).resolves.toBe(true);
  });

  it('un cliente sin los dos documentos, o ningún cliente, no es formal', async () => {
    mocks.getDocs.mockResolvedValue(clientes({ rutArchivo: 'https://x/rut' }, { nombre: 'Ana' }));
    await expect(empresaTieneClienteFormal('e1')).resolves.toBe(false);
    mocks.getDocs.mockResolvedValue(clientes());
    await expect(empresaTieneClienteFormal('e1')).resolves.toBe(false);
  });

  it('sin id de empresa no consulta y dice que no', async () => {
    await expect(empresaTieneClienteFormal('')).resolves.toBe(false);
    expect(mocks.getDocs).not.toHaveBeenCalled();
  });
});

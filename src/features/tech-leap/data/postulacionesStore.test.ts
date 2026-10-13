import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';

const mocks = vi.hoisted(() => ({
  getDocs: vi.fn(),
  useColeccion: vi.fn(),
}));

vi.mock('@/firebase', () => ({ db: {} }));
vi.mock('firebase/firestore', () => ({
  collection: (_db: unknown, coleccion: string) => ({ coleccion }),
  query: (referencia: unknown, ...restricciones: unknown[]) => ({ referencia, restricciones }),
  where: (campo: string, operador: string, valor: unknown) => ({ campo, operador, valor }),
  getDocs: mocks.getDocs,
  writeBatch: vi.fn(),
}));
vi.mock('@/services/firebaseService', () => ({
  addItem: vi.fn(),
  updateItem: vi.fn(),
  deleteItem: vi.fn(),
  convertDoc: (documento: { id: string; data: () => object }) => ({ ...documento.data(), id: documento.id }),
}));
vi.mock('@/services/notificationService', () => ({ crearNotificacion: vi.fn() }));
vi.mock('@/hooks/useColeccionFirestore', () => ({ useColeccionFirestore: mocks.useColeccion }));

import { cargarPostulacionesDeVacante, usePostulacionesTechLeap, usePostulacionesTechLeapConEstado } from './postulacionesStore';

/** Postulación de una vinculación antigua: todavía lleva el documento del candidato (campo legado, G-01). */
const postulacionLegada = {
  id: 'p1', candidatoId: 'c1', candidatoNombre: 'Ana Ruiz', vacanteId: 'v1', vacanteTitulo: 'Dev React', empresaNombre: 'Acme',
  estado: 'En entrevista', candidatoDocumento: '1020304050',
};

describe('lectura de postulaciones sin el documento del candidato (G-01)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getDocs.mockResolvedValue({ docs: [] });
  });

  it('el hook no devuelve el campo legado, pero conserva el resto de la postulación y el estado de carga', () => {
    mocks.useColeccion.mockReturnValue({ datos: [postulacionLegada], cargando: false });

    const { result } = renderHook(() => usePostulacionesTechLeapConEstado());

    expect(result.current.cargando).toBe(false);
    expect(result.current.datos[0]).toMatchObject({ id: 'p1', candidatoId: 'c1', estado: 'En entrevista' });
    expect(result.current.datos[0]).not.toHaveProperty('candidatoDocumento');
    expect(JSON.stringify(result.current.datos)).not.toContain('1020304050');
  });

  it('el hook sin ConEstado tampoco deja pasar el campo legado', () => {
    mocks.useColeccion.mockReturnValue({ datos: [postulacionLegada], cargando: false });

    const { result } = renderHook(() => usePostulacionesTechLeap());

    expect(result.current).toHaveLength(1);
    expect(result.current[0]).not.toHaveProperty('candidatoDocumento');
  });

  it('la lectura de una vacante (cargarPostulacionesDeVacante) tampoco devuelve el campo legado', async () => {
    mocks.getDocs.mockResolvedValue({ docs: [{ id: 'p1', data: () => postulacionLegada }] });

    const postulaciones = await cargarPostulacionesDeVacante('v1');

    expect(mocks.getDocs).toHaveBeenCalledWith({
      referencia: { coleccion: 'tech_leap_postulaciones' },
      restricciones: [{ campo: 'vacanteId', operador: '==', valor: 'v1' }],
    });
    expect(postulaciones).toHaveLength(1);
    expect(postulaciones[0]).toMatchObject({ id: 'p1', candidatoId: 'c1' });
    expect(postulaciones[0]).not.toHaveProperty('candidatoDocumento');
  });
});

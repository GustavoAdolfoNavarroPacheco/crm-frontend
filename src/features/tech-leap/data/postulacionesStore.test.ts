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
  escribirLote: vi.fn(),
  convertDoc: (documento: { id: string; data: () => object }) => ({ ...documento.data(), id: documento.id }),
}));
vi.mock('@/services/notificationService', () => ({ crearNotificacion: vi.fn() }));
vi.mock('@/hooks/useColeccionFirestore', () => ({ useColeccionFirestore: mocks.useColeccion }));

import { escribirLote } from '@/services/firebaseService';
import { actualizarAgendaPostulacionTechLeap, cambiarEstadoPostulacionTechLeap, eliminarPostulacionTechLeap, cargarPostulacionesDeVacante, usePostulacionesTechLeap, usePostulacionesTechLeapConEstado } from './postulacionesStore';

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

describe('cambiarEstadoPostulacionTechLeap: motivo obligatorio en el store (G-08)', () => {
  const postulacion = { ...postulacionLegada, estado: 'Identificado' } as unknown as Parameters<typeof cambiarEstadoPostulacionTechLeap>[0];

  beforeEach(() => vi.mocked(escribirLote).mockReset().mockResolvedValue([]));

  it('cambiar el estado sin un motivo válido lanza y no escribe nada', async () => {
    await expect(cambiarEstadoPostulacionTechLeap(postulacion, 'Preseleccionado', 'ana@x.test')).rejects.toThrow(/mínimo 3 caracteres/);
    await expect(cambiarEstadoPostulacionTechLeap(postulacion, 'Preseleccionado', 'ana@x.test', ' a ')).rejects.toThrow(/motivo/);
    expect(escribirLote).not.toHaveBeenCalled();
  });

  it('con un motivo válido guarda el cambio y lo deja en el historial', async () => {
    await cambiarEstadoPostulacionTechLeap(postulacion, 'Preseleccionado', 'ana@x.test', 'Cumple el perfil');
    expect(escribirLote).toHaveBeenCalledTimes(1);
    const cambios = (vi.mocked(escribirLote).mock.calls[0][0][0] as unknown as { data: { estado: string; historialEstados: { motivo?: string }[] } }).data;
    expect(cambios.estado).toBe('Preseleccionado');
    expect(cambios.historialEstados[0].motivo).toBe('Cumple el perfil');
  });
});

describe('historial de postulaciones (G-05)', () => {
  const postulacion = { ...postulacionLegada, estado: 'En entrevista', fechaEntrevista: '2026-10-20', horaEntrevista: '09:00' } as unknown as Parameters<typeof cambiarEstadoPostulacionTechLeap>[0];

  beforeEach(() => vi.mocked(escribirLote).mockReset().mockResolvedValue([]));

  it('reagendar la entrevista deja un evento por la fecha y otro por la hora, en el mismo lote que el cambio', async () => {
    await actualizarAgendaPostulacionTechLeap(postulacion, { fecha: '2026-10-25', hora: '15:30' }, 'ana@x.test');
    const operaciones = vi.mocked(escribirLote).mock.calls[0][0] as { tipo: string; data: Record<string, unknown> }[];
    expect(operaciones[0].tipo).toBe('actualizar');
    const eventos = operaciones.slice(1).map((o) => o.data);
    expect(eventos).toEqual([
      expect.objectContaining({ entidadTipo: 'Postulacion', entidadId: 'p1', campo: 'fechaEntrevista', valorAnterior: '2026-10-20', valorNuevo: '2026-10-25', responsable: 'ana@x.test' }),
      expect.objectContaining({ campo: 'horaEntrevista', valorAnterior: '09:00', valorNuevo: '15:30' }),
    ]);
  });

  it('reagendar sin cambiar nada no deja eventos', async () => {
    await actualizarAgendaPostulacionTechLeap(postulacion, { fecha: '2026-10-20', hora: '09:00' }, 'ana@x.test');
    expect(vi.mocked(escribirLote).mock.calls[0][0]).toHaveLength(1);
  });

  it('eliminar la postulación deja el evento de borrado en el mismo lote', async () => {
    await eliminarPostulacionTechLeap(postulacion, 'ana@x.test');
    const operaciones = vi.mocked(escribirLote).mock.calls[0][0] as { tipo: string; data?: Record<string, unknown> }[];
    expect(operaciones[0]).toMatchObject({ tipo: 'eliminar', id: 'p1' });
    expect(operaciones[1].data).toMatchObject({ entidadTipo: 'Postulacion', accion: 'Eliminación', valorAnterior: 'Ana Ruiz → Dev React (Acme)', responsable: 'ana@x.test' });
  });
});

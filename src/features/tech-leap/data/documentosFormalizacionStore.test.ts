import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { deleteObject } from 'firebase/storage';
import { escribirLote } from '@/services/firebaseService';

const mocks = vi.hoisted(() => ({ onSnapshot: vi.fn() }));

vi.mock('firebase/firestore', () => ({
  collection: vi.fn(),
  query: vi.fn(),
  where: vi.fn(),
  onSnapshot: mocks.onSnapshot,
  getDocs: vi.fn(),
}));
vi.mock('firebase/storage', () => ({ ref: vi.fn(), uploadBytes: vi.fn(), getDownloadURL: vi.fn(), deleteObject: vi.fn() }));
vi.mock('@/firebase', () => ({ db: {}, storage: {} }));
vi.mock('@/services/firebaseService', () => ({ addItem: vi.fn(), updateItem: vi.fn(), deleteItem: vi.fn(), escribirLote: vi.fn(), convertDoc: vi.fn() }));

import {
  cambiarEstadoDocumentoFormalizacion,
  eliminarDocumentoFormalizacion,
  useDocumentosFormalizacion,
  useDocumentosFormalizacionEnRevision,
  useDocumentosFormalizacionPendientes,
} from './documentosFormalizacionStore';

describe('lecturas de documentos de formalización restringidas', () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it('sin permiso no se suscribe a los documentos de una entidad y devuelve lista vacía', () => {
    const { result } = renderHook(() => useDocumentosFormalizacion('v1', false));

    expect(mocks.onSnapshot).not.toHaveBeenCalled();
    expect(result.current).toEqual([]);
  });

  it('sin permiso no se suscribe a los documentos en revisión', () => {
    const { result } = renderHook(() => useDocumentosFormalizacionEnRevision(false));

    expect(mocks.onSnapshot).not.toHaveBeenCalled();
    expect(result.current).toEqual([]);
  });

  it('sin permiso no se suscribe a los documentos pendientes', () => {
    const { result } = renderHook(() => useDocumentosFormalizacionPendientes(false));

    expect(mocks.onSnapshot).not.toHaveBeenCalled();
    expect(result.current).toEqual([]);
  });

  it('con permiso abre la suscripción de cada lectura', () => {
    renderHook(() => useDocumentosFormalizacion('v1', true));
    renderHook(() => useDocumentosFormalizacionEnRevision(true));
    renderHook(() => useDocumentosFormalizacionPendientes(true));

    expect(mocks.onSnapshot).toHaveBeenCalledTimes(3);
  });

  it('sin entidad no se suscribe aunque tenga permiso', () => {
    renderHook(() => useDocumentosFormalizacion(undefined, true));

    expect(mocks.onSnapshot).not.toHaveBeenCalled();
  });
});

describe('eliminar un documento de formalización (G-03)', () => {
  const documento = {
    id: 'd1',
    tipo: 'Contrato',
    estado: 'Aprobado',
    versiones: [{ url: 'https://ejemplo.test/a.pdf' }, { url: 'https://ejemplo.test/b.pdf' }],
  } as never;

  beforeEach(() => {
    vi.mocked(escribirLote).mockReset().mockResolvedValue([]);
    vi.mocked(deleteObject).mockReset();
  });

  it('borra primero el documento en Firestore y después todas sus versiones en Storage', async () => {
    const orden: string[] = [];
    vi.mocked(escribirLote).mockImplementation(async () => { orden.push('firestore'); return []; });
    vi.mocked(deleteObject).mockImplementation(async () => { orden.push('storage'); });

    await eliminarDocumentoFormalizacion(documento, 'ana@x.test');

    expect(orden).toEqual(['firestore', 'storage', 'storage']);
  });

  it('si Firestore rechaza el borrado, no toca los archivos aprobados', async () => {
    vi.mocked(escribirLote).mockRejectedValue(new Error('permission-denied'));

    await expect(eliminarDocumentoFormalizacion(documento, 'ana@x.test')).rejects.toThrow('permission-denied');
    expect(deleteObject).not.toHaveBeenCalled();
  });
});

describe('historial de documentos de formalización (G-05)', () => {
  const documento = { id: 'd1', tipo: 'Contrato', estado: 'En revisión', versiones: [] } as never;

  beforeEach(() => { vi.mocked(escribirLote).mockReset().mockResolvedValue([]); });

  it('cambiar el estado deja un evento con quién, de qué estado y a cuál, en el MISMO lote que el cambio', async () => {
    await cambiarEstadoDocumentoFormalizacion(documento, 'Aprobado', 'ana@x.test');

    const [operaciones] = vi.mocked(escribirLote).mock.calls[0];
    expect(operaciones).toHaveLength(2);
    expect(operaciones[0]).toMatchObject({ tipo: 'actualizar', coleccion: 'tech_leap_documentos_formalizacion', id: 'd1' });
    expect(operaciones[1]).toMatchObject({
      tipo: 'crear', coleccion: 'tech_leap_historial',
      data: { entidadTipo: 'Documento', entidadId: 'd1', accion: 'Cambio de estado (Contrato)', campo: 'estado', valorAnterior: 'En revisión', valorNuevo: 'Aprobado', responsable: 'ana@x.test' },
    });
  });

  it('si el estado no cambia no deja evento', async () => {
    await cambiarEstadoDocumentoFormalizacion(documento, 'En revisión', 'ana@x.test');
    expect(vi.mocked(escribirLote).mock.calls[0][0]).toHaveLength(1);
  });

  it('eliminar deja el evento de borrado en el mismo lote (quién, cuándo y qué era)', async () => {
    await eliminarDocumentoFormalizacion(documento, 'ana@x.test');
    const [operaciones] = vi.mocked(escribirLote).mock.calls[0];
    expect(operaciones[0]).toMatchObject({ tipo: 'eliminar', id: 'd1' });
    expect(operaciones[1]).toMatchObject({ tipo: 'crear', data: { entidadTipo: 'Documento', accion: 'Eliminación', valorAnterior: 'Contrato (En revisión)', responsable: 'ana@x.test' } });
  });
});

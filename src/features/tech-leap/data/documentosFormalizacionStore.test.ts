import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { deleteObject } from 'firebase/storage';
import { deleteItem } from '@/services/firebaseService';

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
vi.mock('@/services/firebaseService', () => ({ addItem: vi.fn(), updateItem: vi.fn(), deleteItem: vi.fn(), convertDoc: vi.fn() }));

import {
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
    versiones: [{ url: 'https://ejemplo.test/a.pdf' }, { url: 'https://ejemplo.test/b.pdf' }],
  } as never;

  beforeEach(() => {
    vi.mocked(deleteItem).mockReset();
    vi.mocked(deleteObject).mockReset();
  });

  it('borra primero el documento en Firestore y después todas sus versiones en Storage', async () => {
    const orden: string[] = [];
    vi.mocked(deleteItem).mockImplementation(async () => { orden.push('firestore'); });
    vi.mocked(deleteObject).mockImplementation(async () => { orden.push('storage'); });

    await eliminarDocumentoFormalizacion(documento);

    expect(orden).toEqual(['firestore', 'storage', 'storage']);
  });

  it('si Firestore rechaza el borrado, no toca los archivos aprobados', async () => {
    vi.mocked(deleteItem).mockRejectedValue(new Error('permission-denied'));

    await expect(eliminarDocumentoFormalizacion(documento)).rejects.toThrow('permission-denied');
    expect(deleteObject).not.toHaveBeenCalled();
  });
});

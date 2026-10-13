import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';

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

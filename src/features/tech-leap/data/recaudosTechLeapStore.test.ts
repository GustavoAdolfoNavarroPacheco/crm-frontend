import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';

const mocks = vi.hoisted(() => ({ onSnapshot: vi.fn() }));

vi.mock('firebase/firestore', () => ({
  collection: vi.fn(),
  query: vi.fn(),
  where: vi.fn(),
  onSnapshot: mocks.onSnapshot,
  getDocs: vi.fn(),
  writeBatch: vi.fn(),
  doc: vi.fn(),
}));
vi.mock('firebase/storage', () => ({ ref: vi.fn(), uploadBytes: vi.fn(), getDownloadURL: vi.fn(), deleteObject: vi.fn() }));
vi.mock('@/firebase', () => ({ db: {}, storage: {} }));
vi.mock('@/services/firebaseService', () => ({ addItem: vi.fn(), deleteItem: vi.fn(), convertDoc: vi.fn() }));

import { useRecaudosPorFactura, useRecaudosTechLeap } from './recaudosTechLeapStore';

describe('lecturas de recaudos restringidas', () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it('sin permiso no abre el listener de todos los recaudos', () => {
    const { result } = renderHook(() => useRecaudosTechLeap(false));

    expect(mocks.onSnapshot).not.toHaveBeenCalled();
    expect(result.current).toEqual([]);
  });

  it('sin permiso no abre el listener de los recaudos de una factura', () => {
    const { result } = renderHook(() => useRecaudosPorFactura('f1', false));

    expect(mocks.onSnapshot).not.toHaveBeenCalled();
    expect(result.current).toEqual([]);
  });

  it('con permiso abre el listener de los recaudos de una factura', () => {
    renderHook(() => useRecaudosPorFactura('f1', true));

    expect(mocks.onSnapshot).toHaveBeenCalledTimes(1);
  });
});

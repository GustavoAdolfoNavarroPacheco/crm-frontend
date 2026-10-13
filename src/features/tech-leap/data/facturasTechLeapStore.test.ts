import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';

const mocks = vi.hoisted(() => ({ useColeccion: vi.fn(), onSnapshot: vi.fn() }));

vi.mock('firebase/firestore', () => ({
  collection: vi.fn(),
  query: vi.fn(),
  where: vi.fn(),
  onSnapshot: mocks.onSnapshot,
  getDocs: vi.fn(),
}));
vi.mock('@/firebase', () => ({ db: {} }));
vi.mock('@/services/firebaseService', () => ({ addItem: vi.fn(), updateItem: vi.fn(), deleteItem: vi.fn(), convertDoc: vi.fn() }));
vi.mock('@/services/notificationService', () => ({ crearNotificacion: vi.fn() }));
vi.mock('./recaudosTechLeapStore', () => ({ eliminarRecaudosPorFactura: vi.fn() }));
vi.mock('@/hooks/useColeccionFirestore', () => ({ useColeccionFirestore: mocks.useColeccion }));

import { useFacturaPorVinculacion, useFacturasTechLeap } from './facturasTechLeapStore';

describe('lecturas de facturas restringidas', () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it('sin permiso no se suscribe y no expone facturas que hubiera en caché', () => {
    mocks.useColeccion.mockReturnValue({ datos: [{ id: 'f1' }], cargando: false });

    const { result } = renderHook(() => useFacturasTechLeap(false));

    expect(mocks.useColeccion).toHaveBeenCalledWith('tech_leap_facturas', 'createdAt', false);
    expect(result.current).toEqual([]);
  });

  it('con permiso devuelve las facturas del principal', () => {
    mocks.useColeccion.mockReturnValue({ datos: [{ id: 'f1' }], cargando: false });

    const { result } = renderHook(() => useFacturasTechLeap(true));

    expect(result.current).toEqual([{ id: 'f1' }]);
  });

  it('factura por vinculación sin permiso no abre la suscripción', () => {
    const { result } = renderHook(() => useFacturaPorVinculacion('vin-1', false));

    expect(mocks.onSnapshot).not.toHaveBeenCalled();
    expect(result.current).toBeNull();
  });
});

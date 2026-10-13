import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';

const mocks = vi.hoisted(() => ({
  escribirLote: vi.fn(),
  nuevoIdDocumento: vi.fn(),
  updateItem: vi.fn(),
  registrarEvento: vi.fn(),
  cargarPostulaciones: vi.fn(),
  useColeccion: vi.fn(),
  useValores: vi.fn(),
  permisos: { salarioVacante: true },
}));

vi.mock('@/services/firebaseService', () => ({
  subscribeToCollection: vi.fn(),
  escribirLote: mocks.escribirLote,
  nuevoIdDocumento: mocks.nuevoIdDocumento,
  updateItem: mocks.updateItem,
}));
vi.mock('./historialStore', () => ({ registrarEventoHistorial: mocks.registrarEvento }));
vi.mock('./postulacionesStore', () => ({ cargarPostulacionesDeVacante: mocks.cargarPostulaciones }));
vi.mock('@/hooks/useColeccionFirestore', () => ({ useColeccionFirestore: mocks.useColeccion }));
vi.mock('./valoresSensiblesStore', () => ({ useValoresSensibles: mocks.useValores }));
vi.mock('../hooks/usePermisosSensiblesTechLeap', () => ({ usePermisosSensiblesTechLeap: () => mocks.permisos }));

import {
  actualizarVacanteTechLeap,
  crearVacanteTechLeap,
  eliminarVacanteTechLeap,
  useVacantesTechLeap,
} from './vacantesStore';
import type { Vacante } from './vacantesData';
import { valoresComoMapa } from './valoresSensibles';

const PRINCIPAL = 'tech_leap_vacantes';
const SALARIO = 'tech_leap_vacantes_salario';

const vacante = { id: 'v1', titulo: 'Dev React', estado: 'Abierta' } as Vacante;

const operacionesEscritas = () => mocks.escribirLote.mock.calls[0][0];

describe('vacantesStore', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.escribirLote.mockResolvedValue([]);
    mocks.registrarEvento.mockResolvedValue(undefined);
    mocks.permisos.salarioVacante = true;
  });

  it('crear guarda el principal sin salario y el salario en su documento de valores, en un solo lote', async () => {
    mocks.nuevoIdDocumento.mockReturnValue('v-nueva');

    const id = await crearVacanteTechLeap({ titulo: 'Dev React', salarioPresupuesto: 8000000 } as Omit<Vacante, 'id' | 'createdAt'>, 'ana@x.test');

    expect(id).toBe('v-nueva');
    expect(mocks.nuevoIdDocumento).toHaveBeenCalledWith(PRINCIPAL);
    expect(operacionesEscritas()).toEqual([
      { tipo: 'crear', coleccion: PRINCIPAL, id: 'v-nueva', data: expect.objectContaining({ titulo: 'Dev React', createdAt: expect.any(String) }) },
      { tipo: 'fusionar', coleccion: SALARIO, id: 'v-nueva', data: { salarioPresupuesto: 8000000 } },
    ]);
    expect(operacionesEscritas()[0].data).not.toHaveProperty('salarioPresupuesto');
    expect(mocks.registrarEvento).toHaveBeenCalledWith(expect.objectContaining({ entidadTipo: 'Vacante', entidadId: 'v-nueva', accion: 'Creación', responsable: 'ana@x.test' }));
  });

  it('crear sin salario (usuario sin permiso) no escribe el documento de salario', async () => {
    mocks.nuevoIdDocumento.mockReturnValue('v-nueva');

    await crearVacanteTechLeap({ titulo: 'Dev React' } as Omit<Vacante, 'id' | 'createdAt'>, 'ana@x.test');

    expect(operacionesEscritas()).toHaveLength(1);
    expect(operacionesEscritas()[0]).toMatchObject({ tipo: 'crear', coleccion: PRINCIPAL });
  });

  it('actualizar sin cambio de estado separa el salario (null incluido) y no escribe historial', async () => {
    await actualizarVacanteTechLeap(vacante, { titulo: 'Dev React Sr', salarioPresupuesto: null }, 'ana@x.test');

    expect(operacionesEscritas()).toEqual([
      { tipo: 'actualizar', coleccion: PRINCIPAL, id: 'v1', data: { titulo: 'Dev React Sr', updatedAt: expect.any(String) } },
      { tipo: 'fusionar', coleccion: SALARIO, id: 'v1', data: { salarioPresupuesto: null } },
    ]);
    expect(mocks.registrarEvento).not.toHaveBeenCalled();
  });

  it('actualizar sin salario en los cambios no toca el documento de salario', async () => {
    await actualizarVacanteTechLeap(vacante, { titulo: 'Dev React Sr' }, 'ana@x.test');

    expect(operacionesEscritas()).toHaveLength(1);
    expect(operacionesEscritas()[0]).toMatchObject({ tipo: 'actualizar', coleccion: PRINCIPAL, id: 'v1' });
  });

  it('cambiar de estado registra el valor anterior, el nuevo y el motivo', async () => {
    await actualizarVacanteTechLeap(vacante, { estado: 'Pausada' }, 'ana@x.test', '  Cliente congeló el proceso  ');

    expect(mocks.escribirLote).toHaveBeenCalledTimes(1);
    expect(mocks.registrarEvento).toHaveBeenCalledWith(expect.objectContaining({
      accion: 'Cambio de estado', valorAnterior: 'Abierta', valorNuevo: 'Pausada', motivo: 'Cliente congeló el proceso',
    }));
  });

  it('«Cubierta» sin candidato seleccionado ni vinculado se rechaza y no escribe nada', async () => {
    mocks.cargarPostulaciones.mockResolvedValue([]);

    await expect(actualizarVacanteTechLeap(vacante, { estado: 'Cubierta' }, 'ana@x.test', 'ok')).rejects.toBeTruthy();
    expect(mocks.escribirLote).not.toHaveBeenCalled();
    expect(mocks.registrarEvento).not.toHaveBeenCalled();
  });

  it('eliminar borra el principal y su documento de salario en el mismo lote', async () => {
    await eliminarVacanteTechLeap('v1');

    expect(mocks.escribirLote).toHaveBeenCalledWith([
      { tipo: 'eliminar', coleccion: PRINCIPAL, id: 'v1' },
      { tipo: 'eliminar', coleccion: SALARIO, id: 'v1' },
    ]);
  });
});

describe('useVacantesTechLeap', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.permisos.salarioVacante = true;
    mocks.useValores.mockImplementation((_coleccion: string, habilitada: boolean) =>
      (habilitada ? valoresComoMapa([{ id: 'v1', salarioPresupuesto: 8000000 }]) : null));
  });

  it('con permiso superpone el salario de su documento de valores', () => {
    mocks.useColeccion.mockReturnValue({ datos: [{ id: 'v1', titulo: 'Dev React' }], cargando: false });

    const { result } = renderHook(() => useVacantesTechLeap());

    expect(result.current).toEqual([{ id: 'v1', titulo: 'Dev React', salarioPresupuesto: 8000000 }]);
    expect(mocks.useValores).toHaveBeenCalledWith(SALARIO, true);
  });

  it('sin permiso no muestra salarioPresupuesto, aunque el principal aún lo conserve (dato legado)', () => {
    mocks.permisos.salarioVacante = false;
    mocks.useColeccion.mockReturnValue({ datos: [{ id: 'v1', titulo: 'Dev React', salarioPresupuesto: 8000000 }], cargando: false });

    const { result } = renderHook(() => useVacantesTechLeap());

    expect(result.current[0]).not.toHaveProperty('salarioPresupuesto');
    expect(mocks.useValores).toHaveBeenCalledWith(SALARIO, false);
  });

  it('con enabled en false no se suscribe ni al principal ni al salario', () => {
    mocks.useColeccion.mockReturnValue({ datos: [], cargando: false });

    renderHook(() => useVacantesTechLeap(false));

    expect(mocks.useColeccion).toHaveBeenCalledWith(PRINCIPAL, 'createdAt', false);
    expect(mocks.useValores).toHaveBeenCalledWith(SALARIO, false);
  });
});

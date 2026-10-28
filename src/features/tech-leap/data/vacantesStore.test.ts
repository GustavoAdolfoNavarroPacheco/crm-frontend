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

    // Los dos primeros son el cambio; después vienen los eventos de auditoría por campo (G-05), en el mismo lote.
    expect(operacionesEscritas().slice(0, 2)).toEqual([
      { tipo: 'actualizar', coleccion: PRINCIPAL, id: 'v1', data: { titulo: 'Dev React Sr', updatedAt: expect.any(String) } },
      { tipo: 'fusionar', coleccion: SALARIO, id: 'v1', data: { salarioPresupuesto: null } },
    ]);
    expect(mocks.registrarEvento).not.toHaveBeenCalled();
  });

  it('actualizar sin salario en los cambios no toca el documento de salario', async () => {
    await actualizarVacanteTechLeap(vacante, { cantidadVacantes: undefined, observaciones: 'x' } as Partial<Vacante>, 'ana@x.test');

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

  it('cambiar el estado sin un motivo válido lanza y no escribe nada; editar otros datos no lo exige (G-08)', async () => {
    await expect(actualizarVacanteTechLeap(vacante, { estado: 'Pausada' }, 'ana@x.test')).rejects.toThrow(/mínimo 3 caracteres/);
    await expect(actualizarVacanteTechLeap(vacante, { estado: 'Pausada' }, 'ana@x.test', 'a')).rejects.toThrow(/motivo/);
    expect(mocks.escribirLote).not.toHaveBeenCalled();
    expect(mocks.registrarEvento).not.toHaveBeenCalled();
    await actualizarVacanteTechLeap(vacante, { titulo: 'Otro título' }, 'ana@x.test');
    expect(mocks.escribirLote).toHaveBeenCalledTimes(1);
  });

  it('«Cubierta» sin candidato seleccionado ni vinculado se rechaza y no escribe nada', async () => {
    mocks.cargarPostulaciones.mockResolvedValue([]);

    await expect(actualizarVacanteTechLeap(vacante, { estado: 'Cubierta' }, 'ana@x.test', 'Se cubrió')).rejects.toBeTruthy();
    expect(mocks.escribirLote).not.toHaveBeenCalled();
    expect(mocks.registrarEvento).not.toHaveBeenCalled();
  });

  it('eliminar borra el principal y su documento de salario en el mismo lote', async () => {
    await eliminarVacanteTechLeap({ ...vacante, empresaNombre: 'Acme' }, 'ana@x.test');

    expect(mocks.escribirLote).toHaveBeenCalledWith([
      { tipo: 'eliminar', coleccion: PRINCIPAL, id: 'v1' },
      { tipo: 'eliminar', coleccion: SALARIO, id: 'v1' },
      { tipo: 'crear', coleccion: 'tech_leap_historial', data: { entidadTipo: 'Vacante', entidadId: 'v1', accion: 'Eliminación', valorAnterior: 'Dev React (Acme)', responsable: 'ana@x.test' } },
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

describe('auditoría por campo de la vacante (G-05)', () => {
  beforeEach(() => { vi.clearAllMocks(); mocks.escribirLote.mockResolvedValue([]); });

  it('cambiar el título, el responsable o la cantidad deja un evento por campo, en el MISMO lote; el salario, sin cifras', async () => {
    await actualizarVacanteTechLeap(
      { ...vacante, responsable: 'a@x.test', cantidadVacantes: 1 } as Vacante,
      { titulo: 'Dev React Sr', responsable: 'b@x.test', cantidadVacantes: 3, salarioPresupuesto: 9000000 },
      'ana@x.test',
    );
    const eventos = operacionesEscritas().filter((o: { coleccion: string }) => o.coleccion === 'tech_leap_historial');
    expect(eventos.map((e: { data: { campo: string } }) => e.data.campo)).toEqual(['titulo', 'responsable', 'cantidadVacantes', 'salarioPresupuesto']);
    expect(eventos[0].data).toMatchObject({ entidadTipo: 'Vacante', valorAnterior: 'Dev React', valorNuevo: 'Dev React Sr', responsable: 'ana@x.test' });
    expect(eventos[3].data).toMatchObject({ valorAnterior: '(valor restringido)', valorNuevo: '(valor restringido)' });
    expect(JSON.stringify(eventos)).not.toContain('9000000');
  });
});

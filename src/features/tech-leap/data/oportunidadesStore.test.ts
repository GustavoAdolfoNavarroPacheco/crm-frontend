import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';

const mocks = vi.hoisted(() => ({
  escribirLote: vi.fn(),
  nuevoIdDocumento: vi.fn(),
  updateItem: vi.fn(),
  registrarEvento: vi.fn(),
  crearTarea: vi.fn(),
  crearNotificacion: vi.fn(),
  descargarCSV: vi.fn(),
  useColeccion: vi.fn(),
  useValores: vi.fn(),
  permisos: { valoresComerciales: true },
}));

vi.mock('@/services/firebaseService', () => ({
  subscribeToCollection: vi.fn(),
  escribirLote: mocks.escribirLote,
  nuevoIdDocumento: mocks.nuevoIdDocumento,
  updateItem: mocks.updateItem,
}));
vi.mock('@/services/notificationService', () => ({ crearNotificacion: mocks.crearNotificacion }));
vi.mock('./historialStore', () => ({ registrarEventoHistorial: mocks.registrarEvento }));
vi.mock('./tareasTechLeapStore', () => ({ crearTareaTechLeap: mocks.crearTarea }));
vi.mock('./csvUtils', async (importOriginal) => {
  const real = await importOriginal<typeof import('./csvUtils')>();
  return { ...real, descargarCSV: mocks.descargarCSV };
});
vi.mock('@/hooks/useColeccionFirestore', () => ({ useColeccionFirestore: mocks.useColeccion }));
vi.mock('./valoresSensiblesStore', () => ({ useValoresSensibles: mocks.useValores }));
vi.mock('../hooks/usePermisosSensiblesTechLeap', () => ({ usePermisosSensiblesTechLeap: () => mocks.permisos }));

import {
  actualizarOportunidadTechLeap,
  cambiarEtapaOportunidadTechLeap,
  crearOportunidadTechLeap,
  eliminarOportunidadTechLeap,
  exportarOportunidadesTechLeapCSV,
  useOportunidadesTechLeap,
} from './oportunidadesStore';
import type { NuevaOportunidadTechLeap, OportunidadTechLeap } from './oportunidadesData';
import { valoresComoMapa } from './valoresSensibles';

const PRINCIPAL = 'tech_leap_oportunidades';
const VALORES = 'tech_leap_oportunidades_valores';

const datosNuevos = (extra: Partial<NuevaOportunidadTechLeap> = {}): NuevaOportunidadTechLeap => ({
  nombre: 'Proyecto Alfa',
  empresaId: 'e1',
  empresaNombre: 'Acme',
  contactoNombre: 'Ana Ruiz',
  contactoEmail: 'ana@acme.test',
  responsable: 'ana@x.test',
  modalidad: 'Staffing',
  etapa: 'Identificada',
  fechaEstimadaCierre: '2026-12-01',
  ...extra,
});

const oportunidad = (extra: Partial<OportunidadTechLeap> = {}) =>
  ({ id: 'op-1', nombre: 'Alfa', empresaNombre: 'Acme', etapa: 'Identificada', responsable: 'ana@x.test', checklist: [], bitacora: [], ...extra }) as OportunidadTechLeap;

/** Operaciones del primer lote escrito. */
const operacionesEscritas = () => mocks.escribirLote.mock.calls[0][0];

describe('crearOportunidadTechLeap', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.escribirLote.mockResolvedValue([]);
    mocks.nuevoIdDocumento.mockReturnValue('op-1');
    mocks.registrarEvento.mockResolvedValue(undefined);
    mocks.crearTarea.mockResolvedValue(undefined);
  });

  it('crea el principal sin valorEstimado y guarda el valor en su documento de valores, en un solo lote', async () => {
    const id = await crearOportunidadTechLeap(datosNuevos({ valorEstimado: 5000000 }), 'lider@x.test');

    expect(id).toBe('op-1');
    expect(mocks.nuevoIdDocumento).toHaveBeenCalledWith(PRINCIPAL);
    expect(mocks.escribirLote).toHaveBeenCalledTimes(1);
    const operaciones = operacionesEscritas();
    expect(operaciones).toEqual([
      { tipo: 'crear', coleccion: PRINCIPAL, id: 'op-1', data: expect.objectContaining({ nombre: 'Proyecto Alfa' }) },
      { tipo: 'fusionar', coleccion: VALORES, id: 'op-1', data: { valorEstimado: 5000000 } },
    ]);
    expect(operaciones[0].data).not.toHaveProperty('valorEstimado');
    expect(mocks.registrarEvento).toHaveBeenCalledWith(expect.objectContaining({ entidadId: 'op-1', accion: 'Creación' }));
  });

  it('sin valor (usuario sin permiso) no escribe el documento de valores', async () => {
    await crearOportunidadTechLeap(datosNuevos({ valorEstimado: undefined }), 'lider@x.test');

    expect(operacionesEscritas()).toHaveLength(1);
    expect(operacionesEscritas()[0]).toMatchObject({ tipo: 'crear', coleccion: PRINCIPAL });
  });
});

describe('actualizarOportunidadTechLeap', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.escribirLote.mockResolvedValue([]);
  });

  it('separa valorEstimado al documento de valores y el resto va al principal, en un solo lote', async () => {
    await actualizarOportunidadTechLeap(oportunidad(), { nombre: 'Nuevo nombre', valorEstimado: 900 }, 'ana@x.test');

    expect(operacionesEscritas().slice(0, 2)).toEqual([
      { tipo: 'actualizar', coleccion: PRINCIPAL, id: 'op-1', data: { nombre: 'Nuevo nombre', updatedAt: expect.any(String) } },
      { tipo: 'fusionar', coleccion: VALORES, id: 'op-1', data: { valorEstimado: 900 } },
    ]);
    expect(operacionesEscritas()[0].data).not.toHaveProperty('valorEstimado');
  });

  it('sin valorEstimado en los cambios no toca el documento de valores', async () => {
    await actualizarOportunidadTechLeap(oportunidad(), { nombre: 'Solo nombre' }, 'ana@x.test');

    expect(operacionesEscritas()).toHaveLength(1);
    expect(operacionesEscritas()[0]).toMatchObject({ tipo: 'actualizar', coleccion: PRINCIPAL, id: 'op-1' });
  });
});

describe('eliminarOportunidadTechLeap', () => {
  beforeEach(() => { vi.clearAllMocks(); mocks.escribirLote.mockResolvedValue([]); });

  it('borra el principal y su documento de valores en el mismo lote', async () => {
    await eliminarOportunidadTechLeap(oportunidad({ nombre: 'Portal', empresaNombre: 'Acme' }), 'ana@x.test');

    expect(mocks.escribirLote).toHaveBeenCalledWith([
      { tipo: 'eliminar', coleccion: PRINCIPAL, id: 'op-1' },
      { tipo: 'eliminar', coleccion: VALORES, id: 'op-1' },
      { tipo: 'crear', coleccion: 'tech_leap_historial', data: { entidadTipo: 'Oportunidad', entidadId: 'op-1', accion: 'Eliminación', valorAnterior: 'Portal (Acme)', responsable: 'ana@x.test' } },
    ]);
  });
});

describe('cambiarEtapaOportunidadTechLeap', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.updateItem.mockResolvedValue(undefined);
    mocks.registrarEvento.mockResolvedValue(undefined);
    mocks.crearTarea.mockResolvedValue(undefined);
  });

  it('cambiar de etapa solo actualiza el principal y no escribe valores', async () => {
    await cambiarEtapaOportunidadTechLeap(oportunidad(), 'En gestión', 'ana@x.test', 'Se contactó al cliente');

    expect(mocks.escribirLote).not.toHaveBeenCalled();
    expect(mocks.updateItem).toHaveBeenCalledTimes(1);
    const [coleccion, id, payload] = mocks.updateItem.mock.calls[0];
    expect([coleccion, id]).toEqual([PRINCIPAL, 'op-1']);
    expect(payload).toMatchObject({ etapa: 'En gestión' });
    expect(payload).not.toHaveProperty('valorEstimado');
  });

  it('cambiar de etapa sin un motivo válido lanza y no escribe nada (G-08)', async () => {
    await expect(cambiarEtapaOportunidadTechLeap(oportunidad(), 'En gestión', 'ana@x.test')).rejects.toThrow(/mínimo 3 caracteres/);
    await expect(cambiarEtapaOportunidadTechLeap(oportunidad(), 'En gestión', 'ana@x.test', ' a ')).rejects.toThrow(/motivo/);
    expect(mocks.updateItem).not.toHaveBeenCalled();
    expect(mocks.registrarEvento).not.toHaveBeenCalled();
  });

  it('si la etapa no cambia (p. ej. solo se completa el motivo de pérdida), no exige motivo', async () => {
    const actual = oportunidad();
    await cambiarEtapaOportunidadTechLeap(actual, actual.etapa, 'ana@x.test');
    expect(mocks.updateItem).toHaveBeenCalledTimes(1);
  });
});

describe('useOportunidadesTechLeap', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.permisos.valoresComerciales = true;
    mocks.useValores.mockImplementation((_coleccion: string, habilitada: boolean) =>
      (habilitada ? valoresComoMapa([{ id: 'op-1', valorEstimado: 5000000 }]) : null));
  });

  it('con permiso superpone el valor estimado de su documento de valores', () => {
    mocks.useColeccion.mockReturnValue({ datos: [{ id: 'op-1', nombre: 'Alfa' }], cargando: false });

    const { result } = renderHook(() => useOportunidadesTechLeap());

    expect(result.current).toEqual([{ id: 'op-1', nombre: 'Alfa', valorEstimado: 5000000 }]);
    expect(mocks.useValores).toHaveBeenCalledWith(VALORES, true);
  });

  it('sin permiso no muestra valorEstimado, aunque el principal aún lo conserve (dato legado)', () => {
    mocks.permisos.valoresComerciales = false;
    mocks.useColeccion.mockReturnValue({ datos: [{ id: 'op-1', nombre: 'Alfa', valorEstimado: 5000000 }], cargando: false });

    const { result } = renderHook(() => useOportunidadesTechLeap());

    expect(result.current).toEqual([{ id: 'op-1', nombre: 'Alfa' }]);
    expect(result.current[0]).not.toHaveProperty('valorEstimado');
    expect(mocks.useValores).toHaveBeenCalledWith(VALORES, false);
  });

  it('con enabled en false no se suscribe ni al principal ni a los valores', () => {
    mocks.useColeccion.mockReturnValue({ datos: [], cargando: false });

    renderHook(() => useOportunidadesTechLeap(false));

    expect(mocks.useColeccion).toHaveBeenCalledWith(PRINCIPAL, 'createdAt', false);
    expect(mocks.useValores).toHaveBeenCalledWith(VALORES, false);
  });
});

describe('exportarOportunidadesTechLeapCSV', () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it('solo incluye la columna de valor para quien puede ver valores comerciales', () => {
    exportarOportunidadesTechLeapCSV([oportunidad({ valorEstimado: 5000000 })], false);
    const [, cabeceras, filas] = mocks.descargarCSV.mock.calls[0];
    expect(cabeceras).not.toContain('Valor (COP)');
    expect(filas[0]).not.toContain('5000000');

    exportarOportunidadesTechLeapCSV([oportunidad({ valorEstimado: 5000000 })], true);
    const [, cabecerasConValor, filasConValor] = mocks.descargarCSV.mock.calls[1];
    expect(cabecerasConValor).toContain('Valor (COP)');
    expect(filasConValor[0]).toContain('5000000');
  });
});

describe('auditoría por campo de la oportunidad (G-05)', () => {
  beforeEach(() => { vi.clearAllMocks(); mocks.escribirLote.mockResolvedValue([]); });

  it('un cambio de modalidad, responsable u observaciones deja un evento por campo, en el MISMO lote', async () => {
    await actualizarOportunidadTechLeap(
      oportunidad({ modalidad: 'Staffing' as never, responsable: 'a@x.test', observaciones: 'Antes' }),
      { modalidad: 'Headhunting' as never, responsable: 'b@x.test', observaciones: 'Después' },
      'ana@x.test',
    );
    const eventos = operacionesEscritas().filter((o: { coleccion: string }) => o.coleccion === 'tech_leap_historial');
    expect(eventos.map((e: { data: { campo: string } }) => e.data.campo)).toEqual(['modalidad', 'responsable', 'observaciones']);
    expect(eventos[1].data).toMatchObject({ entidadTipo: 'Oportunidad', entidadId: 'op-1', valorAnterior: 'a@x.test', valorNuevo: 'b@x.test', responsable: 'ana@x.test' });
  });

  it('el valor estimado deja el evento SIN copiar las cifras (el historial lo lee todo el área)', async () => {
    await actualizarOportunidadTechLeap(oportunidad({ valorEstimado: 1000 }), { valorEstimado: 5000000 }, 'ana@x.test');
    const evento = operacionesEscritas().find((o: { coleccion: string }) => o.coleccion === 'tech_leap_historial');
    expect(evento.data).toMatchObject({ campo: 'valorEstimado', valorAnterior: '(valor restringido)', valorNuevo: '(valor restringido)' });
    expect(JSON.stringify(evento)).not.toContain('5000000');
  });

  it('si el valor no cambió, no hay evento', async () => {
    await actualizarOportunidadTechLeap(oportunidad({ modalidad: 'Staffing' as never }), { modalidad: 'Staffing' as never }, 'ana@x.test');
    expect(operacionesEscritas().some((o: { coleccion: string }) => o.coleccion === 'tech_leap_historial')).toBe(false);
  });
});

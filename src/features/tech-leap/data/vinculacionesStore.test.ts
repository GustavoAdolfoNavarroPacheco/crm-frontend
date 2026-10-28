import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';

const mocks = vi.hoisted(() => ({
  escribirLote: vi.fn(),
  nuevoIdDocumento: vi.fn(),
  crearNotificacion: vi.fn(),
  cargarDocumentos: vi.fn(),
  tieneCliente: vi.fn(),
  crearFactura: vi.fn(),
  eliminarFactura: vi.fn(),
  descargarCSV: vi.fn(),
  useColeccion: vi.fn(),
  useValores: vi.fn(),
  permisos: { valoresVinculacion: true },
}));

vi.mock('@/services/firebaseService', () => ({
  subscribeToCollection: vi.fn(),
  escribirLote: mocks.escribirLote,
  nuevoIdDocumento: mocks.nuevoIdDocumento,
}));
vi.mock('@/services/notificationService', () => ({ crearNotificacion: mocks.crearNotificacion }));
vi.mock('./documentosFormalizacionStore', () => ({ cargarDocumentosDeEntidad: mocks.cargarDocumentos }));
vi.mock('./clienteFormalStore', () => ({ empresaTieneClienteFormal: mocks.tieneCliente }));
vi.mock('./facturasTechLeapStore', () => ({
  crearFacturaDesdeVinculacionTechLeap: mocks.crearFactura,
  eliminarFacturaDeVinculacion: mocks.eliminarFactura,
}));
vi.mock('./csvUtils', async (importOriginal) => {
  const real = await importOriginal<typeof import('./csvUtils')>();
  return { ...real, descargarCSV: mocks.descargarCSV };
});
vi.mock('@/hooks/useColeccionFirestore', () => ({ useColeccionFirestore: mocks.useColeccion }));
vi.mock('./valoresSensiblesStore', () => ({ useValoresSensibles: mocks.useValores }));
vi.mock('../hooks/usePermisosSensiblesTechLeap', () => ({ usePermisosSensiblesTechLeap: () => mocks.permisos }));

import {
  actualizarVinculacionTechLeap,
  cambiarEstadoVinculacionTechLeap,
  crearVinculacionTechLeap,
  eliminarVinculacionTechLeap,
  exportarVinculacionesTechLeapCSV,
  useVinculacionesTechLeap,
} from './vinculacionesStore';
import type { Vinculacion } from './vinculacionesData';
import { valoresComoMapa } from './valoresSensibles';

const PRINCIPAL = 'tech_leap_vinculaciones';
const VALORES = 'tech_leap_vinculaciones_valores';

const vinculacion = (extra: Partial<Vinculacion> = {}): Vinculacion => ({
  id: 'vin-1',
  empresaId: 'e1',
  empresaNombre: 'Acme',
  oportunidadId: 'op-1',
  vacanteId: 'v1',
  vacanteTitulo: 'Dev React',
  postulacionId: 'p1',
  candidatoId: 'c1',
  candidatoNombre: 'Ana Ruiz',
  modalidad: 'Talent Pool',
  estado: 'Pendiente de documentos',
  historialEstados: [],
  createdAt: '2026-09-01T10:00:00.000Z',
  ...extra,
});

const operacionesEscritas = () => mocks.escribirLote.mock.calls[0][0];

describe('crearVinculacionTechLeap', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.escribirLote.mockResolvedValue([]);
    mocks.nuevoIdDocumento.mockReturnValue('vin-nueva');
  });

  it('crea el principal sin condiciones económicas y las guarda en su documento de valores, en un solo lote', async () => {
    const id = await crearVinculacionTechLeap({
      empresaId: 'e1', empresaNombre: 'Acme', oportunidadId: 'op-1', vacanteId: 'v1', vacanteTitulo: 'Dev React',
      postulacionId: 'p1', candidatoId: 'c1', candidatoNombre: 'Ana Ruiz', modalidad: 'Staffing',
      valorAcordado: 1500000, periodicidadFacturacion: 'Mensual', fechaInicioFacturacion: '2026-10-01',
    }, 'ana@x.test');

    expect(id).toBe('vin-nueva');
    expect(mocks.nuevoIdDocumento).toHaveBeenCalledWith(PRINCIPAL);
    expect(operacionesEscritas()).toEqual([
      { tipo: 'crear', coleccion: PRINCIPAL, id: 'vin-nueva', data: expect.objectContaining({ candidatoNombre: 'Ana Ruiz', estado: 'Pendiente de documentos' }) },
      {
        tipo: 'fusionar', coleccion: VALORES, id: 'vin-nueva',
        data: { valorAcordado: 1500000, periodicidadFacturacion: 'Mensual', fechaInicioFacturacion: '2026-10-01' },
      },
    ]);
    expect(operacionesEscritas()[0].data).not.toHaveProperty('valorAcordado');
    expect(operacionesEscritas()[0].data).not.toHaveProperty('periodicidadFacturacion');
    expect(operacionesEscritas()[0].data).not.toHaveProperty('fechaInicioFacturacion');
  });

  it('sin condiciones económicas (usuario sin permiso) solo escribe el principal', async () => {
    await crearVinculacionTechLeap({
      empresaId: 'e1', empresaNombre: 'Acme', oportunidadId: 'op-1', vacanteId: 'v1', vacanteTitulo: 'Dev React',
      postulacionId: 'p1', candidatoId: 'c1', candidatoNombre: 'Ana Ruiz', modalidad: 'Talent Pool',
    }, 'ana@x.test');

    expect(operacionesEscritas()).toHaveLength(1);
    expect(operacionesEscritas()[0]).toMatchObject({ tipo: 'crear', coleccion: PRINCIPAL });
  });
});

describe('actualizarVinculacionTechLeap', () => {
  beforeEach(() => { vi.clearAllMocks(); mocks.escribirLote.mockResolvedValue([]); });

  it('separa las condiciones económicas al documento de valores y el resto al principal, en un solo lote', async () => {
    await actualizarVinculacionTechLeap(vinculacion(), { observaciones: 'Revisar', valorAcordado: 2000000 }, 'ana@x.test');

    expect(operacionesEscritas().slice(0, 2)).toEqual([
      { tipo: 'actualizar', coleccion: PRINCIPAL, id: 'vin-1', data: { observaciones: 'Revisar', updatedAt: expect.any(String) } },
      { tipo: 'fusionar', coleccion: VALORES, id: 'vin-1', data: { valorAcordado: 2000000 } },
    ]);
    expect(operacionesEscritas()[0].data).not.toHaveProperty('valorAcordado');
  });
});

describe('cambiarEstadoVinculacionTechLeap', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.escribirLote.mockResolvedValue([]);
    mocks.cargarDocumentos.mockResolvedValue([]);
    mocks.crearNotificacion.mockResolvedValue(undefined);
    mocks.crearFactura.mockResolvedValue(undefined);
    mocks.tieneCliente.mockResolvedValue(true);
  });

  it('cambiar de estado sin condiciones económicas solo actualiza el principal y no escribe valores', async () => {
    await cambiarEstadoVinculacionTechLeap(vinculacion(), 'En validación', 'ana@x.test', 'Documentos en revisión');

    expect(mocks.escribirLote).toHaveBeenCalledTimes(1);
    expect(operacionesEscritas()).toHaveLength(1);
    expect(operacionesEscritas()[0]).toMatchObject({
      tipo: 'actualizar', coleccion: PRINCIPAL, id: 'vin-1', data: expect.objectContaining({ estado: 'En validación' }),
    });
    expect(operacionesEscritas()[0].data).not.toHaveProperty('valorAcordado');
  });

  it('con condiciones económicas en extraUpdates las separa del estado en el mismo lote', async () => {
    await cambiarEstadoVinculacionTechLeap(vinculacion(), 'En seguimiento', 'ana@x.test', 'Inició el seguimiento', { observaciones: 'Ok', valorAcordado: 1000 });

    expect(operacionesEscritas().slice(0, 2)).toEqual([
      { tipo: 'actualizar', coleccion: PRINCIPAL, id: 'vin-1', data: expect.objectContaining({ observaciones: 'Ok', estado: 'En seguimiento' }) },
      { tipo: 'fusionar', coleccion: VALORES, id: 'vin-1', data: { valorAcordado: 1000 } },
    ]);
    expect(operacionesEscritas()[0].data).not.toHaveProperty('valorAcordado');
  });

  it('al pasar a Vinculado genera la factura con los datos combinados del cambio', async () => {
    mocks.cargarDocumentos.mockResolvedValue([{ estado: 'Aprobado' }]);

    await cambiarEstadoVinculacionTechLeap(vinculacion(), 'Vinculado', 'ana@x.test', 'Firmó el contrato', { clienteId: 'cli-1' });

    expect(mocks.crearFactura).toHaveBeenCalledWith(expect.objectContaining({ id: 'vin-1', estado: 'Vinculado', clienteId: 'cli-1' }), 'ana@x.test');
  });

  it('cambiar de estado sin un motivo válido lanza y no escribe nada (G-08)', async () => {
    await expect(cambiarEstadoVinculacionTechLeap(vinculacion(), 'En validación', 'ana@x.test')).rejects.toThrow(/mínimo 3 caracteres/);
    await expect(cambiarEstadoVinculacionTechLeap(vinculacion(), 'En validación', 'ana@x.test', ' a ')).rejects.toThrow(/motivo/);
    expect(mocks.escribirLote).not.toHaveBeenCalled();
  });

  it('guardar otros datos sin cambiar de estado no exige motivo', async () => {
    const actual = vinculacion();
    await cambiarEstadoVinculacionTechLeap(actual, actual.estado, 'ana@x.test', undefined, { observaciones: 'Nota' });
    expect(mocks.escribirLote).toHaveBeenCalledTimes(1);
  });

  describe('«Listo para vinculación» y el Cliente formal (G-08)', () => {
    const sena = () => vinculacion({ modalidad: 'Talent Pool' as Vinculacion['modalidad'] });

    beforeEach(() => mocks.cargarDocumentos.mockResolvedValue([{ estado: 'Aprobado', tipo: 'Contrato' }]));

    it('sin Cliente formal en la empresa se rechaza y no escribe nada', async () => {
      mocks.tieneCliente.mockResolvedValue(false);
      await expect(cambiarEstadoVinculacionTechLeap(sena(), 'Listo para vinculación', 'ana@x.test', 'Documentos listos')).rejects.toThrow(/Cliente formal/);
      expect(mocks.escribirLote).not.toHaveBeenCalled();
    });

    it('ni siquiera la excepción de Líderes (omitirRequisitos) permite saltarse el Cliente formal', async () => {
      mocks.tieneCliente.mockResolvedValue(false);
      await expect(cambiarEstadoVinculacionTechLeap(sena(), 'Listo para vinculación', 'ana@x.test', 'Documentos listos', undefined, { omitirRequisitos: true })).rejects.toThrow(/Cliente formal/);
      expect(mocks.escribirLote).not.toHaveBeenCalled();
    });

    it('con Cliente formal avanza, y la consulta se hace con la empresa de la vinculación', async () => {
      await cambiarEstadoVinculacionTechLeap(sena(), 'Listo para vinculación', 'ana@x.test', 'Documentos listos');
      expect(mocks.tieneCliente).toHaveBeenCalledWith(sena().empresaId);
      expect(mocks.escribirLote).toHaveBeenCalledTimes(1);
    });

    it('en los demás estados no consulta el Cliente', async () => {
      await cambiarEstadoVinculacionTechLeap(vinculacion(), 'En validación', 'ana@x.test', 'Documentos en revisión');
      expect(mocks.tieneCliente).not.toHaveBeenCalled();
    });
  });
});

describe('eliminarVinculacionTechLeap', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.escribirLote.mockResolvedValue([]);
    mocks.eliminarFactura.mockResolvedValue(undefined);
  });

  it('elimina la factura y, en el mismo lote, el principal y sus condiciones económicas', async () => {
    await eliminarVinculacionTechLeap(vinculacion({ candidatoNombre: 'Ana Ruiz', vacanteTitulo: 'Dev React', empresaNombre: 'Acme' }), 'ana@x.test');

    expect(mocks.eliminarFactura).toHaveBeenCalledWith('vin-1');
    expect(mocks.escribirLote).toHaveBeenCalledWith([
      { tipo: 'eliminar', coleccion: PRINCIPAL, id: 'vin-1' },
      { tipo: 'eliminar', coleccion: VALORES, id: 'vin-1' },
      { tipo: 'crear', coleccion: 'tech_leap_historial', data: { entidadTipo: 'Vinculacion', entidadId: 'vin-1', accion: 'Eliminación', valorAnterior: 'Ana Ruiz · Dev React (Acme)', responsable: 'ana@x.test' } },
    ]);
  });
});

describe('useVinculacionesTechLeap', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.permisos.valoresVinculacion = true;
    mocks.useValores.mockImplementation((_coleccion: string, habilitada: boolean) =>
      (habilitada ? valoresComoMapa([{ id: 'vin-1', valorAcordado: 1000 }]) : null));
  });

  it('con permiso superpone las condiciones económicas de su documento de valores', () => {
    mocks.useColeccion.mockReturnValue({ datos: [vinculacion()], cargando: false });

    const { result } = renderHook(() => useVinculacionesTechLeap());

    expect(result.current[0]).toMatchObject({ id: 'vin-1', valorAcordado: 1000 });
    expect(mocks.useValores).toHaveBeenCalledWith(VALORES, true);
  });

  it('sin permiso no muestra condiciones económicas, aunque el principal aún las conserve (dato legado)', () => {
    mocks.permisos.valoresVinculacion = false;
    mocks.useColeccion.mockReturnValue({
      datos: [vinculacion({ valorAcordado: 1000, periodicidadFacturacion: 'Mensual', fechaInicioFacturacion: '2026-10-01' })],
      cargando: false,
    });

    const { result } = renderHook(() => useVinculacionesTechLeap());

    expect(result.current[0]).not.toHaveProperty('valorAcordado');
    expect(result.current[0]).not.toHaveProperty('periodicidadFacturacion');
    expect(result.current[0]).not.toHaveProperty('fechaInicioFacturacion');
    expect(mocks.useValores).toHaveBeenCalledWith(VALORES, false);
  });

  it('con enabled en false no se suscribe ni al principal ni a las condiciones', () => {
    mocks.useColeccion.mockReturnValue({ datos: [], cargando: false });

    renderHook(() => useVinculacionesTechLeap(false));

    expect(mocks.useColeccion).toHaveBeenCalledWith(PRINCIPAL, 'createdAt', false);
    expect(mocks.useValores).toHaveBeenCalledWith(VALORES, false);
  });

  it('el documento del candidato que aún lleva una vinculación antigua (campo legado) nunca sale del hook', () => {
    const legado = { ...vinculacion(), candidatoDocumento: '1020304050' } as Vinculacion;
    mocks.useColeccion.mockReturnValue({ datos: [legado], cargando: false });

    const { result } = renderHook(() => useVinculacionesTechLeap());

    expect(result.current[0]).toMatchObject({ id: 'vin-1', valorAcordado: 1000 });
    expect(result.current[0]).not.toHaveProperty('candidatoDocumento');
    expect(JSON.stringify(result.current)).not.toContain('1020304050');
  });
});

describe('exportarVinculacionesTechLeapCSV', () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it('sin permiso de valores no exporta condiciones económicas ni el documento del candidato', () => {
    exportarVinculacionesTechLeapCSV([vinculacion({ valorAcordado: 1000, fechaInicioFacturacion: '2026-10-01' })], false);

    const [, cabeceras, filas] = mocks.descargarCSV.mock.calls[0];
    expect(cabeceras).toEqual(['Candidato', 'Empresa', 'Vacante', 'Modalidad', 'Estado', 'Creado']);
    expect(filas[0]).toHaveLength(cabeceras.length);
    expect(filas[0]).not.toContain('1000');
    expect(filas[0]).not.toContain('2026-10-01');
  });

  it('con permiso de valores exporta las condiciones económicas', () => {
    exportarVinculacionesTechLeapCSV([vinculacion({ valorAcordado: 1000, periodicidadFacturacion: 'Mensual', fechaInicioFacturacion: '2026-10-01' })], true);

    const [, cabeceras, filas] = mocks.descargarCSV.mock.calls[0];
    expect(cabeceras).toEqual([
      'Candidato', 'Empresa', 'Vacante', 'Modalidad', 'Estado',
      'Valor Acordado (COP)', 'Periodicidad Facturación', 'Fecha Inicio Facturación', 'Creado',
    ]);
    expect(filas[0]).toContain('1000');
    expect(filas[0]).toContain('Mensual');
    expect(filas[0]).toContain('2026-10-01');
  });
});

describe('auditoría por campo de la vinculación (G-05)', () => {
  beforeEach(() => { vi.clearAllMocks(); mocks.escribirLote.mockResolvedValue([]); });

  it('cambiar la fecha de fin o las observaciones deja un evento por campo; las condiciones de facturación, sin cifras', async () => {
    await actualizarVinculacionTechLeap(
      vinculacion({ observaciones: 'Antes' }),
      { observaciones: 'Después', fechaFin: '2027-05-01', valorAcordado: 7777777 },
      'ana@x.test',
    );
    const eventos = operacionesEscritas().filter((o: { coleccion: string }) => o.coleccion === 'tech_leap_historial');
    expect(eventos.map((e: { data: { campo: string } }) => e.data.campo)).toEqual(['observaciones', 'fechaFin', 'valorAcordado']);
    expect(eventos[1].data).toMatchObject({ entidadTipo: 'Vinculacion', entidadId: 'vin-1', valorNuevo: '2027-05-01', responsable: 'ana@x.test' });
    expect(JSON.stringify(eventos)).not.toContain('7777777');
  });

  it('al cambiar de estado, los campos del formulario que cambiaron también dejan su evento en el mismo lote', async () => {
    await cambiarEstadoVinculacionTechLeap(vinculacion(), 'En seguimiento', 'ana@x.test', 'Inició el seguimiento', { fechaFin: '2027-01-15' });
    const eventos = operacionesEscritas().filter((o: { coleccion: string }) => o.coleccion === 'tech_leap_historial');
    expect(eventos).toHaveLength(1);
    expect(eventos[0].data).toMatchObject({ campo: 'fechaFin', valorNuevo: '2027-01-15' });
  });
});

describe('cambiarEstadoVinculacionTechLeap: Aprendiz SENA exige el contrato de aprendizaje (G-09)', () => {
  const sena = () => vinculacion({ modalidad: 'Aprendiz SENA' as Vinculacion['modalidad'] });

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.escribirLote.mockResolvedValue([]);
    mocks.crearNotificacion.mockResolvedValue(undefined);
    mocks.tieneCliente.mockResolvedValue(true);
  });

  it('sin el contrato de aprendizaje aprobado se rechaza y no escribe nada', async () => {
    mocks.cargarDocumentos.mockResolvedValue([{ estado: 'Aprobado', tipo: 'Contrato' }]);
    await expect(cambiarEstadoVinculacionTechLeap(sena(), 'Listo para vinculación', 'ana@x.test', 'Documentos listos')).rejects.toThrow(/contrato de aprendizaje/);
    expect(mocks.escribirLote).not.toHaveBeenCalled();
  });

  it('con el contrato de aprendizaje aprobado avanza', async () => {
    mocks.cargarDocumentos.mockResolvedValue([{ estado: 'Aprobado', tipo: 'Contrato de aprendizaje' }]);
    await cambiarEstadoVinculacionTechLeap(sena(), 'Listo para vinculación', 'ana@x.test', 'Documentos listos');
    expect(mocks.escribirLote).toHaveBeenCalledTimes(1);
  });
});

import { beforeEach, describe, expect, it, vi } from 'vitest';

const {
  escribirLote, nuevoIdDocumento, getDoc, getDocs, eliminarPostulaciones, registrarEvento, uploadBytes, getDownloadURL, deleteObject,
  useColeccion, usePermisos, useValores,
} = vi.hoisted(() => ({
  escribirLote: vi.fn().mockResolvedValue([]),
  nuevoIdDocumento: vi.fn(() => 'id-generado'),
  getDoc: vi.fn(),
  getDocs: vi.fn(),
  eliminarPostulaciones: vi.fn().mockResolvedValue(undefined),
  registrarEvento: vi.fn().mockResolvedValue(undefined),
  uploadBytes: vi.fn().mockResolvedValue({ ref: {} }),
  getDownloadURL: vi.fn().mockResolvedValue('https://almacenamiento.test/archivo'),
  deleteObject: vi.fn().mockResolvedValue(undefined),
  useColeccion: vi.fn(),
  usePermisos: vi.fn(),
  useValores: vi.fn(),
}));

vi.mock('@/firebase', () => ({ db: {}, storage: {} }));
vi.mock('firebase/firestore', () => ({
  doc: (_db: unknown, coleccion: string, id: string) => ({ coleccion, id }),
  collection: (_db: unknown, coleccion: string) => ({ coleccion }),
  where: (campo: string, operador: string, valor: unknown) => ({ campo, operador, valor }),
  query: (referencia: unknown, ...restricciones: unknown[]) => ({ referencia, restricciones }),
  getDoc,
  getDocs,
  onSnapshot: vi.fn(),
}));
vi.mock('firebase/storage', () => ({ ref: vi.fn(() => ({})), uploadBytes, getDownloadURL, deleteObject }));
vi.mock('@/services/firebaseService', () => ({ escribirLote, nuevoIdDocumento, convertDoc: vi.fn() }));
vi.mock('./historialStore', () => ({ registrarEventoHistorial: registrarEvento }));
vi.mock('./postulacionesStore', () => ({ eliminarPostulacionesPorCandidato: eliminarPostulaciones }));
vi.mock('@/hooks/useColeccionFirestore', () => ({ useColeccionFirestore: useColeccion }));
vi.mock('../hooks/usePermisosSensiblesTechLeap', () => ({ usePermisosSensiblesTechLeap: usePermisos }));
vi.mock('./valoresSensiblesStore', () => ({ useValoresSensibles: useValores }));

import { renderHook } from '@testing-library/react';
import {
  actualizarCandidatoTechLeap, agregarSoporteCandidatoTechLeap, buscarIdCandidatoPorDocumento, cambiarActivoCandidatoTechLeap, crearCandidatoTechLeap, DocumentoDuplicadoError,
  eliminarCandidatoTechLeap, eliminarSoporteCandidatoTechLeap, normalizeDocumento, useCandidatosTechLeapConEstado, type NuevoCandidatoTechLeap,
} from './candidatosStore';
import type { Candidato } from './candidatosData';

const nuevo: NuevoCandidatoTechLeap = {
  nombreCompleto: 'Ana Pérez', documento: ' 1020 304 050 ', experiencia: '2 años', habilidadesTecnicas: 'React', disponibilidad: 'Inmediata',
  email: 'ana@ejemplo.com', telefono: '3001112233',
};

const base: Candidato = {
  id: 'c1', nombreCompleto: 'Ana Pérez', experiencia: '2 años', habilidadesTecnicas: 'React', disponibilidad: 'Inmediata', createdAt: '2026-09-01T10:00:00.000Z',
};

describe('candidatosStore', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getDoc.mockResolvedValue({ data: () => undefined });
    getDocs.mockResolvedValue({ docs: [] });
  });

  it('normalizeDocumento quita los espacios del documento', () => {
    expect(normalizeDocumento(' 1020 304 050 ')).toBe('1020304050');
  });

  describe('alta', () => {
    it('un documento ya registrado en el índice lanza DocumentoDuplicadoError y no escribe nada', async () => {
      getDoc.mockResolvedValue({ data: () => ({ candidatoId: 'otro' }) });

      await expect(crearCandidatoTechLeap(nuevo, 'ana@x.com')).rejects.toBeInstanceOf(DocumentoDuplicadoError);
      expect(escribirLote).not.toHaveBeenCalled();
      expect(registrarEvento).not.toHaveBeenCalled();
    });

    it('sin documento lanza el error de obligatorio', async () => {
      await expect(crearCandidatoTechLeap({ ...nuevo, documento: '   ' }, 'ana@x.com')).rejects.toThrow('El documento es obligatorio.');
      expect(escribirLote).not.toHaveBeenCalled();
    });

    it('crea el índice, el perfil y los datos personales en un solo lote, con el mismo id', async () => {
      const id = await crearCandidatoTechLeap(nuevo, 'ana@x.com', 'pre-id');

      expect(id).toBe('pre-id');
      expect(escribirLote).toHaveBeenCalledTimes(1);
      const [ops] = escribirLote.mock.calls[0];
      expect(ops).toHaveLength(3);
      // El índice va con `fusionar` (sin createdAt): la regla de cedulas solo admite candidatoId, ver candidatosStore.ts.
      expect(ops[0]).toEqual({ tipo: 'fusionar', coleccion: 'tech_leap_candidatos_cedulas', id: '1020304050', data: { candidatoId: 'pre-id' } });
      expect(ops[1]).toMatchObject({ tipo: 'crear', coleccion: 'tech_leap_candidatos', id: 'pre-id' });
      expect(ops[1].data).toMatchObject({ nombreCompleto: 'Ana Pérez', fechaIngresoEtapaElectiva: expect.any(String) });
      expect(ops[1].data).not.toHaveProperty('documento');
      expect(ops[1].data).not.toHaveProperty('email');
      expect(ops[1].data).not.toHaveProperty('telefono');
      expect(ops[2]).toEqual({
        tipo: 'crear',
        coleccion: 'tech_leap_candidatos_datos',
        id: 'pre-id',
        data: expect.objectContaining({ documento: '1020304050', email: 'ana@ejemplo.com', telefono: '3001112233' }),
      });
      expect(ops[2].data).not.toHaveProperty('nombreCompleto');
      expect(registrarEvento).toHaveBeenCalledWith(expect.objectContaining({ entidadTipo: 'Candidato', entidadId: 'pre-id', accion: 'Creación' }));
    });

    it('sin id preasignado genera uno con nuevoIdDocumento', async () => {
      const id = await crearCandidatoTechLeap(nuevo, 'ana@x.com');

      expect(nuevoIdDocumento).toHaveBeenCalledWith('tech_leap_candidatos');
      expect(id).toBe('id-generado');
      expect(escribirLote.mock.calls[0][0][1]).toMatchObject({ id: 'id-generado' });
    });

    it('si el lote falla porque otra alta con el mismo documento llegó antes, lanza DocumentoDuplicadoError', async () => {
      escribirLote.mockRejectedValueOnce(new Error('PERMISSION_DENIED'));
      getDoc
        .mockResolvedValueOnce({ data: () => undefined }) // antes de escribir: libre
        .mockResolvedValueOnce({ data: () => ({ candidatoId: 'otra-alta' }) }); // al fallar: ya existe

      await expect(crearCandidatoTechLeap(nuevo, 'ana@x.com')).rejects.toBeInstanceOf(DocumentoDuplicadoError);
      expect(registrarEvento).not.toHaveBeenCalled();
    });

    it('si el lote falla por otra causa, relanza el error original', async () => {
      const original = new Error('red caída');
      escribirLote.mockRejectedValueOnce(original);

      await expect(crearCandidatoTechLeap(nuevo, 'ana@x.com')).rejects.toBe(original);
      expect(registrarEvento).not.toHaveBeenCalled();
    });

    it('un candidato LEGADO con ese documento (sin índice) también cuenta como duplicado', async () => {
      getDocs.mockResolvedValueOnce({ docs: [{ id: 'legado-1' }] });

      await expect(crearCandidatoTechLeap(nuevo, 'ana@x.com')).rejects.toBeInstanceOf(DocumentoDuplicadoError);
      expect(escribirLote).not.toHaveBeenCalled();
    });
  });

  describe('buscarIdCandidatoPorDocumento', () => {
    it('lee el índice con el documento normalizado y devuelve el id del candidato', async () => {
      getDoc.mockResolvedValue({ data: () => ({ candidatoId: 'c9' }) });

      await expect(buscarIdCandidatoPorDocumento(' 1020 304 050 ')).resolves.toBe('c9');
      expect(getDoc).toHaveBeenCalledWith({ coleccion: 'tech_leap_candidatos_cedulas', id: '1020304050' });
      expect(getDocs).not.toHaveBeenCalled();
    });

    it('sin índice, busca un candidato legado por el campo documento y devuelve su id', async () => {
      getDocs.mockResolvedValue({ docs: [{ id: 'legado-7' }] });

      await expect(buscarIdCandidatoPorDocumento(' 1020 304 050 ')).resolves.toBe('legado-7');
      expect(getDocs).toHaveBeenCalledWith({
        referencia: { coleccion: 'tech_leap_candidatos' },
        restricciones: [{ campo: 'documento', operador: '==', valor: '1020304050' }],
      });
    });

    it('devuelve null si no hay documento, sin leer nada', async () => {
      await expect(buscarIdCandidatoPorDocumento('  ')).resolves.toBeNull();
      expect(getDoc).not.toHaveBeenCalled();
      expect(getDocs).not.toHaveBeenCalled();
    });

    it('devuelve null si no hay índice ni candidato legado con ese documento', async () => {
      await expect(buscarIdCandidatoPorDocumento('999')).resolves.toBeNull();
    });
  });

  describe('actualización', () => {
    it('con documento lanza error y no escribe nada', async () => {
      await expect(actualizarCandidatoTechLeap(base, { documento: '999' }, 'ana@x.com')).rejects.toThrow('El documento no se puede cambiar');
      expect(escribirLote).not.toHaveBeenCalled();
    });

    it('separa el perfil (actualizar) de los datos personales (fusionar) en un lote', async () => {
      await actualizarCandidatoTechLeap(base, { nombreCompleto: 'Ana P.', telefono: '3009998877' }, 'ana@x.com');

      const [ops] = escribirLote.mock.calls[0];
      // Perfil, datos personales y los dos eventos de historial (uno por campo), todo en el mismo lote.
      expect(ops).toHaveLength(4);
      expect(ops[0]).toEqual({
        tipo: 'actualizar', coleccion: 'tech_leap_candidatos', id: 'c1',
        data: { nombreCompleto: 'Ana P.', updatedAt: expect.any(String) },
      });
      expect(ops[1]).toEqual({ tipo: 'fusionar', coleccion: 'tech_leap_candidatos_datos', id: 'c1', data: { telefono: '3009998877' } });
      expect(ops[2].data).toMatchObject({ entidadTipo: 'Candidato', entidadId: 'c1', campo: 'nombreCompleto', valorNuevo: 'Ana P.', responsable: 'ana@x.com' });
      // El teléfono es un dato personal: el evento dice que cambió, sin copiar el número.
      expect(ops[3].data).toMatchObject({ campo: 'telefono', valorAnterior: '(valor restringido)', valorNuevo: '(valor restringido)' });
      expect(JSON.stringify(ops[3])).not.toContain('3009998877');
    });

    it('sin datos personales en el cambio no toca el documento de datos', async () => {
      await actualizarCandidatoTechLeap(base, { experiencia: '5 años' }, 'ana@x.com');

      expect(escribirLote.mock.calls[0][0].filter((o: { coleccion: string }) => o.coleccion === 'tech_leap_candidatos_datos')).toHaveLength(0);
      expect(escribirLote.mock.calls[0][0][0]).toMatchObject({ tipo: 'actualizar', coleccion: 'tech_leap_candidatos' });
    });
  });

  describe('activar y desactivar', () => {
    it('desactivar escribe el campo activo en el perfil y deja el evento «Desactivación», en un solo lote', async () => {
      await cambiarActivoCandidatoTechLeap(base, false, 'ana@x.com');

      const [ops] = escribirLote.mock.calls[0];
      expect(ops).toHaveLength(2);
      expect(ops[0]).toEqual({ tipo: 'actualizar', coleccion: 'tech_leap_candidatos', id: 'c1', data: { activo: false, updatedAt: expect.any(String) } });
      expect(ops[1].data).toMatchObject({
        entidadTipo: 'Candidato', entidadId: 'c1', accion: 'Desactivación', campo: 'activo', valorAnterior: 'Activo', valorNuevo: 'Desactivado', responsable: 'ana@x.com',
      });
    });

    it('activar uno desactivado lo deja activo y registra «Activación»; se puede repetir las veces que se quiera', async () => {
      const desactivado = { ...base, activo: false };
      await cambiarActivoCandidatoTechLeap(desactivado, true, 'ana@x.com');
      expect(escribirLote.mock.calls[0][0][0].data).toMatchObject({ activo: true });
      expect(escribirLote.mock.calls[0][0][1].data).toMatchObject({ accion: 'Activación', valorAnterior: 'Desactivado', valorNuevo: 'Activo' });

      await cambiarActivoCandidatoTechLeap({ ...base, activo: true }, false, 'ana@x.com');
      expect(escribirLote).toHaveBeenCalledTimes(2);
    });

    it('si ya está en ese estado no escribe nada; uno sin el campo cuenta como activo', async () => {
      await cambiarActivoCandidatoTechLeap(base, true, 'ana@x.com');
      await cambiarActivoCandidatoTechLeap({ ...base, activo: false }, false, 'ana@x.com');
      expect(escribirLote).not.toHaveBeenCalled();
    });

    it('no toca los datos personales ni la cédula: solo el perfil', async () => {
      await cambiarActivoCandidatoTechLeap(base, false, 'ana@x.com');
      const colecciones = escribirLote.mock.calls[0][0].map((o: { coleccion: string }) => o.coleccion);
      expect(colecciones).not.toContain('tech_leap_candidatos_datos');
      expect(colecciones).not.toContain('tech_leap_candidatos_cedulas');
    });
  });

  describe('eliminación', () => {
    it('sin documento (sin permiso de datos personales) lanza error y no borra nada', async () => {
      await expect(eliminarCandidatoTechLeap(base, 'ana@x.com')).rejects.toThrow('Sin permiso para eliminar este candidato');
      expect(eliminarPostulaciones).not.toHaveBeenCalled();
      expect(escribirLote).not.toHaveBeenCalled();
    });

    it('un documento vacío tras normalizar (solo espacios) se rechaza antes de leer o borrar nada', async () => {
      await expect(eliminarCandidatoTechLeap({ ...base, documento: '   ' }, 'ana@x.com')).rejects.toThrow('Sin permiso para eliminar este candidato');
      expect(getDoc).not.toHaveBeenCalled();
      expect(eliminarPostulaciones).not.toHaveBeenCalled();
      expect(escribirLote).not.toHaveBeenCalled();
    });

    it('con documento borra postulaciones y, en un lote, índice, datos y perfil si el índice es suyo', async () => {
      getDoc.mockResolvedValue({ data: () => ({ candidatoId: 'c1' }) });

      await eliminarCandidatoTechLeap({ ...base, documento: '1020304050' }, 'ana@x.com');

      expect(getDoc).toHaveBeenCalledWith({ coleccion: 'tech_leap_candidatos_cedulas', id: '1020304050' });
      expect(eliminarPostulaciones).toHaveBeenCalledWith('c1');
      expect(escribirLote).toHaveBeenCalledWith([
        { tipo: 'eliminar', coleccion: 'tech_leap_candidatos_cedulas', id: '1020304050' },
        { tipo: 'eliminar', coleccion: 'tech_leap_candidatos_datos', id: 'c1' },
        { tipo: 'eliminar', coleccion: 'tech_leap_candidatos', id: 'c1' },
        expect.objectContaining({ tipo: 'crear', coleccion: 'tech_leap_historial', data: expect.objectContaining({ entidadTipo: 'Candidato', entidadId: 'c1', accion: 'Eliminación', responsable: 'ana@x.com' }) }),
      ]);
    });

    it('si el índice del documento apunta a OTRO candidato, no lo borra', async () => {
      getDoc.mockResolvedValue({ data: () => ({ candidatoId: 'otro-candidato' }) });

      await eliminarCandidatoTechLeap({ ...base, documento: '1020304050' }, 'ana@x.com');

      expect(escribirLote).toHaveBeenCalledWith([
        { tipo: 'eliminar', coleccion: 'tech_leap_candidatos_datos', id: 'c1' },
        { tipo: 'eliminar', coleccion: 'tech_leap_candidatos', id: 'c1' },
        expect.objectContaining({ tipo: 'crear', coleccion: 'tech_leap_historial' }),
      ]);
    });

    it('si no hay índice para ese documento (candidato legado), borra solo perfil y datos', async () => {
      await eliminarCandidatoTechLeap({ ...base, documento: '1020304050' }, 'ana@x.com');

      expect(escribirLote.mock.calls[0][0].map((op: { coleccion: string }) => op.coleccion)).toEqual([
        'tech_leap_candidatos_datos', 'tech_leap_candidatos', 'tech_leap_historial',
      ]);
    });
  });

  describe('soportes', () => {
    const candidato: Candidato = { ...base, documento: '1020304050', soportes: [] };

    it('agregar escribe el soporte en los datos personales y el historial solo registra el tipo', async () => {
      const archivo = new File(['contenido'], 'resultado-privado.pdf', { type: 'application/pdf' });

      await agregarSoporteCandidatoTechLeap(candidato, archivo, 'Resultado de prueba técnica', 'ana@x.com');

      const [ops] = escribirLote.mock.calls[0];
      expect(ops).toHaveLength(1);
      expect(ops[0]).toMatchObject({ tipo: 'fusionar', coleccion: 'tech_leap_candidatos_datos', id: 'c1' });
      expect(ops[0].data.soportes[0]).toMatchObject({ tipo: 'Resultado de prueba técnica', nombre: 'resultado-privado.pdf' });
      expect(registrarEvento).toHaveBeenCalledWith(expect.objectContaining({ accion: 'Soporte agregado', valorNuevo: 'Resultado de prueba técnica' }));
      expect(JSON.stringify(registrarEvento.mock.calls)).not.toContain('resultado-privado.pdf');
    });

    it('eliminar quita el soporte de los datos personales y el historial solo registra el tipo', async () => {
      const soporte = { id: 'sop1', tipo: 'Otro' as const, nombre: 'anexo-privado.pdf', url: 'https://almacenamiento.test/anexo', fecha: '2026-09-02T10:00:00.000Z', subidoPor: 'ana@x.com' };

      await eliminarSoporteCandidatoTechLeap({ ...candidato, soportes: [soporte] }, 'sop1', 'ana@x.com');

      expect(escribirLote.mock.calls[0][0]).toEqual([{ tipo: 'fusionar', coleccion: 'tech_leap_candidatos_datos', id: 'c1', data: { soportes: [] } }]);
      expect(registrarEvento).toHaveBeenCalledWith(expect.objectContaining({ accion: 'Soporte eliminado', valorAnterior: 'Otro' }));
      expect(JSON.stringify(registrarEvento.mock.calls)).not.toContain('anexo-privado.pdf');
    });
  });

  describe('lectura con permiso', () => {
    const principalLegado = { ...base, documento: '1020304050', email: 'legado@ejemplo.com' } as Candidato;

    it('sin permiso de datos personales quita los campos sensibles aunque el perfil aún los tenga', () => {
      useColeccion.mockReturnValue({ datos: [principalLegado], cargando: false });
      usePermisos.mockReturnValue({ datosPersonalesCandidato: false });
      useValores.mockReturnValue(null);

      const { result } = renderHook(() => useCandidatosTechLeapConEstado());

      expect(useValores).toHaveBeenCalledWith('tech_leap_candidatos_datos', false);
      expect(result.current.datos[0]).not.toHaveProperty('documento');
      expect(result.current.datos[0]).not.toHaveProperty('email');
      expect(result.current.datos[0].nombreCompleto).toBe('Ana Pérez');
    });

    it('con permiso superpone los datos personales del documento de datos', () => {
      useColeccion.mockReturnValue({ datos: [base], cargando: false });
      usePermisos.mockReturnValue({ datosPersonalesCandidato: true });
      useValores.mockReturnValue(new Map([['c1', { documento: '1020304050', email: 'ana@ejemplo.com' }]]));

      const { result } = renderHook(() => useCandidatosTechLeapConEstado());

      expect(result.current.datos[0]).toMatchObject({ id: 'c1', documento: '1020304050', email: 'ana@ejemplo.com' });
    });
  });
});

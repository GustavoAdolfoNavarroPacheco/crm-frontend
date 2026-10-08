import { beforeEach, describe, expect, it, vi } from 'vitest';

/* Firestore simulado: el store solo necesita el lote de escrituras y la lectura directa del servidor. */
const fs = vi.hoisted(() => ({
  escribirLote: vi.fn(),
  leerDocumentoDelServidor: vi.fn(),
}));

vi.mock('@/services/firebaseService', () => ({
  escribirLote: fs.escribirLote,
  leerDocumentoDelServidor: fs.leerDocumentoDelServidor,
  setItem: vi.fn(),
  updateItem: vi.fn(),
  deleteItem: vi.fn(),
  subscribeToCollection: vi.fn(),
}));

import { DatosRegistroPublico, errorRegistroPublico, registrarEstudiantePublico } from './estudiantesStore';

const datos = {
  nombre: 'Ana Pérez',
  cedula: ' 1023 456 ',
  telefono: '3001234567',
  correo: 'ana@correo.com',
  empresa: 'Independiente',
  subCompania: 'No aplica',
  estado: 'Inscrito',
  plan: 'Odyssey',
  formacionNombre: 'Formación X',
} as DatosRegistroPublico;

const formacion = (personasActuales: number, personasCapacidad: number) => ({ id: 'form-1', personasActuales, personasCapacidad });

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

describe('registrarEstudiantePublico', () => {
  it('inscribe al estudiante y ocupa el cupo en UN solo lote (o se guarda todo, o nada)', async () => {
    fs.escribirLote.mockResolvedValue([]);
    await registrarEstudiantePublico('form-1', datos);

    expect(fs.escribirLote).toHaveBeenCalledTimes(1);
    const [operaciones] = fs.escribirLote.mock.calls[0];
    expect(operaciones).toEqual([
      expect.objectContaining({ tipo: 'crear', coleccion: 'ia_academy_estudiantes', id: '1023456' }),
      { tipo: 'incrementar', coleccion: 'ia_academy_formaciones', id: 'form-1', campo: 'personasActuales', cantidad: 1 },
    ]);
    expect(operaciones[0].data).toMatchObject({ cedula: '1023456', estado: 'Inscrito', formacionesCount: 1, fechaFinalizacion: null });
  });

  it('cédula vacía: lanza el aviso y no escribe nada', async () => {
    await expect(registrarEstudiantePublico('form-1', { ...datos, cedula: '   ' })).rejects.toThrow('La cédula es obligatoria.');
    expect(fs.escribirLote).not.toHaveBeenCalled();
  });
});

describe('errorRegistroPublico', () => {
  it('permission-denied con el cupo agotado en el servidor: avisa del cupo, no del documento', async () => {
    fs.leerDocumentoDelServidor.mockResolvedValue(formacion(30, 30));
    await expect(errorRegistroPublico({ code: 'permission-denied' }, 'form-1')).resolves.toEqual({
      campo: 'general',
      mensaje: 'No hay cupos disponibles para esta formación.',
    });
    expect(fs.leerDocumentoDelServidor).toHaveBeenCalledWith('ia_academy_formaciones', 'form-1');
  });

  it('permission-denied con cupo disponible: el documento ya está inscrito', async () => {
    fs.leerDocumentoDelServidor.mockResolvedValue(formacion(12, 30));
    await expect(errorRegistroPublico({ code: 'permission-denied' }, 'form-1')).resolves.toEqual({
      campo: 'documento',
      mensaje: 'Ya existe un estudiante registrado con este documento.',
    });
  });

  it('si no se puede leer el cupo, conserva la causa más probable y deja constancia en consola', async () => {
    fs.leerDocumentoDelServidor.mockRejectedValue(new Error('sin red'));
    await expect(errorRegistroPublico({ code: 'permission-denied' }, 'form-1')).resolves.toEqual({
      campo: 'documento',
      mensaje: 'Ya existe un estudiante registrado con este documento.',
    });
    expect(console.warn).toHaveBeenCalledWith(expect.stringContaining('No se pudo leer el cupo'), expect.any(Error));
  });

  it('sin conexión: es un problema del envío, no del documento, y no consulta el cupo', async () => {
    await expect(errorRegistroPublico({ code: 'unavailable' }, 'form-1')).resolves.toEqual({
      campo: 'general',
      mensaje: 'No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.',
    });
    expect(fs.leerDocumentoDelServidor).not.toHaveBeenCalled();
  });

  it('cédula inválida: el aviso va al campo del documento', async () => {
    await expect(errorRegistroPublico(new Error('La cédula es obligatoria.'), 'form-1')).resolves.toEqual({
      campo: 'documento',
      mensaje: 'La cédula es obligatoria.',
    });
  });
});

import { beforeEach, describe, expect, it, vi } from 'vitest';

const fs = vi.hoisted(() => ({
  existentes: [] as { id: string; certificadoCodigo: string }[],
  consultas: [] as string[][],
  updateItem: vi.fn(),
  commit: vi.fn(),
  batchUpdate: vi.fn(),
}));

vi.mock('firebase/firestore', () => ({
  collection: (_db: unknown, nombre: string) => ({ nombre }),
  where: (campo: string, op: string, valor: string[]) => ({ campo, op, valor }),
  query: (_col: unknown, filtro: { valor: string[] }) => ({ filtro }),
  getDocs: (q: { filtro: { valor: string[] } }) => {
    fs.consultas.push(q.filtro.valor);
    const docs = fs.existentes
      .filter((e) => q.filtro.valor.includes(e.certificadoCodigo))
      .map((e) => ({ id: e.id, data: () => ({ certificadoCodigo: e.certificadoCodigo }) }));
    return Promise.resolve({ docs });
  },
  doc: (_db: unknown, col: string, id: string) => ({ col, id }),
  writeBatch: () => ({ update: fs.batchUpdate, commit: fs.commit }),
}));
vi.mock('@/firebase', () => ({ db: {} }));
vi.mock('@/services/firebaseService', () => ({ updateItem: fs.updateItem }));

import {
  CodigoCertificadoNoDisponibleError,
  registrarEmisionCertificado,
  registrarEmisionCertificadosLote,
  verificarCodigosDisponibles,
} from './certificadosStore';

beforeEach(() => {
  fs.existentes = [];
  fs.consultas = [];
  fs.updateItem.mockReset();
  fs.commit.mockReset().mockResolvedValue(undefined);
  fs.batchUpdate.mockReset();
});

describe('verificarCodigosDisponibles', () => {
  it('acepta códigos nuevos', async () => {
    await expect(verificarCodigosDisponibles([{ estudianteId: 'a', certificadoCodigo: 'C-1' }, { estudianteId: 'b', certificadoCodigo: 'C-2' }])).resolves.toBeUndefined();
  });

  it('rechaza un código vacío o solo espacios', async () => {
    await expect(verificarCodigosDisponibles([{ estudianteId: 'a', certificadoCodigo: '   ' }])).rejects.toThrow(/no puede estar vacío/);
  });

  it('rechaza el mismo código en dos estudiantes del lote (sin consultar la base)', async () => {
    const lote = [{ estudianteId: 'a', certificadoCodigo: 'C-1' }, { estudianteId: 'b', certificadoCodigo: 'C-1' }];
    await expect(verificarCodigosDisponibles(lote)).rejects.toThrow(/repetido en dos estudiantes/);
    expect(fs.consultas).toHaveLength(0);
  });

  it('rechaza un código que ya pertenece a OTRO estudiante, con un mensaje accionable', async () => {
    fs.existentes = [{ id: 'otro', certificadoCodigo: 'C-1' }];
    const error = await verificarCodigosDisponibles([{ estudianteId: 'a', certificadoCodigo: 'C-1' }]).catch((e) => e);
    expect(error).toBeInstanceOf(CodigoCertificadoNoDisponibleError);
    expect(error.message).toMatch(/C-1 ya está asignado a otro estudiante/);
  });

  it('permite volver a emitir el mismo código al MISMO estudiante (re-descargar el certificado)', async () => {
    fs.existentes = [{ id: 'a', certificadoCodigo: 'C-1' }];
    await expect(verificarCodigosDisponibles([{ estudianteId: 'a', certificadoCodigo: 'C-1' }])).resolves.toBeUndefined();
  });

  it('consulta en tandas de 10 códigos y detecta un choque en cualquier tanda', async () => {
    const lote = Array.from({ length: 25 }, (_, i) => ({ estudianteId: `e${i}`, certificadoCodigo: `C-${i}` }));
    fs.existentes = [{ id: 'ajeno', certificadoCodigo: 'C-23' }];
    await expect(verificarCodigosDisponibles(lote)).rejects.toThrow(/C-23/);
    expect(fs.consultas.map((c) => c.length)).toEqual([10, 10, 5]);
  });
});

describe('registrarEmisionCertificado', () => {
  it('verifica y luego guarda el código (recortado) con la fecha de emisión', async () => {
    await registrarEmisionCertificado('a', '  C-1  ', '2026-10-06T10:00:00.000Z');
    expect(fs.updateItem).toHaveBeenCalledWith('ia_academy_estudiantes', 'a', {
      certificadoEmitido: true,
      certificadoCodigo: 'C-1',
      certificadoFechaEmision: '2026-10-06T10:00:00.000Z',
    });
  });

  it('si el código ya es de otro estudiante, NO escribe nada', async () => {
    fs.existentes = [{ id: 'otro', certificadoCodigo: 'C-1' }];
    await expect(registrarEmisionCertificado('a', 'C-1')).rejects.toBeInstanceOf(CodigoCertificadoNoDisponibleError);
    expect(fs.updateItem).not.toHaveBeenCalled();
  });
});

describe('registrarEmisionCertificadosLote', () => {
  it('sin elementos no hace nada', async () => {
    await registrarEmisionCertificadosLote([]);
    expect(fs.commit).not.toHaveBeenCalled();
  });

  it('actualiza a todos en un solo lote atómico', async () => {
    await registrarEmisionCertificadosLote([{ estudianteId: 'a', certificadoCodigo: 'C-1' }, { estudianteId: 'b', certificadoCodigo: 'C-2' }]);
    expect(fs.batchUpdate).toHaveBeenCalledTimes(2);
    expect(fs.batchUpdate).toHaveBeenCalledWith({ col: 'ia_academy_estudiantes', id: 'a' }, expect.objectContaining({ certificadoEmitido: true, certificadoCodigo: 'C-1' }));
    expect(fs.commit).toHaveBeenCalledTimes(1);
  });

  it('si UN código choca, no se confirma el lote (ninguno queda registrado)', async () => {
    fs.existentes = [{ id: 'ajeno', certificadoCodigo: 'C-2' }];
    await expect(registrarEmisionCertificadosLote([{ estudianteId: 'a', certificadoCodigo: 'C-1' }, { estudianteId: 'b', certificadoCodigo: 'C-2' }])).rejects.toThrow(/C-2/);
    expect(fs.commit).not.toHaveBeenCalled();
    expect(fs.batchUpdate).not.toHaveBeenCalled();
  });
});

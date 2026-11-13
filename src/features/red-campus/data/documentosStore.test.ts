import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  escribirLote: vi.fn(),
  subir: vi.fn(),
  borrar: vi.fn(),
}));

vi.mock('@/services/firebaseService', () => ({
  escribirLote: mocks.escribirLote,
  nuevoIdDocumento: (coleccion: string) => `${coleccion}-nuevo`,
}));
vi.mock('./almacenamientoDocumentos', () => ({ subirArchivo: mocks.subir, borrarArchivo: mocks.borrar, urlDeArchivo: vi.fn() }));

import { actualizarDocumento, cambiarEstadoDocumento, crearDocumento, crearDocumentoConArchivo, eliminarDocumento, operacionesVisibilidadDocumentos, subirVersionDocumento } from './documentosStore';
import { MotivoRequeridoError } from './erroresRedCampus';
import { idEventoDeCambio, idEventoDeEliminacion } from './auditoriaRedCampus';
import type { AliadoRedCampus, DocumentoRedCampus } from './redCampusData';

type Operacion = { tipo: string; coleccion: string; id?: string; data?: Record<string, unknown> };
const lote = (n = 0): Operacion[] => mocks.escribirLote.mock.calls[n][0] as Operacion[];
const eventos = (n = 0) => lote(n).filter((o) => o.coleccion === 'red_campus_historial');
const documentoDe = (n = 0) => lote(n).find((o) => o.coleccion === 'red_campus_documentos') as Operacion;

const aliado = (extra: Partial<AliadoRedCampus> = {}): AliadoRedCampus => ({
  id: 'a1', nombre: 'Alcaldía de Prueba', tipoOrganizacion: 'Entidad pública', estadoGestion: 'Activo',
  responsable: 'lider@campuslands.com', equipo: ['gestor@campuslands.com'], visiblePara: ['lider@campuslands.com', 'gestor@campuslands.com'], ...extra,
});
const proyecto = (extra: Record<string, unknown> = {}) => ({ id: 'p1', nombre: 'Réplica regional', aliadoId: 'a1', visiblePara: ['otro@campuslands.com'], ...extra });

const documento = (extra: Partial<DocumentoRedCampus> = {}): DocumentoRedCampus => ({
  id: 'd1', aliadoId: 'a1', aliadoNombre: 'Alcaldía de Prueba', tipo: 'Convenio', nombre: 'Convenio marco', estado: 'Borrador', versiones: [],
  visiblePara: ['lider@campuslands.com', 'gestor@campuslands.com'], ...extra,
});
const version = (n: number) => ({ version: n, ruta: `red-campus/documentos/d1/${n}_x.pdf`, nombreArchivo: `x${n}.pdf`, tamano: 10, subidoPor: 'a@x.com', fecha: '2026-11-01T00:00:00.000Z' });
const archivo = (nombre = 'Convenio Marco.pdf', size = 2048) => ({ name: nombre, size }) as File;

beforeEach(() => {
  mocks.escribirLote.mockReset().mockResolvedValue([]);
  mocks.subir.mockReset().mockResolvedValue(undefined);
  mocks.borrar.mockReset().mockResolvedValue(undefined);
});

describe('documentos: crear', () => {
  it('el documento nace en borrador, sin archivo, con su evento «Creación» en el mismo lote y la visibilidad del aliado', async () => {
    const id = await crearDocumento({ aliado: aliado() }, { tipo: 'Convenio', nombre: ' Convenio marco ', descripcion: ' Primer borrador ' }, 'Lider@Campuslands.com');
    expect(id).toBe('red_campus_documentos-nuevo');
    expect(mocks.escribirLote).toHaveBeenCalledTimes(1);
    expect(documentoDe().tipo).toBe('crear');
    expect(documentoDe().data).toMatchObject({
      aliadoId: 'a1', tipo: 'Convenio', nombre: 'Convenio marco', descripcion: 'Primer borrador', estado: 'Borrador', versiones: [],
      visiblePara: ['lider@campuslands.com', 'gestor@campuslands.com'], creadoPor: 'lider@campuslands.com',
    });
    expect(eventos()[0].data).toMatchObject({ entidadTipo: 'Documento', accion: 'Creación', aliadoId: 'a1', valorNuevo: 'Convenio: Convenio marco' });
  });

  it('un presupuesto nace con la lista de quién lo ve VACÍA, venga o no de un proyecto: nunca lo ve el Gestor', async () => {
    await crearDocumento({ aliado: aliado() }, { tipo: 'Presupuesto', nombre: 'Presupuesto 2026' }, 'fin@campuslands.com');
    expect(documentoDe().data).toMatchObject({ tipo: 'Presupuesto', visiblePara: [] });
    expect(eventos()[0].data).toMatchObject({ visiblePara: [] });
    await crearDocumento({ aliado: aliado(), proyecto: proyecto() }, { tipo: 'Presupuesto', nombre: 'Presupuesto del proyecto' }, 'fin@campuslands.com');
    expect(documentoDe(1).data).toMatchObject({ proyectoId: 'p1', visiblePara: [] });
  });

  it('si es de un proyecto, lo ve el equipo del proyecto y no el del aliado', async () => {
    await crearDocumento({ aliado: aliado(), proyecto: proyecto() }, { tipo: 'Informe', nombre: 'Informe 1' }, 'x@x.com');
    expect(documentoDe().data).toMatchObject({ proyectoId: 'p1', proyectoNombre: 'Réplica regional', visiblePara: ['otro@campuslands.com'] });
  });

  it('rechaza un nombre vacío o largo, un tipo desconocido y un proyecto de otro aliado, sin escribir nada', async () => {
    await expect(crearDocumento({ aliado: aliado() }, { tipo: 'Convenio', nombre: '  ' }, 'x')).rejects.toThrow(/nombre/);
    await expect(crearDocumento({ aliado: aliado() }, { tipo: 'Convenio', nombre: 'a'.repeat(201) }, 'x')).rejects.toThrow(/200/);
    await expect(crearDocumento({ aliado: aliado() }, { tipo: 'Inventado' as never, nombre: 'x' }, 'x')).rejects.toThrow(/tipo/);
    await expect(crearDocumento({ aliado: aliado(), proyecto: proyecto({ aliadoId: 'otro' }) }, { tipo: 'Convenio', nombre: 'x' }, 'x')).rejects.toThrow(/no es de ese aliado/);
    expect(mocks.escribirLote).not.toHaveBeenCalled();
  });
});

describe('documentos: subir una versión', () => {
  it('sube el archivo a una ruta propia del documento y registra la versión 1 con su evento, en un solo lote', async () => {
    const v = await subirVersionDocumento(documento(), archivo(), ' primera ', 'Lider@Campuslands.com');
    expect(v).toMatchObject({ version: 1, nombreArchivo: 'Convenio Marco.pdf', tamano: 2048, subidoPor: 'lider@campuslands.com', comentario: 'primera' });
    expect(v.ruta).toMatch(/^red-campus\/documentos\/d1\/\d+_Convenio_Marco\.pdf$/);
    expect(mocks.subir).toHaveBeenCalledWith(v.ruta, expect.anything());
    expect(documentoDe().tipo).toBe('actualizar');
    expect((documentoDe().data as { versiones: unknown[] }).versiones).toEqual([v]);
    expect(eventos()[0].data).toMatchObject({ entidadTipo: 'Documento', accion: 'Nueva versión', valorNuevo: 'v1 · Convenio Marco.pdf' });
  });

  it('la versión nueva va primero y las anteriores quedan intactas detrás', async () => {
    const previas = [version(2), version(1)];
    const v = await subirVersionDocumento(documento({ versiones: previas }), archivo(), undefined, 'x@x.com');
    expect(v.version).toBe(3);
    expect(v).not.toHaveProperty('comentario');
    expect((documentoDe().data as { versiones: unknown[] }).versiones).toEqual([v, ...previas]);
  });

  it('un documento bloqueado no admite versiones: no se sube nada', async () => {
    for (const estado of ['Aprobado', 'Pendiente de firma', 'Firmado'] as const) {
      await expect(subirVersionDocumento(documento({ estado }), archivo(), undefined, 'x')).rejects.toThrow(/reábrelo/);
    }
    expect(mocks.subir).not.toHaveBeenCalled();
    expect(mocks.escribirLote).not.toHaveBeenCalled();
  });

  it('un archivo que no sirve (tipo, peso o vacío) se rechaza antes de subir', async () => {
    await expect(subirVersionDocumento(documento(), archivo('virus.exe'), undefined, 'x')).rejects.toThrow(/no se admite/);
    await expect(subirVersionDocumento(documento(), archivo('x.pdf', 30 * 1024 * 1024), undefined, 'x')).rejects.toThrow(/25 MB/);
    await expect(subirVersionDocumento(documento(), archivo('x.pdf', 0), undefined, 'x')).rejects.toThrow(/vacío/);
    expect(mocks.subir).not.toHaveBeenCalled();
  });

  it('si falla el registro, el archivo recién subido se borra y el error sigue su camino', async () => {
    mocks.escribirLote.mockRejectedValueOnce(new Error('Missing or insufficient permissions.'));
    await expect(subirVersionDocumento(documento(), archivo(), undefined, 'x')).rejects.toThrow(/permissions/);
    expect(mocks.subir).toHaveBeenCalledTimes(1);
    expect(mocks.borrar).toHaveBeenCalledWith(mocks.subir.mock.calls[0][0]);
  });

  it('si falla la subida no se escribe nada en Firestore', async () => {
    mocks.subir.mockRejectedValueOnce(new Error('storage/unauthorized'));
    await expect(subirVersionDocumento(documento(), archivo(), undefined, 'x')).rejects.toThrow(/unauthorized/);
    expect(mocks.escribirLote).not.toHaveBeenCalled();
  });
});

describe('documentos: crear con archivo', () => {
  it('crea el documento y sube su primer archivo', async () => {
    const r = await crearDocumentoConArchivo({ aliado: aliado() }, { tipo: 'Acta', nombre: 'Acta 1' }, archivo('acta.docx'), undefined, 'x@x.com');
    expect(r).toEqual({ id: 'red_campus_documentos-nuevo', conArchivo: true });
    expect(mocks.escribirLote).toHaveBeenCalledTimes(2);
  });

  it('si el archivo falla, el documento ya existe: se devuelve sin archivo en vez de perderlo', async () => {
    mocks.subir.mockRejectedValueOnce(new Error('sin red'));
    const r = await crearDocumentoConArchivo({ aliado: aliado() }, { tipo: 'Acta', nombre: 'Acta 1' }, archivo('acta.docx'), undefined, 'x@x.com');
    expect(r.conArchivo).toBe(false);
    expect(r.errorArchivo?.message).toMatch(/sin red/);
    expect(r.id).toBe('red_campus_documentos-nuevo');
  });

  it('un archivo inválido se rechaza antes de crear nada', async () => {
    await expect(crearDocumentoConArchivo({ aliado: aliado() }, { tipo: 'Acta', nombre: 'Acta 1' }, archivo('x.exe'), undefined, 'x')).rejects.toThrow(/no se admite/);
    expect(mocks.escribirLote).not.toHaveBeenCalled();
  });
});

describe('documentos: cambiar el estado', () => {
  it('rechazar exige motivo; con motivo, el evento lleva el id que calculan las reglas y el motivo', async () => {
    await expect(cambiarEstadoDocumento(documento({ estado: 'En revisión' }), 'Rechazado', 'x@x.com')).rejects.toBeInstanceOf(MotivoRequeridoError);
    await expect(cambiarEstadoDocumento(documento({ estado: 'En revisión' }), 'Rechazado', 'x@x.com', 'ab')).rejects.toBeInstanceOf(MotivoRequeridoError);
    expect(mocks.escribirLote).not.toHaveBeenCalled();
    await cambiarEstadoDocumento(documento({ estado: 'En revisión' }), 'Rechazado', 'Dir@x.com', 'Falta el anexo técnico');
    const marca = (documentoDe().data as { updatedAt: string }).updatedAt;
    expect(documentoDe().data).toMatchObject({ estado: 'Rechazado', motivoEstado: 'Falta el anexo técnico', actualizadoPor: 'dir@x.com' });
    expect(eventos()[0].id).toBe(idEventoDeCambio('d1', 'estado', marca));
    expect(eventos()[0].data).toMatchObject({ entidadTipo: 'Documento', accion: 'Cambio de estado', campo: 'estado', valorAnterior: 'En revisión', valorNuevo: 'Rechazado', motivo: 'Falta el anexo técnico' });
  });

  it('reabrir un documento bloqueado exige motivo', async () => {
    await expect(cambiarEstadoDocumento(documento({ estado: 'Aprobado' }), 'Borrador', 'x')).rejects.toBeInstanceOf(MotivoRequeridoError);
    await cambiarEstadoDocumento(documento({ estado: 'Firmado' }), 'En revisión', 'x', 'Cambia la cláusula quinta');
    expect(eventos()[0].data).toMatchObject({ valorAnterior: 'Firmado', valorNuevo: 'En revisión', motivo: 'Cambia la cláusula quinta' });
  });

  it('aprobar y mandar a revisión no piden motivo, pero dejan su evento', async () => {
    await cambiarEstadoDocumento(documento({ estado: 'En revisión' }), 'Aprobado', 'x');
    expect(documentoDe().data).toMatchObject({ estado: 'Aprobado' });
    expect(eventos()[0].data).toMatchObject({ valorNuevo: 'Aprobado' });
    expect(eventos()[0].data).not.toHaveProperty('motivo');
    await cambiarEstadoDocumento(documento(), 'En revisión', 'x', 'Listo para revisar');
    expect(eventos(1)[0].data).toMatchObject({ valorNuevo: 'En revisión', motivo: 'Listo para revisar' });
  });

  it('no hace nada si el estado es el mismo, y rechaza uno que no existe', async () => {
    await cambiarEstadoDocumento(documento(), 'Borrador', 'x');
    expect(mocks.escribirLote).not.toHaveBeenCalled();
    await expect(cambiarEstadoDocumento(documento(), 'Inventado' as never, 'x')).rejects.toThrow(/estado/);
  });
});

describe('documentos: editar y eliminar', () => {
  it('cambiar el nombre deja su evento; el documento bloqueado no se edita', async () => {
    await actualizarDocumento(documento(), { nombre: ' Convenio marco v2 ' }, aliado(), 'x@x.com');
    expect(documentoDe().data).toMatchObject({ nombre: 'Convenio marco v2' });
    expect(eventos()[0].data).toMatchObject({ campo: 'nombre', valorAnterior: 'Convenio marco', valorNuevo: 'Convenio marco v2' });
    await expect(actualizarDocumento(documento({ estado: 'Aprobado' }), { nombre: 'x' }, aliado(), 'x')).rejects.toThrow(/reábrelo/);
  });

  it('el presupuesto sigue sin lista de quién lo ve aunque se edite', async () => {
    await actualizarDocumento(documento({ tipo: 'Presupuesto', visiblePara: [] }), { proyecto: proyecto() }, aliado(), 'x');
    expect(documentoDe().data).toMatchObject({ visiblePara: [] });
  });

  it('pasarlo a un proyecto recalcula quién lo ve; quitarlo vuelve al equipo del aliado', async () => {
    await actualizarDocumento(documento(), { proyecto: proyecto() }, aliado(), 'x');
    expect(documentoDe().data).toMatchObject({ proyectoId: 'p1', visiblePara: ['otro@campuslands.com'] });
    await actualizarDocumento(documento({ proyectoId: 'p1' }), { proyecto: null }, aliado(), 'x');
    expect(documentoDe(1).data).toMatchObject({ visiblePara: ['lider@campuslands.com', 'gestor@campuslands.com'] });
    await expect(actualizarDocumento(documento(), { proyecto: proyecto({ aliadoId: 'otro' }) }, aliado(), 'x')).rejects.toThrow(/no es de ese aliado/);
  });

  it('eliminar exige motivo, deja el evento con el id de las reglas y borra los archivos de todas las versiones', async () => {
    const d = documento({ estado: 'Rechazado', versiones: [version(2), version(1)] });
    await expect(eliminarDocumento(d, '', 'x')).rejects.toBeInstanceOf(MotivoRequeridoError);
    expect(mocks.escribirLote).not.toHaveBeenCalled();
    await eliminarDocumento(d, 'Se subió por error', 'Lider@x.com');
    expect(documentoDe().tipo).toBe('eliminar');
    expect(eventos()[0].id).toBe(idEventoDeEliminacion('d1'));
    expect(eventos()[0].data).toMatchObject({ accion: 'Eliminación', motivo: 'Se subió por error', valorAnterior: 'Convenio: Convenio marco · Rechazado · 2 versión(es)' });
    expect(mocks.borrar.mock.calls.map((c) => c[0]).sort()).toEqual([version(1).ruta, version(2).ruta].sort());
  });

  it('si no se puede borrar un archivo, el documento igual se eliminó y no se lanza error', async () => {
    mocks.borrar.mockRejectedValue(new Error('not-found'));
    const aviso = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    await expect(eliminarDocumento(documento({ versiones: [version(1)] }), 'Duplicado', 'x')).resolves.toBeUndefined();
    expect(aviso).toHaveBeenCalled();
    aviso.mockRestore();
  });
});

describe('documentos: visibilidad al reasignar', () => {
  it('se recalcula para cada documento menos los presupuestos', () => {
    const ops = operacionesVisibilidadDocumentos([{ id: 'd1', tipo: 'Convenio' }, { id: 'd2', tipo: 'Presupuesto' }, { id: 'd3', tipo: 'Informe' }], ['nuevo@x.com']);
    expect(ops.map((o) => (o as Operacion).id)).toEqual(['d1', 'd3']);
    expect(ops[0]).toMatchObject({ tipo: 'actualizar', coleccion: 'red_campus_documentos', data: { visiblePara: ['nuevo@x.com'] } });
  });
});

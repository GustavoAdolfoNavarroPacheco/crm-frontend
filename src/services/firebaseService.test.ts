import { beforeEach, describe, expect, it, vi } from 'vitest';

const { lotes, contador } = vi.hoisted(() => ({
  lotes: [] as { set: ReturnType<typeof vi.fn>; update: ReturnType<typeof vi.fn>; delete: ReturnType<typeof vi.fn>; commit: ReturnType<typeof vi.fn> }[],
  contador: { n: 0 },
}));

vi.mock('@/firebase', () => ({ db: { __db: true } }));
vi.mock('firebase/firestore', async (importarOriginal) => {
  const real = await importarOriginal<typeof import('firebase/firestore')>();
  return {
    ...real, // se conservan Timestamp, etc.: son clases puras, no tocan la red
    collection: vi.fn((_db: unknown, nombre: string) => ({ __col: nombre })),
    doc: vi.fn((base: object, ...ruta: string[]) =>
      '__col' in base ? { id: `auto-${++contador.n}`, path: (base as { __col: string }).__col } : { id: ruta[ruta.length - 1], path: ruta.join('/') }),
    query: vi.fn((base: object, ...restricciones: unknown[]) => ({ __query: true, base, restricciones })),
    orderBy: vi.fn((campo: string, direccion: string) => ({ campo, direccion })),
    addDoc: vi.fn().mockResolvedValue({ id: 'doc-nuevo' }),
    setDoc: vi.fn().mockResolvedValue(undefined),
    updateDoc: vi.fn().mockResolvedValue(undefined),
    deleteDoc: vi.fn().mockResolvedValue(undefined),
    onSnapshot: vi.fn(() => () => {}),
    increment: vi.fn((n: number) => ({ __incremento: n })),
    writeBatch: vi.fn(() => {
      const lote = { set: vi.fn(), update: vi.fn(), delete: vi.fn(), commit: vi.fn().mockResolvedValue(undefined) };
      lotes.push(lote);
      return lote;
    }),
  };
});

import { Timestamp, addDoc, deleteDoc, onSnapshot, orderBy, setDoc, updateDoc } from 'firebase/firestore';
import {
  addItem, convertDoc, convertFirestoreData, deleteItem, escribirLote, incrementField, nuevoIdDocumento, sanitizeForFirestore,
  setItem, subscribeToCollection, subscribeToDoc, updateItem, type OperacionLote,
} from './firebaseService';

beforeEach(() => {
  vi.clearAllMocks();
  lotes.length = 0;
  contador.n = 0;
});

describe('convertFirestoreData', () => {
  it('convierte los Timestamp en Date, también dentro de objetos y listas', () => {
    const t = Timestamp.fromDate(new Date('2026-10-05T10:00:00Z'));
    const r = convertFirestoreData({ fecha: t, lista: [t, { anidada: t }], texto: 'a', n: 3, nulo: null }) as Record<string, unknown>;
    expect(r.fecha).toEqual(new Date('2026-10-05T10:00:00Z'));
    expect((r.lista as unknown[])[0]).toBeInstanceOf(Date);
    expect(((r.lista as unknown[])[1] as { anidada: unknown }).anidada).toBeInstanceOf(Date);
    expect(r).toMatchObject({ texto: 'a', n: 3, nulo: null });
  });

  it('deja intactos null, undefined, primitivos y las fechas que ya son Date', () => {
    const d = new Date('2026-01-01');
    expect(convertFirestoreData(null)).toBeNull();
    expect(convertFirestoreData(undefined)).toBeUndefined();
    expect(convertFirestoreData(5)).toBe(5);
    expect(convertFirestoreData(d)).toBe(d);
  });
});

describe('sanitizeForFirestore', () => {
  it('elimina los undefined (Firestore los rechaza), en cualquier nivel y dentro de listas', () => {
    expect(sanitizeForFirestore({ a: 1, b: undefined, c: { d: undefined, e: 'x' }, f: [{ g: undefined, h: 2 }] }))
      .toEqual({ a: 1, c: { e: 'x' }, f: [{ h: 2 }] });
  });

  it('conserva null (sirve para borrar un dato guardado) y no recorre Date ni Timestamp', () => {
    const d = new Date('2026-02-02');
    const t = Timestamp.now();
    const r = sanitizeForFirestore({ borrar: null, d, t }) as { borrar: null; d: Date; t: Timestamp };
    expect(r.borrar).toBeNull();
    expect(r.d).toBe(d);
    expect(r.t).toBe(t);
  });
});

describe('convertDoc', () => {
  const snapshot = (data: object | undefined, id = 'abc') => ({ id, data: () => data }) as unknown as Parameters<typeof convertDoc>[0];

  it('devuelve los datos con el id del documento y las fechas convertidas', () => {
    const r = convertDoc<{ id: string; nombre: string; creado: Date }>(snapshot({ nombre: 'Ana', creado: Timestamp.fromDate(new Date('2026-03-03T00:00:00Z')) }));
    expect(r).toEqual({ id: 'abc', nombre: 'Ana', creado: new Date('2026-03-03T00:00:00Z') });
  });

  it('el id del documento manda sobre un campo `id` guardado en los datos', () => {
    expect(convertDoc<{ id: string }>(snapshot({ id: 'otro' }, 'real')).id).toBe('real');
  });

  it('un documento sin datos devuelve solo el id', () => {
    expect(convertDoc(snapshot(undefined, 'solo-id'))).toEqual({ id: 'solo-id' });
  });
});

describe('escrituras', () => {
  it('addItem guarda los datos saneados con createdAt y devuelve la referencia del documento', async () => {
    const ref = await addItem('empresas', { nombre: 'Acme', sector: undefined });
    expect(ref).toEqual({ id: 'doc-nuevo' });
    const [coleccion, datos] = vi.mocked(addDoc).mock.calls[0] as unknown as [{ __col: string }, Record<string, unknown>];
    expect(coleccion.__col).toBe('empresas');
    expect(datos).not.toHaveProperty('sector');
    expect(datos.nombre).toBe('Acme');
    expect(datos.createdAt).toBeInstanceOf(Timestamp);
  });

  it('updateItem sanea y actualiza el documento indicado', async () => {
    await updateItem('empresas', 'e1', { nombre: 'Nueva', notas: undefined, borrado: null });
    const [referencia, datos] = vi.mocked(updateDoc).mock.calls[0] as unknown as [{ path: string }, Record<string, unknown>];
    expect(referencia.path).toBe('empresas/e1');
    expect(datos).toEqual({ nombre: 'Nueva', borrado: null });
  });

  it('setItem combina (merge) por defecto y admite otras opciones', async () => {
    await setItem('config', 'c1', { a: 1, b: undefined });
    expect(vi.mocked(setDoc).mock.calls[0][1]).toEqual({ a: 1 });
    expect(vi.mocked(setDoc).mock.calls[0][2]).toEqual({ merge: true });
    await setItem('config', 'c1', { a: 2 }, { merge: false });
    expect(vi.mocked(setDoc).mock.calls[1][2]).toEqual({ merge: false });
  });

  it('deleteItem elimina el documento', async () => {
    await deleteItem('empresas', 'e9');
    expect((vi.mocked(deleteDoc).mock.calls[0][0] as { path: string }).path).toBe('empresas/e9');
  });

  it('incrementField usa un incremento atómico en vez de leer y reescribir', async () => {
    await incrementField('formaciones', 'f1', 'personasActuales', 1);
    expect(vi.mocked(updateDoc).mock.calls[0][1]).toEqual({ personasActuales: { __incremento: 1 } });
  });

  it('nuevoIdDocumento genera un id sin escribir nada', () => {
    expect(nuevoIdDocumento('agendamientos')).toBe('auto-1');
    expect(addDoc).not.toHaveBeenCalled();
    expect(setDoc).not.toHaveBeenCalled();
  });
});

describe('escribirLote', () => {
  it('reparte las operaciones en tandas de 500 (un commit por tanda) y devuelve los ids creados en orden', async () => {
    const operaciones: OperacionLote[] = Array.from({ length: 1203 }, (_, i) => ({ tipo: 'crear', coleccion: 'x', data: { i } }));
    const ids = await escribirLote(operaciones);
    expect(lotes).toHaveLength(3);
    expect(lotes.map((l) => l.set.mock.calls.length)).toEqual([500, 500, 203]);
    lotes.forEach((l) => expect(l.commit).toHaveBeenCalledTimes(1));
    expect(ids).toHaveLength(1203);
    expect(ids[0]).toBe('auto-1');
    expect(ids[1202]).toBe('auto-1203');
  });

  it('mezcla crear (con id propio o generado), actualizar y eliminar en el mismo lote', async () => {
    const ids = await escribirLote([
      { tipo: 'crear', coleccion: 'a', data: { n: 1, vacio: undefined }, id: 'mi-id' },
      { tipo: 'actualizar', coleccion: 'b', id: 'b1', data: { n: 2, vacio: undefined } },
      { tipo: 'eliminar', coleccion: 'c', id: 'c1' },
    ]);
    expect(ids).toEqual(['mi-id']);
    const [lote] = lotes;
    const [refCreada, datosCreados] = lote.set.mock.calls[0] as [{ path: string }, Record<string, unknown>];
    expect(refCreada.path).toBe('a/mi-id');
    expect(datosCreados).not.toHaveProperty('vacio');
    expect(datosCreados.createdAt).toBeInstanceOf(Timestamp);
    expect((lote.update.mock.calls[0][0] as { path: string }).path).toBe('b/b1');
    expect(lote.update.mock.calls[0][1]).toEqual({ n: 2 });
    expect((lote.delete.mock.calls[0][0] as { path: string }).path).toBe('c/c1');
  });

  it('incrementar suma en el servidor dentro del lote, sin sanitizar el incremento (el mock de increment lo marca)', async () => {
    await escribirLote([{ tipo: 'incrementar', coleccion: 'formaciones', id: 'f1', campo: 'personasActuales', cantidad: 1 }]);
    const [lote] = lotes;
    expect(lote.update).toHaveBeenCalledTimes(1);
    expect((lote.update.mock.calls[0][0] as { path: string }).path).toBe('formaciones/f1');
    // Si pasara por sanitizeForFirestore, el incremento (un objeto con prototipo) se perdería y quedaría `{}`.
    expect(lote.update.mock.calls[0][1]).toEqual({ personasActuales: { __incremento: 1 } });
  });

  it('sin operaciones no abre ningún lote', async () => {
    expect(await escribirLote([])).toEqual([]);
    expect(lotes).toHaveLength(0);
  });
});

describe('suscripciones', () => {
  it('subscribeToCollection ordena de más reciente a más antiguo si se indica un campo y entrega los documentos convertidos', () => {
    const alRecibir = vi.fn();
    subscribeToCollection('empresas', alRecibir, 'createdAt');
    expect(orderBy).toHaveBeenCalledWith('createdAt', 'desc');

    const [, observador] = vi.mocked(onSnapshot).mock.calls[0] as unknown as [unknown, (s: unknown) => void];
    observador({ docs: [{ id: 'e1', data: () => ({ nombre: 'A' }) }, { id: 'e2', data: () => ({ nombre: 'B' }) }] });
    expect(alRecibir).toHaveBeenCalledWith([{ id: 'e1', nombre: 'A' }, { id: 'e2', nombre: 'B' }]);
  });

  it('subscribeToCollection sin campo de orden no agrega orderBy', () => {
    subscribeToCollection('empresas', vi.fn());
    expect(orderBy).not.toHaveBeenCalled();
  });

  it('subscribeToDoc entrega el documento o null si no existe', () => {
    const alRecibir = vi.fn();
    subscribeToDoc('empresas', 'e1', alRecibir);
    const [, observador] = vi.mocked(onSnapshot).mock.calls[0] as unknown as [unknown, (s: unknown) => void];
    observador({ exists: () => true, id: 'e1', data: () => ({ nombre: 'A' }) });
    observador({ exists: () => false, id: 'e1', data: () => undefined });
    expect(alRecibir).toHaveBeenNthCalledWith(1, { id: 'e1', nombre: 'A' });
    expect(alRecibir).toHaveBeenNthCalledWith(2, null);
  });

  it('devuelve la función para cancelar la suscripción', () => {
    const cancelar = () => {};
    vi.mocked(onSnapshot).mockReturnValueOnce(cancelar);
    expect(subscribeToCollection('x', vi.fn())).toBe(cancelar);
  });
});

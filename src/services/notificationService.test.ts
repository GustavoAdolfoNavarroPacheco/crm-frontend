import { beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({
  existentes: new Set<string>(),
  consultas: [] as string[][],
  transacciones: [] as string[],
}));

vi.mock('@/firebase', () => ({ db: { __db: true } }));
vi.mock('@/services/firebaseService', () => ({ addItem: vi.fn(), setItem: vi.fn(), convertDoc: vi.fn() }));
vi.mock('firebase/firestore', () => ({
  collection: (_db: unknown, nombre: string) => ({ nombre }),
  doc: (_db: unknown, _col: string, id: string) => ({ id }),
  query: (_c: unknown, filtro: { ids: string[] }) => filtro,
  where: (_campo: unknown, _op: string, ids: string[]) => ({ ids }),
  documentId: () => '__name__',
  orderBy: vi.fn(), limit: vi.fn(), onSnapshot: vi.fn(), updateDoc: vi.fn(), arrayUnion: vi.fn(), arrayRemove: vi.fn(), writeBatch: vi.fn(),
  Timestamp: { now: () => ({ __ahora: true }) },
  getDocs: async (filtro: { ids: string[] }) => {
    m.consultas.push(filtro.ids);
    const docs = filtro.ids.filter((id) => m.existentes.has(id)).map((id) => ({ id }));
    return { forEach: (f: (d: { id: string }) => void) => docs.forEach(f) };
  },
  runTransaction: async (_db: unknown, fn: (tx: { get: (ref: { id: string }) => Promise<{ exists: () => boolean }>; set: (ref: { id: string }) => void }) => Promise<void>) => {
    await fn({ get: async (ref) => ({ exists: () => m.existentes.has(ref.id) }), set: (ref) => { m.transacciones.push(ref.id); } });
  },
}));

import { crearNotificacionesSiNoExisten } from './notificationService';

const item = (n: number) => ({ id: `a${n}`, data: { tipo: 'tech_leap_tarea_vencida', mensaje: `m${n}`, visibilidad: 'todos', creadoPor: 'sistema' } as never });

describe('crearNotificacionesSiNoExisten', () => {
  beforeEach(() => { m.existentes = new Set(); m.consultas = []; m.transacciones = []; });

  it('consulta de 30 en 30 en vez de abrir una transacción por alerta', async () => {
    await crearNotificacionesSiNoExisten(Array.from({ length: 65 }, (_, i) => item(i)));
    expect(m.consultas.map((c) => c.length)).toEqual([30, 30, 5]);
  });

  it('solo crea las que faltan; las que ya existen no abren ninguna transacción', async () => {
    m.existentes = new Set(['a0', 'a2']);
    await crearNotificacionesSiNoExisten([item(0), item(1), item(2), item(3)]);
    expect(m.transacciones).toEqual(['a1', 'a3']);
  });

  it('si todas existen, solo hace la consulta de comprobación', async () => {
    m.existentes = new Set(['a0', 'a1']);
    await crearNotificacionesSiNoExisten([item(0), item(1)]);
    expect(m.consultas).toHaveLength(1);
    expect(m.transacciones).toEqual([]);
  });

  it('sin alertas no hace ninguna petición', async () => {
    await crearNotificacionesSiNoExisten([]);
    expect(m.consultas).toEqual([]);
  });
});

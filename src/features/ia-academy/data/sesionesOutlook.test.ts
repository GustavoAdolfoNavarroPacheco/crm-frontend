import { beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({
  addItem: vi.fn(),
  updateItem: vi.fn(),
  deleteItem: vi.fn(),
  getDoc: vi.fn(),
  getDocs: vi.fn(),
  crear: vi.fn(),
  actualizar: vi.fn(),
  eliminar: vi.fn(),
  listo: vi.fn(),
  toastWarning: vi.fn(),
}));

vi.mock('@/firebase', () => ({ db: { __db: true }, storage: {} }));
vi.mock('firebase/firestore', () => ({
  collection: (_db: unknown, nombre: string) => ({ nombre }),
  doc: (_db: unknown, coleccion: string, id: string) => ({ ruta: `${coleccion}/${id}` }),
  getDoc: m.getDoc,
  getDocs: m.getDocs,
  query: (...args: unknown[]) => args,
  where: (...args: unknown[]) => args,
  deleteDoc: vi.fn(),
}));
vi.mock('firebase/storage', () => ({ ref: vi.fn(), uploadBytes: vi.fn(), getDownloadURL: vi.fn(), deleteObject: vi.fn() }));
vi.mock('@/lib/toast', () => ({ toast: { warning: m.toastWarning } }));
vi.mock('@/services/firebaseService', () => ({
  subscribeToCollection: vi.fn(),
  addItem: m.addItem,
  updateItem: m.updateItem,
  deleteItem: m.deleteItem,
}));
vi.mock('./asistenciaStore', () => ({ eliminarAsistenciaPorSesiones: vi.fn().mockResolvedValue(undefined) }));
vi.mock('./microsoftGraphService', async () => {
  const real = await vi.importActual<typeof import('./microsoftGraphService')>('./microsoftGraphService');
  return {
    ...real,
    crearEventoOutlook: m.crear,
    actualizarEventoOutlook: m.actualizar,
    eliminarEventoOutlook: m.eliminar,
    outlookListoParaAutoSync: m.listo,
  };
});

import { addSesion, bulkUpdateSesiones, deleteSesion, sincronizarSesionConOutlook, updateSesion } from './sesionesStore';
import { EventoOutlookNoEncontradoError, MicrosoftAuthExpiredError, MicrosoftNoConectadoError } from './microsoftGraphService';
import type { Sesion } from './formacionesData';

const sesionBase = {
  nombre: 'Taller de Agentes',
  fecha: '31 ago 2026',
  horaInicio: '09:00',
  horaFin: '11:00',
  modalidad: 'Virtual',
  responsable: 'Ana',
  ubicacion: 'Teams',
} as unknown as Omit<Sesion, 'id'>;

const sesionConEvento = (extra: Partial<Sesion> = {}) =>
  ({ id: 's1', ...sesionBase, outlookEventId: 'AAMk-real', teamsMeetingUrl: 'https://teams.microsoft.com/l/real', outlookSincronizado: true, ...extra }) as Sesion;

const docExistente = (data: unknown) => ({ exists: () => true, data: () => data });

beforeEach(() => {
  for (const mock of Object.values(m)) mock.mockReset();
  m.addItem.mockResolvedValue({ id: 'nueva' });
  m.updateItem.mockResolvedValue(undefined);
  m.deleteItem.mockResolvedValue(undefined);
  m.getDocs.mockResolvedValue({ docs: [] });
  m.listo.mockResolvedValue(true);
  m.crear.mockResolvedValue({ outlookEventId: 'AAMk-nuevo', teamsMeetingUrl: 'https://teams.microsoft.com/l/nuevo', webLink: 'w' });
  m.actualizar.mockResolvedValue({ outlookEventId: 'AAMk-real', teamsMeetingUrl: null, webLink: 'w' });
  m.eliminar.mockResolvedValue(undefined);
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

describe('addSesion — Outlook', () => {
  it('con la integración lista crea el evento real y guarda su id y su enlace de Teams', async () => {
    await addSesion(sesionBase);
    expect(m.crear).toHaveBeenCalledTimes(1);
    expect(m.addItem).toHaveBeenCalledWith(
      'ia_academy_sesiones',
      expect.objectContaining({ outlookEventId: 'AAMk-nuevo', teamsMeetingUrl: 'https://teams.microsoft.com/l/nuevo', outlookSincronizado: true }),
    );
    expect(m.addItem.mock.calls[0][1].ultimoSyncOutlook).toEqual(expect.any(String));
  });

  it('sin integración lista (desconectada, sin token o sin autoSync) NO inventa ningún evento', async () => {
    m.listo.mockResolvedValue(false);
    await addSesion(sesionBase);
    expect(m.crear).not.toHaveBeenCalled();
    expect(m.addItem.mock.calls[0][1]).toMatchObject({
      outlookEventId: null,
      teamsMeetingUrl: null,
      outlookSincronizado: false,
      ultimoSyncOutlook: null,
    });
  });

  it('si Outlook falla, la sesión se guarda igual y se avisa', async () => {
    m.crear.mockRejectedValue(new Error('Graph caído'));
    await addSesion(sesionBase);
    expect(m.addItem).toHaveBeenCalledTimes(1);
    expect(m.addItem.mock.calls[0][1]).toMatchObject({ outlookEventId: null, outlookSincronizado: false });
    expect(m.toastWarning).toHaveBeenCalledWith('No se pudo crear el evento en Outlook', { description: 'Graph caído' });
  });

  it('si el token expiró, el aviso pide reconectar', async () => {
    m.crear.mockRejectedValue(new MicrosoftAuthExpiredError('expiró'));
    await addSesion(sesionBase);
    expect(m.toastWarning).toHaveBeenCalledWith('La conexión con Microsoft expiró', expect.objectContaining({ description: expect.stringContaining('Reconéctala') }));
  });

  it('descarta el id y el enlace inventados por el antiguo modo de demostración (p. ej. al duplicar una sesión)', async () => {
    m.listo.mockResolvedValue(false);
    await addSesion({
      ...sesionBase,
      outlookEventId: 'ms_evt_1760000000000_abc123',
      teamsMeetingUrl: 'https://teams.microsoft.com/l/meetup-join/19%3ameeting_ms_evt_1760000000000_abc123%40thread.v2/0',
      outlookSincronizado: true,
    });
    expect(m.addItem.mock.calls[0][1]).toMatchObject({ outlookEventId: null, teamsMeetingUrl: null, outlookSincronizado: false });
  });
});

describe('updateSesion — Outlook', () => {
  it('un cambio que no viaja en el evento (estado) no toca Outlook ni lee la sesión', async () => {
    await updateSesion('s1', { estado: 'Realizada' });
    expect(m.getDoc).not.toHaveBeenCalled();
    expect(m.actualizar).not.toHaveBeenCalled();
    expect(m.updateItem).toHaveBeenCalledWith('ia_academy_sesiones', 's1', { estado: 'Realizada' });
  });

  it('un cambio de horario actualiza el evento con la sesión COMPLETA (no solo el campo cambiado)', async () => {
    m.getDoc.mockResolvedValue(docExistente(sesionConEvento()));
    await updateSesion('s1', { horaInicio: '10:00' });
    expect(m.actualizar).toHaveBeenCalledTimes(1);
    const [eventId, sesion] = m.actualizar.mock.calls[0];
    expect(eventId).toBe('AAMk-real');
    expect(sesion).toMatchObject({ nombre: 'Taller de Agentes', horaInicio: '10:00', horaFin: '11:00', fecha: '31 ago 2026' });
    expect(m.updateItem.mock.calls[0][2]).toMatchObject({ horaInicio: '10:00', outlookSincronizado: true, ultimoSyncOutlook: expect.any(String) });
  });

  it('sin integración lista el evento queda marcado como desactualizado', async () => {
    m.getDoc.mockResolvedValue(docExistente(sesionConEvento()));
    m.listo.mockResolvedValue(false);
    await updateSesion('s1', { ubicacion: 'Sala 2' });
    expect(m.actualizar).not.toHaveBeenCalled();
    expect(m.updateItem.mock.calls[0][2]).toMatchObject({ ubicacion: 'Sala 2', outlookSincronizado: false });
  });

  it('si actualizar el evento falla, la sesión se guarda, se avisa y queda desactualizada', async () => {
    m.getDoc.mockResolvedValue(docExistente(sesionConEvento()));
    m.actualizar.mockRejectedValue(new EventoOutlookNoEncontradoError('no existe'));
    await updateSesion('s1', { nombre: 'Otro nombre' });
    expect(m.updateItem.mock.calls[0][2]).toMatchObject({ nombre: 'Otro nombre', outlookSincronizado: false });
    expect(m.toastWarning).toHaveBeenCalledWith('No se pudo actualizar el evento en Outlook', expect.any(Object));
  });

  it('una sesión sin evento, o con un evento del modo de demostración, no se toca en Outlook', async () => {
    m.getDoc.mockResolvedValueOnce(docExistente(sesionConEvento({ outlookEventId: null })));
    await updateSesion('s1', { nombre: 'A' });
    m.getDoc.mockResolvedValueOnce(docExistente(sesionConEvento({ outlookEventId: 'ms_evt_1760000000000_abc123' })));
    await updateSesion('s1', { nombre: 'B' });
    expect(m.actualizar).not.toHaveBeenCalled();
    expect(m.listo).not.toHaveBeenCalled();
    expect(m.updateItem.mock.calls[0][2]).toEqual({ nombre: 'A' });
    expect(m.updateItem.mock.calls[1][2]).toEqual({ nombre: 'B' });
  });
});

describe('deleteSesion — Outlook', () => {
  it('elimina el evento real de Outlook', async () => {
    await deleteSesion('s1', undefined, 'AAMk-real');
    expect(m.eliminar).toHaveBeenCalledWith('AAMk-real');
    expect(m.deleteItem).toHaveBeenCalledWith('ia_academy_sesiones', 's1');
  });

  it('un id del modo de demostración no se envía a Microsoft', async () => {
    await deleteSesion('s1', undefined, 'ms_evt_1760000000000_abc123');
    expect(m.eliminar).not.toHaveBeenCalled();
    expect(m.deleteItem).toHaveBeenCalled();
  });

  it('sin conexión con Microsoft la sesión se elimina igual y se avisa de que el evento sigue en Outlook', async () => {
    m.eliminar.mockRejectedValue(new MicrosoftNoConectadoError('sin token'));
    await deleteSesion('s1', undefined, 'AAMk-real');
    expect(m.deleteItem).toHaveBeenCalledTimes(1);
    expect(m.toastWarning).toHaveBeenCalledWith('La sesión se eliminó, pero su evento sigue en Outlook', expect.any(Object));
  });
});

describe('sincronizarSesionConOutlook (manual)', () => {
  it('con evento real lo actualiza y conserva el enlace de Teams si Graph no lo devuelve', async () => {
    const res = await sincronizarSesionConOutlook(sesionConEvento(), 'Bootcamp', ['a@x.com']);
    expect(m.actualizar).toHaveBeenCalledWith('AAMk-real', expect.objectContaining({ id: 's1' }), 'Bootcamp', ['a@x.com']);
    expect(m.crear).not.toHaveBeenCalled();
    expect(res.outlookEventId).toBe('AAMk-real');
    expect(m.updateItem.mock.calls[0][2]).toMatchObject({
      outlookEventId: 'AAMk-real',
      teamsMeetingUrl: 'https://teams.microsoft.com/l/real',
      outlookSincronizado: true,
    });
  });

  it('si el evento ya no existe en el calendario, crea uno nuevo', async () => {
    m.actualizar.mockRejectedValue(new EventoOutlookNoEncontradoError('no existe'));
    await sincronizarSesionConOutlook(sesionConEvento(), 'Bootcamp');
    expect(m.crear).toHaveBeenCalledTimes(1);
    expect(m.updateItem.mock.calls[0][2]).toMatchObject({ outlookEventId: 'AAMk-nuevo', outlookSincronizado: true });
  });

  it('sin evento, o con uno del modo de demostración, crea uno real y reemplaza el id inventado', async () => {
    await sincronizarSesionConOutlook(sesionConEvento({ outlookEventId: 'ms_evt_1760000000000_abc123', teamsMeetingUrl: 'https://teams.microsoft.com/l/meetup-join/19%3ameeting_ms_evt_1760000000000_abc123%40thread.v2/0' }), 'Bootcamp');
    expect(m.actualizar).not.toHaveBeenCalled();
    expect(m.crear).toHaveBeenCalledTimes(1);
    expect(m.updateItem.mock.calls[0][2]).toMatchObject({ outlookEventId: 'AAMk-nuevo', teamsMeetingUrl: 'https://teams.microsoft.com/l/nuevo' });
  });

  it('otros errores (p. ej. token expirado) se propagan a la pantalla y no escriben nada', async () => {
    m.actualizar.mockRejectedValue(new MicrosoftAuthExpiredError('expiró'));
    await expect(sincronizarSesionConOutlook(sesionConEvento(), 'Bootcamp')).rejects.toBeInstanceOf(MicrosoftAuthExpiredError);
    expect(m.updateItem).not.toHaveBeenCalled();
  });
});

describe('bulkUpdateSesiones', () => {
  it('si el cambio en lote toca algo del evento, las sesiones quedan «sin sincronizar»', async () => {
    await bulkUpdateSesiones(['s1', 's2'], { responsable: 'Luis' });
    expect(m.updateItem).toHaveBeenCalledTimes(2);
    for (const llamada of m.updateItem.mock.calls) {
      expect(llamada[2]).toMatchObject({ responsable: 'Luis', outlookSincronizado: false });
    }
  });

  it('un cambio en lote que no viaja en el evento no marca nada', async () => {
    await bulkUpdateSesiones(['s1'], { estado: 'Realizada' });
    expect(m.updateItem.mock.calls[0][2]).toEqual({ estado: 'Realizada' });
  });
});

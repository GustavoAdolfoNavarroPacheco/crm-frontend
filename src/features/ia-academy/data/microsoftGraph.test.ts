import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';

const fs = vi.hoisted(() => ({
  setDoc: vi.fn(),
  getDoc: vi.fn(),
  updateDoc: vi.fn(),
}));

vi.mock('@/firebase', () => ({ db: { __db: true } }));
vi.mock('firebase/firestore', () => ({
  deleteField: () => '__borrar__',
  doc: (_db: unknown, coleccion: string, id: string) => ({ ruta: `${coleccion}/${id}` }),
  getDoc: fs.getDoc,
  onSnapshot: vi.fn(),
  setDoc: fs.setDoc,
  updateDoc: fs.updateDoc,
}));

import { establecerTokenGraph } from '@/services/microsoftGraphToken';
import {
  actualizarEventoOutlook,
  buildGraphEventPayload,
  conectarOutlook,
  crearEventoOutlook,
  crearEventoPrueba,
  DEFAULT_OUTLOOK_STATE,
  eliminarEventoOutlook,
  esEventoSimulado,
  EventoOutlookNoEncontradoError,
  MicrosoftAuthExpiredError,
  MicrosoftNoConectadoError,
  MicrosoftPermisoDenegadoError,
  outlookListoParaAutoSync,
  perfilMicrosoft,
  teamsUrlReal,
  ZONA_HORARIA_GRAPH,
} from './microsoftGraphService';
import { Sesion } from './formacionesData';

const fetchMock = vi.fn();

const respuesta = (estado: number, cuerpo: unknown = {}) =>
  ({
    ok: estado >= 200 && estado < 300,
    status: estado,
    statusText: `HTTP ${estado}`,
    json: async () => cuerpo,
  }) as Response;

const sesionVirtual: Partial<Sesion> = {
  nombre: 'Prompt Engineering Avanzado',
  descripcion: 'Clase magistral sobre Chain-of-Thought',
  fecha: '31 ago 2026',
  horaInicio: '08:00',
  horaFin: '10:00',
  modalidad: 'Virtual',
  responsable: 'Jorge Cristancho',
  ubicacion: 'Microsoft Teams',
};

beforeEach(() => {
  fetchMock.mockReset();
  fs.setDoc.mockReset().mockResolvedValue(undefined);
  fs.getDoc.mockReset();
  fs.updateDoc.mockReset();
  vi.stubGlobal('fetch', fetchMock);
  establecerTokenGraph('token-de-prueba');
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  establecerTokenGraph(null);
});

describe('estado y payload', () => {
  it('arranca desconectado y sin sincronización automática', () => {
    expect(DEFAULT_OUTLOOK_STATE.conectado).toBe(false);
    expect(DEFAULT_OUTLOOK_STATE.emailConectado).toBe(null);
    expect(DEFAULT_OUTLOOK_STATE.autoSync).toBe(false);
    expect('modoSimulado' in DEFAULT_OUTLOOK_STATE).toBe(false);
  });

  it('construye el evento de una sesión virtual con Teams y descarta correos inválidos', () => {
    const payload = buildGraphEventPayload(sesionVirtual, 'AI Mastery 2026', [
      'estudiante1@campuslands.com',
      'estudiante2@campuslands.com',
      'email-invalido',
    ]);

    expect(payload.subject).toBe('[IA Academy] AI Mastery 2026 · Prompt Engineering Avanzado');
    expect(payload.start).toEqual({ dateTime: '2026-08-31T08:00:00', timeZone: ZONA_HORARIA_GRAPH });
    expect(payload.end).toEqual({ dateTime: '2026-08-31T10:00:00', timeZone: ZONA_HORARIA_GRAPH });
    expect(ZONA_HORARIA_GRAPH).toBe('SA Pacific Standard Time');
    expect(payload.isOnlineMeeting).toBe(true);
    expect(payload.onlineMeetingProvider).toBe('teamsForBusiness');
    expect(payload.body.content).toContain('Jorge Cristancho');
    expect(payload.attendees?.map((a) => a.emailAddress.address)).toEqual([
      'estudiante1@campuslands.com',
      'estudiante2@campuslands.com',
    ]);
  });

  it('una sesión presencial no pide reunión de Teams', () => {
    const payload = buildGraphEventPayload(
      { nombre: 'Laboratorio', fecha: '1 sep 2026', horaInicio: '14:00', horaFin: '17:00', modalidad: 'Presencial', ubicacion: 'Sede - Lab 3' },
      'Robótica e IA',
    );
    expect(payload.isOnlineMeeting).toBe(false);
    expect(payload.onlineMeetingProvider).toBeUndefined();
    expect(payload.location?.displayName).toBe('Sede - Lab 3');
    expect(payload.attendees).toBeUndefined();
  });

  it('escapa el HTML de los textos que escribe la persona', () => {
    const payload = buildGraphEventPayload(
      { ...sesionVirtual, nombre: '<script>alert(1)</script>', descripcion: 'a & b "c"' },
      '<img src=x onerror=1>',
    );
    expect(payload.body.content).not.toContain('<script>');
    expect(payload.body.content).not.toContain('<img');
    expect(payload.body.content).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(payload.body.content).toContain('a &amp; b &quot;c&quot;');
  });
});

describe('llamadas a Microsoft Graph', () => {
  it('crearEventoOutlook hace POST /me/events con el token y devuelve los datos REALES del evento', async () => {
    fetchMock.mockResolvedValueOnce(
      respuesta(201, { id: 'AAMk-real', webLink: 'https://outlook.office.com/calendar/item/AAMk-real', onlineMeeting: { joinUrl: 'https://teams.microsoft.com/l/meetup-join/real' } }),
    );

    const res = await crearEventoOutlook(sesionVirtual, 'Bootcamp', ['ana@campuslands.com']);

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://graph.microsoft.com/v1.0/me/events');
    expect(init.method).toBe('POST');
    expect(init.headers.Authorization).toBe('Bearer token-de-prueba');
    expect(JSON.parse(init.body).attendees[0].emailAddress.address).toBe('ana@campuslands.com');
    expect(res).toEqual({
      outlookEventId: 'AAMk-real',
      teamsMeetingUrl: 'https://teams.microsoft.com/l/meetup-join/real',
      webLink: 'https://outlook.office.com/calendar/item/AAMk-real',
    });
    expect(res.outlookEventId.startsWith('ms_evt_')).toBe(false);
    // Marca la hora del último sync en la integración.
    expect(fs.setDoc).toHaveBeenCalledWith(
      { ruta: 'ia_academy_integraciones/outlook' },
      expect.objectContaining({ ultimoSync: expect.any(String) }),
      { merge: true },
    );
  });

  it('una sesión presencial devuelve teamsMeetingUrl null', async () => {
    fetchMock.mockResolvedValueOnce(respuesta(201, { id: 'AAMk-2', webLink: 'https://outlook.office.com/x', onlineMeeting: null }));
    const res = await crearEventoOutlook({ ...sesionVirtual, modalidad: 'Presencial' });
    expect(res.teamsMeetingUrl).toBeNull();
  });

  it('sin token no llama a Graph y pide conectar', async () => {
    establecerTokenGraph(null);
    await expect(crearEventoOutlook(sesionVirtual)).rejects.toBeInstanceOf(MicrosoftNoConectadoError);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('traduce 401, 403 y otros errores a mensajes accionables', async () => {
    fetchMock.mockResolvedValueOnce(respuesta(401));
    await expect(crearEventoOutlook(sesionVirtual)).rejects.toBeInstanceOf(MicrosoftAuthExpiredError);

    fetchMock.mockResolvedValueOnce(respuesta(403));
    await expect(crearEventoOutlook(sesionVirtual)).rejects.toBeInstanceOf(MicrosoftPermisoDenegadoError);

    fetchMock.mockResolvedValueOnce(respuesta(500, { error: { message: 'Fallo interno' } }));
    await expect(crearEventoOutlook(sesionVirtual)).rejects.toThrow('Error de Microsoft Graph (500): Fallo interno');
  });

  it('actualizarEventoOutlook hace PATCH sin reenviar Teams (evita crear otra reunión)', async () => {
    fetchMock.mockResolvedValueOnce(respuesta(200, { id: 'AAMk/real+1', webLink: 'w', onlineMeeting: { joinUrl: 'https://teams.microsoft.com/l/x' } }));

    const res = await actualizarEventoOutlook('AAMk/real+1', sesionVirtual, 'Bootcamp');

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://graph.microsoft.com/v1.0/me/events/AAMk%2Freal%2B1');
    expect(init.method).toBe('PATCH');
    const cuerpo = JSON.parse(init.body);
    expect(cuerpo.subject).toBe('[IA Academy] Bootcamp · Prompt Engineering Avanzado');
    expect('isOnlineMeeting' in cuerpo).toBe(false);
    expect('onlineMeetingProvider' in cuerpo).toBe(false);
    // Sin correos no se envía la lista de invitados: no se quitan los que ya estaban.
    expect('attendees' in cuerpo).toBe(false);
    expect(res.teamsMeetingUrl).toBe('https://teams.microsoft.com/l/x');
  });

  it('actualizar un evento que ya no existe lanza EventoOutlookNoEncontradoError', async () => {
    fetchMock.mockResolvedValueOnce(respuesta(404));
    await expect(actualizarEventoOutlook('x', sesionVirtual)).rejects.toBeInstanceOf(EventoOutlookNoEncontradoError);
  });

  it('eliminarEventoOutlook hace DELETE y tolera que el evento ya no exista', async () => {
    fetchMock.mockResolvedValueOnce(respuesta(204));
    await eliminarEventoOutlook('AAMk-real');
    expect(fetchMock.mock.calls[0][0]).toBe('https://graph.microsoft.com/v1.0/me/events/AAMk-real');
    expect(fetchMock.mock.calls[0][1].method).toBe('DELETE');

    fetchMock.mockResolvedValueOnce(respuesta(404));
    await expect(eliminarEventoOutlook('ya-borrado')).resolves.toBeUndefined();

    fetchMock.mockResolvedValueOnce(respuesta(401));
    await expect(eliminarEventoOutlook('otro')).rejects.toBeInstanceOf(MicrosoftAuthExpiredError);
  });

  it('no llama a Graph para ids del antiguo modo de demostración', async () => {
    await eliminarEventoOutlook('ms_evt_1760000000000_abc123');
    await eliminarEventoOutlook('');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('perfilMicrosoft devuelve la cuenta real (correo o, si falta, el UPN)', async () => {
    fetchMock.mockResolvedValueOnce(respuesta(200, { displayName: 'Ana Pérez', mail: 'ana@campuslands.com', userPrincipalName: 'ana@x.onmicrosoft.com' }));
    expect(await perfilMicrosoft()).toEqual({ email: 'ana@campuslands.com', nombre: 'Ana Pérez' });
    expect(fetchMock.mock.calls[0][0]).toBe('https://graph.microsoft.com/v1.0/me?$select=displayName,mail,userPrincipalName');

    fetchMock.mockResolvedValueOnce(respuesta(200, { displayName: 'Luis', mail: null, userPrincipalName: 'luis@x.onmicrosoft.com' }));
    expect((await perfilMicrosoft()).email).toBe('luis@x.onmicrosoft.com');
  });
});

describe('crearEventoPrueba', () => {
  it('crea un evento real de 30 min dentro de una hora, con Teams y sin invitados', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-10-06T15:00:00Z')); // 10:00 en Bogotá
    fetchMock.mockResolvedValueOnce(respuesta(201, { id: 'AAMk-prueba', webLink: 'https://outlook.office.com/p', onlineMeeting: { joinUrl: 'https://teams.microsoft.com/l/p' } }));

    const res = await crearEventoPrueba();

    const cuerpo = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(cuerpo.start).toEqual({ dateTime: '2026-10-06T11:00:00', timeZone: ZONA_HORARIA_GRAPH });
    expect(cuerpo.end).toEqual({ dateTime: '2026-10-06T11:30:00', timeZone: ZONA_HORARIA_GRAPH });
    expect(cuerpo.isOnlineMeeting).toBe(true);
    // Un evento de prueba nunca debe enviar correos a nadie.
    expect('attendees' in cuerpo).toBe(false);
    expect(res).toEqual({
      message: 'Evento de prueba creado en tu calendario de Outlook.',
      link: 'https://outlook.office.com/p',
      joinUrl: 'https://teams.microsoft.com/l/p',
      eventId: 'AAMk-prueba',
    });
  });
});

describe('sincronización automática y datos heredados', () => {
  it('outlookListoParaAutoSync exige token, integración conectada y autoSync activo', async () => {
    fs.getDoc.mockResolvedValue({ exists: () => true, data: () => ({ conectado: true, autoSync: true }) });
    expect(await outlookListoParaAutoSync()).toBe(true);

    fs.getDoc.mockResolvedValue({ exists: () => true, data: () => ({ conectado: true, autoSync: false }) });
    expect(await outlookListoParaAutoSync()).toBe(false);

    fs.getDoc.mockResolvedValue({ exists: () => true, data: () => ({ conectado: false, autoSync: true }) });
    expect(await outlookListoParaAutoSync()).toBe(false);

    fs.getDoc.mockResolvedValue({ exists: () => false, data: () => undefined });
    expect(await outlookListoParaAutoSync()).toBe(false);

    establecerTokenGraph(null);
    fs.getDoc.mockClear();
    expect(await outlookListoParaAutoSync()).toBe(false);
    expect(fs.getDoc).not.toHaveBeenCalled();
  });

  it('conectarOutlook guarda la cuenta real y borra el campo del modo de demostración', async () => {
    await conectarOutlook({ email: 'ana@campuslands.com', nombre: 'Ana Pérez' });
    expect(fs.setDoc).toHaveBeenCalledWith(
      { ruta: 'ia_academy_integraciones/outlook' },
      expect.objectContaining({ conectado: true, emailConectado: 'ana@campuslands.com', nombreCuenta: 'Ana Pérez', modoSimulado: '__borrar__' }),
      { merge: true },
    );
  });

  it('reconoce y descarta los ids y enlaces inventados por el antiguo modo de demostración', () => {
    expect(esEventoSimulado('ms_evt_1760000000000_abc123')).toBe(true);
    expect(esEventoSimulado('AAMkAGI2real')).toBe(false);
    expect(esEventoSimulado(null)).toBe(false);

    expect(teamsUrlReal('https://teams.microsoft.com/l/meetup-join/19%3ameeting_ms_evt_1760000000000_abc123%40thread.v2/0')).toBeNull();
    expect(teamsUrlReal('https://teams.microsoft.com/l/meetup-join/19%3ameeting_Y2Q2%40thread.v2/0')).toContain('Y2Q2');
    expect(teamsUrlReal(null)).toBeNull();
  });
});

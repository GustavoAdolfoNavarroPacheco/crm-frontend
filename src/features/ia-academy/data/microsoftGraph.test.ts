import { describe, it, expect } from 'vitest';
import {
  buildGraphEventPayload,
  crearEventoOutlook,
  crearEventoPrueba,
  DEFAULT_OUTLOOK_STATE,
} from './microsoftGraphService';
import { Sesion } from './formacionesData';

describe('Microsoft Graph & Outlook Integration', () => {
  it('tiene la configuración y estado por defecto de Outlook (desconectado hasta que alguien lo conecte explícitamente)', () => {
    expect(DEFAULT_OUTLOOK_STATE.conectado).toBe(false);
    expect(DEFAULT_OUTLOOK_STATE.emailConectado).toBe(null);
    expect(DEFAULT_OUTLOOK_STATE.autoSync).toBe(false);
    expect(DEFAULT_OUTLOOK_STATE.modoSimulado).toBe(true);
  });

  it('construye el payload de evento para sesión virtual con Microsoft Teams', () => {
    const sesion: Partial<Sesion> = {
      nombre: 'Prompt Engineering Avanzado',
      descripcion: 'Clase magistral sobre Chain-of-Thought',
      fecha: '31 ago 2026',
      horaInicio: '08:00',
      horaFin: '10:00',
      modalidad: 'Virtual',
      responsable: 'Jorge Cristancho',
      ubicacion: 'Microsoft Teams',
    };

    const payload = buildGraphEventPayload(sesion, 'AI Mastery 2026', [
      'estudiante1@campuslands.com',
      'estudiante2@campuslands.com',
      'email-invalido',
    ]);

    expect(payload.subject).toBe('[IA Academy] AI Mastery 2026 · Prompt Engineering Avanzado');
    expect(payload.start.dateTime).toBe('2026-08-31T08:00:00');
    expect(payload.start.timeZone).toBe('America/Bogota');
    expect(payload.end.dateTime).toBe('2026-08-31T10:00:00');
    expect(payload.end.timeZone).toBe('America/Bogota');
    expect(payload.isOnlineMeeting).toBe(true);
    expect(payload.onlineMeetingProvider).toBe('teamsForBusiness');
    expect(payload.body.content).toContain('Prompt Engineering Avanzado');
    expect(payload.body.content).toContain('Jorge Cristancho');

    // Attendees filtrados
    expect(payload.attendees).toHaveLength(2);
    expect(payload.attendees?.[0].emailAddress.address).toBe('estudiante1@campuslands.com');
    expect(payload.attendees?.[1].emailAddress.address).toBe('estudiante2@campuslands.com');
  });

  it('construye el payload de evento para sesión presencial sin Teams', () => {
    const sesion: Partial<Sesion> = {
      nombre: 'Laboratorio de Hardware',
      fecha: '1 sep 2026',
      horaInicio: '14:00',
      horaFin: '17:00',
      modalidad: 'Presencial',
      ubicacion: 'Sede Principal - Lab 3',
    };

    const payload = buildGraphEventPayload(sesion, 'Robótica e IA');

    expect(payload.subject).toBe('[IA Academy] Robótica e IA · Laboratorio de Hardware');
    expect(payload.isOnlineMeeting).toBe(false);
    expect(payload.onlineMeetingProvider).toBeUndefined();
    expect(payload.location?.displayName).toBe('Sede Principal - Lab 3');
  });

  it('crearEventoOutlook genera IDs de evento y enlace de Teams para sesiones virtuales', async () => {
    const sesion: Partial<Sesion> = {
      nombre: 'Taller de Agentes',
      fecha: '31 ago 2026',
      horaInicio: '09:00',
      horaFin: '11:00',
      modalidad: 'Virtual',
    };

    const res = await crearEventoOutlook(sesion, 'Bootcamp');
    expect(res.outlookEventId).toMatch(/^ms_evt_/);
    expect(res.teamsMeetingUrl).toContain('teams.microsoft.com');
    expect(res.webLink).toContain('outlook.office.com');
    expect(res.simulado).toBe(true);
  });

  it('crearEventoOutlook no genera enlace de Teams para sesiones presenciales', async () => {
    const sesion: Partial<Sesion> = {
      nombre: 'Taller Presencial',
      fecha: '31 ago 2026',
      horaInicio: '09:00',
      horaFin: '11:00',
      modalidad: 'Presencial',
    };

    const res = await crearEventoOutlook(sesion, 'Bootcamp');
    expect(res.outlookEventId).toMatch(/^ms_evt_/);
    expect(res.teamsMeetingUrl).toBeNull();
  });

  it('crearEventoPrueba genera evento de prueba exitoso', async () => {
    const testRes = await crearEventoPrueba();
    expect(testRes.message).toContain('exitosamente');
    expect(testRes.eventId).toBeDefined();
    expect(testRes.link).toContain('outlook.office.com');
  });
});

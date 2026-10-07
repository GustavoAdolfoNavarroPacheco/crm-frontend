import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { OutlookIntegrationState } from '../data/formacionesData';

const m = vi.hoisted(() => ({
  estado: { conectado: false, emailConectado: null, nombreCuenta: null, autoSync: false, ultimoSync: null } as OutlookIntegrationState,
  auth: {
    microsoftAccessToken: null as string | null,
    connectMicrosoftGraph: vi.fn(),
    disconnectMicrosoftGraph: vi.fn(),
  },
  perfilMicrosoft: vi.fn(),
  conectarOutlook: vi.fn(),
  desconectarOutlook: vi.fn(),
  toggleAutoSync: vi.fn(),
  crearEventoPrueba: vi.fn(),
  eliminarEventoOutlook: vi.fn(),
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

// El servicio real se importa por sus clases de error: sin este mock arrastraría la inicialización de Firebase (Analytics).
vi.mock('@/firebase', () => ({ db: { __db: true } }));
vi.mock('firebase/firestore', () => ({ deleteField: vi.fn(), doc: vi.fn(), getDoc: vi.fn(), onSnapshot: vi.fn(), setDoc: vi.fn(), updateDoc: vi.fn() }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => m.auth }));
vi.mock('@/lib/toast', () => ({ toast: m.toast }));
vi.mock('../data/microsoftGraphService', async () => {
  const real = await vi.importActual<typeof import('../data/microsoftGraphService')>('../data/microsoftGraphService');
  return {
    ...real,
    useOutlookIntegration: () => m.estado,
    perfilMicrosoft: m.perfilMicrosoft,
    conectarOutlook: m.conectarOutlook,
    desconectarOutlook: m.desconectarOutlook,
    toggleAutoSync: m.toggleAutoSync,
    crearEventoPrueba: m.crearEventoPrueba,
    eliminarEventoOutlook: m.eliminarEventoOutlook,
  };
});

import IntegracionesPage from './IntegracionesPage';
import { MicrosoftAuthExpiredError } from '../data/microsoftGraphService';

const montar = () =>
  render(
    <MemoryRouter>
      <IntegracionesPage />
    </MemoryRouter>,
  );

const conectada = (extra: Partial<OutlookIntegrationState> = {}): OutlookIntegrationState => ({
  conectado: true,
  emailConectado: 'ana@campuslands.com',
  nombreCuenta: 'Ana Pérez',
  autoSync: true,
  ultimoSync: null,
  ...extra,
});

beforeEach(() => {
  cleanup();
  m.estado = { conectado: false, emailConectado: null, nombreCuenta: null, autoSync: false, ultimoSync: null };
  m.auth.microsoftAccessToken = null;
  for (const mock of [
    m.auth.connectMicrosoftGraph, m.auth.disconnectMicrosoftGraph, m.perfilMicrosoft, m.conectarOutlook, m.desconectarOutlook,
    m.toggleAutoSync, m.crearEventoPrueba, m.eliminarEventoOutlook, m.toast.success, m.toast.error, m.toast.info,
  ]) mock.mockReset();
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

describe('IntegracionesPage — Outlook real', () => {
  it('no muestra nada de «demostración» ni la tarjeta MCP con su token inventado', () => {
    montar();
    expect(screen.queryByText(/demostración/i)).toBeNull();
    expect(screen.queryByText(/simulad/i)).toBeNull();
    expect(screen.queryByText(/Generar Token MCP/i)).toBeNull();
    expect(screen.getByText('No conectado')).toBeTruthy();
  });

  it('«Conectar Outlook» abre el consentimiento de Microsoft y guarda la cuenta REAL que devuelve Graph', async () => {
    m.auth.connectMicrosoftGraph.mockResolvedValue('tok');
    m.perfilMicrosoft.mockResolvedValue({ email: 'ana@campuslands.com', nombre: 'Ana Pérez' });
    m.conectarOutlook.mockResolvedValue(undefined);
    montar();

    fireEvent.click(screen.getByRole('button', { name: /Conectar Outlook/i }));

    await waitFor(() => expect(m.conectarOutlook).toHaveBeenCalledWith({ email: 'ana@campuslands.com', nombre: 'Ana Pérez' }));
    expect(m.auth.connectMicrosoftGraph).toHaveBeenCalledTimes(1);
    expect(m.toast.success).toHaveBeenCalledWith('Outlook conectado', { description: 'Cuenta: ana@campuslands.com' });
  });

  it('cerrar la ventana de Microsoft no es un error: no guarda nada ni avisa', async () => {
    m.auth.connectMicrosoftGraph.mockRejectedValue(Object.assign(new Error('cerrada'), { code: 'auth/popup-closed-by-user' }));
    montar();
    fireEvent.click(screen.getByRole('button', { name: /Conectar Outlook/i }));
    await waitFor(() => expect(m.auth.connectMicrosoftGraph).toHaveBeenCalled());
    expect(m.conectarOutlook).not.toHaveBeenCalled();
    expect(m.toast.error).not.toHaveBeenCalled();
  });

  it('si Microsoft rechaza el permiso, el error llega a la persona y no se marca como conectado', async () => {
    m.auth.connectMicrosoftGraph.mockRejectedValue(new Error('AADSTS65001: falta consentimiento'));
    montar();
    fireEvent.click(screen.getByRole('button', { name: /Conectar Outlook/i }));
    await waitFor(() =>
      expect(m.toast.error).toHaveBeenCalledWith('No se pudo conectar con Outlook', { description: 'AADSTS65001: falta consentimiento' }),
    );
    expect(m.conectarOutlook).not.toHaveBeenCalled();
  });

  it('conectada pero sin token en esta pestaña: avisa, ofrece «Reconectar» y bloquea el evento de prueba', () => {
    m.estado = conectada();
    montar();
    expect(screen.getByText(/Tu sesión de Microsoft no está activa en esta pestaña/)).toBeTruthy();
    expect(screen.getByRole('button', { name: /Reconectar/i })).toBeTruthy();
    expect((screen.getByRole('button', { name: /Crear evento de prueba/i }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('conectada y con token: muestra la cuenta real y permite crear el evento de prueba (sin aviso de sesión)', () => {
    m.estado = conectada();
    m.auth.microsoftAccessToken = 'tok';
    montar();
    expect(screen.getByText('ana@campuslands.com')).toBeTruthy();
    expect(screen.queryByText(/no está activa/)).toBeNull();
    expect(screen.queryByRole('button', { name: /Reconectar/i })).toBeNull();
    expect((screen.getByRole('button', { name: /Crear evento de prueba/i }) as HTMLButtonElement).disabled).toBe(false);
  });

  it('el evento de prueba muestra enlaces reales y se puede eliminar', async () => {
    m.estado = conectada();
    m.auth.microsoftAccessToken = 'tok';
    m.crearEventoPrueba.mockResolvedValue({
      message: 'Evento de prueba creado en tu calendario de Outlook.',
      link: 'https://outlook.office.com/calendar/item/AAMk',
      joinUrl: 'https://teams.microsoft.com/l/meetup-join/real',
      eventId: 'AAMk',
    });
    m.eliminarEventoOutlook.mockResolvedValue(undefined);
    montar();

    fireEvent.click(screen.getByRole('button', { name: /Crear evento de prueba/i }));

    const abrir = await screen.findByRole('link', { name: /Abrir en Outlook/i });
    expect(abrir.getAttribute('href')).toBe('https://outlook.office.com/calendar/item/AAMk');
    expect(abrir.getAttribute('rel')).toContain('noopener');
    expect(screen.getByRole('link', { name: /Abrir reunión de Teams/i }).getAttribute('href')).toBe('https://teams.microsoft.com/l/meetup-join/real');

    fireEvent.click(screen.getByRole('button', { name: /Eliminar evento de prueba/i }));
    await waitFor(() => expect(m.eliminarEventoOutlook).toHaveBeenCalledWith('AAMk'));
    await waitFor(() => expect(screen.queryByRole('link', { name: /Abrir en Outlook/i })).toBeNull());
  });

  it('si el token expiró al crear el evento de prueba, pide reconectar en vez de mostrar un error técnico', async () => {
    m.estado = conectada();
    m.auth.microsoftAccessToken = 'tok';
    m.crearEventoPrueba.mockRejectedValue(new MicrosoftAuthExpiredError('expiró'));
    montar();
    fireEvent.click(screen.getByRole('button', { name: /Crear evento de prueba/i }));
    await waitFor(() =>
      expect(m.toast.error).toHaveBeenCalledWith('La conexión con Microsoft no está activa', expect.objectContaining({ description: expect.stringContaining('Reconectar') })),
    );
  });

  it('«Desconectar» olvida el token de la pestaña y marca la integración como desconectada', async () => {
    m.estado = conectada();
    m.auth.microsoftAccessToken = 'tok';
    m.desconectarOutlook.mockResolvedValue(undefined);
    montar();
    fireEvent.click(screen.getByRole('button', { name: /Desconectar/i }));
    await waitFor(() => expect(m.desconectarOutlook).toHaveBeenCalledTimes(1));
    expect(m.auth.disconnectMicrosoftGraph).toHaveBeenCalledTimes(1);
  });
});

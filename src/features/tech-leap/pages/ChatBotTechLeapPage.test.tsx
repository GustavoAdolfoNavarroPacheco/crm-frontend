import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { PerfilOrbit } from '@/features/orbit/data/orbitData';
import type { MensajeChatbotTechLeap } from '../data/chatbotTechLeapData';

const mocks = vi.hoisted(() => ({
  mensajes: [] as unknown[],
  perfil: null as unknown as PerfilOrbit,
  areaPerfil: [] as string[],
  enviar: vi.fn(),
  borrar: vi.fn(),
  resolver: vi.fn(),
  registrar: vi.fn(),
  toastError: vi.fn(),
  toastSuccess: vi.fn(),
  refs: { wrapperRef: { current: null }, contentRef: { current: null }, lenisRef: { current: null } },
}));

vi.mock('@/hooks/useSmoothScroll', () => ({ useSmoothScroll: () => mocks.refs }));
vi.mock('@/lib/toast', () => ({ toast: { error: mocks.toastError, success: mocks.toastSuccess } }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ currentUser: { email: 'Ana@Campuslands.com' } }) }));
vi.mock('../data/chatbotTechLeapStore', () => ({
  useMensajesChatbotTechLeap: () => mocks.mensajes,
  enviarMensajeChatbotTechLeap: mocks.enviar,
  borrarConversacionChatbotTechLeap: mocks.borrar,
  resolverAccionChatbotTechLeap: mocks.resolver,
}));
vi.mock('@/features/orbit/data/orbitStore', () => ({
  usePerfilOrbit: (area: string) => { mocks.areaPerfil.push(area); return mocks.perfil; },
  registrarCelularOrbit: mocks.registrar,
  guardarPreferenciasOrbit: vi.fn(),
}));

import ChatBotTechLeapPage from './ChatBotTechLeapPage';

const perfilCon = (extra: Partial<PerfilOrbit> = {}): PerfilOrbit => ({
  cargando: false,
  nombre: 'Ana Pérez',
  celular: '573001234567',
  tieneCelular: true,
  preferencias: { apodo: '', tono: '', nombreAgente: '' },
  ...extra,
});

const mensaje = (id: string, rol: 'usuario' | 'asistente', texto: string, minuto: number): MensajeChatbotTechLeap => ({
  id, sesionId: 'ana@campuslands.com', canal: 'web', usuarioEmail: 'ana@campuslands.com', rol, texto, createdAt: new Date(2026, 9, 14, 10, minuto),
});

beforeEach(() => {
  mocks.mensajes = [];
  mocks.perfil = perfilCon();
  mocks.areaPerfil.length = 0;
  mocks.enviar.mockReset().mockResolvedValue('ok');
  mocks.borrar.mockReset();
  mocks.registrar.mockReset().mockResolvedValue('573001234567');
  mocks.toastError.mockReset();
  mocks.toastSuccess.mockReset();
  Element.prototype.scrollTo = vi.fn();
});

describe('Orbit Tech Leap', () => {
  it('se llama «Orbit Tech Leap» (o el nombre que eligió la persona) y pide el perfil del área tech-leap', () => {
    render(<ChatBotTechLeapPage />);
    expect(screen.getAllByRole('heading', { name: 'Orbit Tech Leap' }).length).toBeGreaterThan(0);
    expect(screen.getByText(/Soy Orbit Tech Leap: consulto/)).toBeInTheDocument();
    expect(mocks.areaPerfil.every((a) => a === 'tech-leap')).toBe(true);
  });

  it('el nombre del agente elegido reemplaza al original', () => {
    mocks.perfil = perfilCon({ preferencias: { apodo: '', tono: '', nombreAgente: 'Orbi' } });
    render(<ChatBotTechLeapPage />);
    expect(screen.getAllByRole('heading', { name: 'Orbi' }).length).toBeGreaterThan(0);
    expect(screen.queryByRole('heading', { name: 'Orbit Tech Leap' })).toBeNull();
  });

  it('con número registrado se puede escribir y enviar', async () => {
    const user = userEvent.setup();
    render(<ChatBotTechLeapPage />);
    await user.type(screen.getByRole('textbox', { name: 'Tu pregunta para el asistente' }), '¿Qué vacantes hay?{Enter}');
    expect(mocks.enviar).toHaveBeenCalledWith('¿Qué vacantes hay?');
  });

  it('SIN número registrado no deja escribir ni enviar: sale el aviso y el registro ahí mismo', async () => {
    const user = userEvent.setup();
    mocks.perfil = perfilCon({ celular: '', tieneCelular: false });
    render(<ChatBotTechLeapPage />);
    expect(screen.queryByRole('textbox', { name: 'Tu pregunta para el asistente' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Enviar pregunta' })).toBeNull();
    const aviso = screen.getByRole('region', { name: 'Registra tu número de WhatsApp' });
    expect(within(aviso).getByText(/Para hablar con Orbit Tech Leap debes registrar tu número/)).toBeInTheDocument();
    expect(within(aviso).getByText(/también por WhatsApp/)).toBeInTheDocument();

    await user.type(within(aviso).getByLabelText('Número de WhatsApp'), '300 123 4567');
    await user.click(within(aviso).getByRole('button', { name: 'Registrar número' }));
    await waitFor(() => expect(mocks.registrar).toHaveBeenCalledWith('300 123 4567'));
    expect(mocks.enviar).not.toHaveBeenCalled();
  });

  it('con conversación previa y sin número, la conversación se ve pero no se puede escribir', () => {
    mocks.mensajes = [mensaje('m1', 'usuario', 'hola', 1), mensaje('m2', 'asistente', 'qué tal', 2)];
    mocks.perfil = perfilCon({ celular: '', tieneCelular: false });
    render(<ChatBotTechLeapPage />);
    expect(screen.getByText('qué tal')).toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: 'Tu pregunta para el asistente' })).toBeNull();
    expect(screen.getByRole('region', { name: 'Registra tu número de WhatsApp' })).toBeInTheDocument();
  });

  it('el panel de ajustes es informativo y tiene «Editar»: al pulsarlo salen el número y las tres preferencias, con «Guardar cambios»', async () => {
    const user = userEvent.setup();
    render(<ChatBotTechLeapPage />);
    const panel = () => screen.getByRole('region', { name: /Ajustes de / });
    expect(within(panel()).getByText('+57 300 123 4567')).toBeInTheDocument();
    expect(within(panel()).queryAllByRole('textbox')).toHaveLength(0);
    await user.click(within(panel()).getByRole('button', { name: 'Editar' }));
    expect(within(panel()).getByLabelText('Número de WhatsApp')).toHaveValue('+57 300 123 4567');
    expect(within(panel()).getByLabelText('¿Cómo quieres que te llame?')).toBeInTheDocument();
    expect(within(panel()).getByRole('combobox', { name: 'Tono de comunicación' })).toBeInTheDocument();
    expect(within(panel()).getByLabelText('Nombre del agente')).toHaveAttribute('placeholder', 'Orbit Tech Leap');
    expect(within(panel()).getByRole('button', { name: 'Guardar cambios' })).toBeInTheDocument();
  });
});

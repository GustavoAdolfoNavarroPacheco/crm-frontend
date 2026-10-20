import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { PerfilOrbit } from '../data/orbitData';
import type { RoleSlug } from '@/lib/permissions';
import type { MensajeOrbit } from '../data/orbitChatData';

const mocks = vi.hoisted(() => ({
  mensajes: [] as unknown[],
  perfil: null as unknown as PerfilOrbit,
  roles: ['tech-leap'] as RoleSlug[],
  correoPerfil: [] as (string | undefined)[],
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
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ currentUser: { email: 'Ana@Campuslands.com' }, roles: mocks.roles }) }));
vi.mock('../data/orbitChatStore', () => ({
  useMensajesOrbit: () => mocks.mensajes,
  enviarMensajeOrbit: mocks.enviar,
  borrarConversacionOrbit: mocks.borrar,
  resolverAccionOrbit: mocks.resolver,
}));
vi.mock('../data/orbitStore', () => ({
  usePerfilOrbit: (correo: string | undefined) => { mocks.correoPerfil.push(correo); return mocks.perfil; },
  registrarCelularOrbit: mocks.registrar,
  guardarPreferenciasOrbit: vi.fn(),
}));

import OrbitPage from './OrbitPage';

const perfilCon = (extra: Partial<PerfilOrbit> = {}): PerfilOrbit => ({
  cargando: false,
  nombre: 'Ana Pérez',
  celular: '573001234567',
  tieneCelular: true,
  preferencias: { apodo: '', tono: '', nombreAgente: '' },
  ...extra,
});

const mensaje = (id: string, rol: 'usuario' | 'asistente', texto: string, minuto: number): MensajeOrbit => ({
  id, sesionId: 'ana@campuslands.com', canal: 'web', usuarioEmail: 'ana@campuslands.com', rol, texto, createdAt: new Date(2026, 9, 14, 10, minuto),
});

beforeEach(() => {
  mocks.mensajes = [];
  mocks.perfil = perfilCon();
  mocks.roles = ['tech-leap'];
  mocks.correoPerfil.length = 0;
  mocks.enviar.mockReset().mockResolvedValue('ok');
  mocks.borrar.mockReset();
  mocks.registrar.mockReset().mockResolvedValue('573001234567');
  mocks.toastError.mockReset();
  mocks.toastSuccess.mockReset();
  Element.prototype.scrollTo = vi.fn();
});

describe('Orbit', () => {
  it('se llama «Orbit» (o el nombre que eligió la persona) y pide el perfil de la persona, no el de un área', () => {
    render(<OrbitPage />);
    expect(screen.getAllByRole('heading', { name: 'Orbit' }).length).toBeGreaterThan(0);
    expect(screen.getByText(/Soy Orbit: consulto empresas, oportunidades, vacantes/)).toBeInTheDocument();
    expect(mocks.correoPerfil.every((c) => c === 'ana@campuslands.com')).toBe(true);
  });

  it('una persona de una sola área ve solo esa área, sin cargo y con sus preguntas', () => {
    mocks.roles = ['hubux'];
    render(<OrbitPage />);
    expect(screen.getByRole('heading', { name: '¿Qué quieres saber de Hubux?' })).toBeInTheDocument();
    expect(screen.getByText(/responde solo con datos reales de Hubux/)).toBeInTheDocument();
    expect(screen.queryByText(/^Vista /)).toBeNull();
    expect(screen.getByRole('button', { name: '¿Qué espacios están libres mañana?' })).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Tu pregunta para Orbit' })).toHaveAttribute('placeholder', 'Pregunta por un espacio, un agendamiento o una oportunidad…');
    // Sin Tech Leap no hay acciones con confirmación: el pie no promete botones.
    expect(screen.queryByText(/Los cambios solo se hacen si pulsas Confirmar/)).toBeNull();
  });

  it('quien supervisa todas las áreas (CEO) lo ve: «Vista CEO», las 4 áreas y una pregunta de cada una', () => {
    mocks.roles = ['ceo'];
    render(<OrbitPage />);
    expect(screen.getByText('Vista CEO')).toBeInTheDocument();
    expect(screen.getByText(/Te atiendo como CEO: puedo darte información de las 4 áreas actuales \(FullService, IA Academy, Tech Leap y Hubux\)/)).toBeInTheDocument();
    expect(screen.getByText(/responde solo con datos reales de 4 áreas/)).toBeInTheDocument();
    for (const pregunta of ['¿Qué proyectos están activos?', '¿Qué formaciones están en curso?', '¿Qué vacantes siguen abiertas?', '¿Qué espacios están libres mañana?']) {
      expect(screen.getByRole('button', { name: pregunta })).toBeInTheDocument();
    }
    expect(screen.getByRole('textbox', { name: 'Tu pregunta para Orbit' })).toHaveAttribute('placeholder', 'Pregunta por cualquiera de tus áreas…');
    expect(screen.getByText(/Los cambios solo se hacen si pulsas Confirmar/)).toBeInTheDocument();
  });

  it('el cargo cambia según el rol: DEV y Coordinador de Operaciones también lo dicen', () => {
    mocks.roles = ['dev'];
    const { unmount } = render(<OrbitPage />);
    expect(screen.getByText('Vista DEV (desarrollo)')).toBeInTheDocument();
    unmount();
    mocks.roles = ['coordinador-operaciones'];
    render(<OrbitPage />);
    expect(screen.getByText('Vista Coordinador de Operaciones (CO)')).toBeInTheDocument();
  });

  it('el nombre del agente elegido reemplaza al original', () => {
    mocks.perfil = perfilCon({ preferencias: { apodo: '', tono: '', nombreAgente: 'Orbi' } });
    render(<OrbitPage />);
    expect(screen.getAllByRole('heading', { name: 'Orbi' }).length).toBeGreaterThan(0);
    expect(screen.queryByRole('heading', { name: 'Orbit' })).toBeNull();
  });

  it('con número registrado se puede escribir y enviar', async () => {
    const user = userEvent.setup();
    render(<OrbitPage />);
    await user.type(screen.getByRole('textbox', { name: 'Tu pregunta para Orbit' }), '¿Qué vacantes hay?{Enter}');
    expect(mocks.enviar).toHaveBeenCalledWith('¿Qué vacantes hay?');
  });

  it('SIN número registrado no deja escribir ni enviar: sale el aviso y el registro ahí mismo', async () => {
    const user = userEvent.setup();
    mocks.perfil = perfilCon({ celular: '', tieneCelular: false });
    render(<OrbitPage />);
    expect(screen.queryByRole('textbox', { name: 'Tu pregunta para Orbit' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Enviar pregunta' })).toBeNull();
    const aviso = screen.getByRole('region', { name: 'Registra tu número de WhatsApp' });
    expect(within(aviso).getByText(/Para hablar con Orbit debes registrar tu número/)).toBeInTheDocument();
    expect(within(aviso).getByText(/también por WhatsApp/)).toBeInTheDocument();

    await user.type(within(aviso).getByLabelText('Número de WhatsApp'), '300 123 4567');
    await user.click(within(aviso).getByRole('button', { name: 'Registrar número' }));
    await waitFor(() => expect(mocks.registrar).toHaveBeenCalledWith('300 123 4567'));
    expect(mocks.enviar).not.toHaveBeenCalled();
  });

  it('con conversación previa y sin número, la conversación se ve pero no se puede escribir', () => {
    mocks.mensajes = [mensaje('m1', 'usuario', 'hola', 1), mensaje('m2', 'asistente', 'qué tal', 2)];
    mocks.perfil = perfilCon({ celular: '', tieneCelular: false });
    render(<OrbitPage />);
    expect(screen.getByText('qué tal')).toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: 'Tu pregunta para Orbit' })).toBeNull();
    expect(screen.getByRole('region', { name: 'Registra tu número de WhatsApp' })).toBeInTheDocument();
  });

  it('el panel de ajustes es informativo y tiene «Editar»: al pulsarlo salen el número y las tres preferencias, con «Guardar cambios»', async () => {
    const user = userEvent.setup();
    render(<OrbitPage />);
    const panel = () => screen.getByRole('region', { name: /Ajustes de / });
    expect(within(panel()).getByText('+57 300 123 4567')).toBeInTheDocument();
    expect(within(panel()).queryAllByRole('textbox')).toHaveLength(0);
    await user.click(within(panel()).getByRole('button', { name: 'Editar' }));
    expect(within(panel()).getByLabelText('Número de WhatsApp')).toHaveValue('+57 300 123 4567');
    expect(within(panel()).getByLabelText('¿Cómo quieres que te llame?')).toBeInTheDocument();
    expect(within(panel()).getByRole('combobox', { name: 'Tono de comunicación' })).toBeInTheDocument();
    expect(within(panel()).getByLabelText('Nombre del agente')).toHaveAttribute('placeholder', 'Orbit');
    expect(within(panel()).getByRole('button', { name: 'Guardar cambios' })).toBeInTheDocument();
  });
});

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
  login: {} as Record<string, unknown>,
  iniciarSesion: vi.fn(),
  cerrarSesion: vi.fn(),
  configurarLogin: vi.fn(),
  verificarLogin: vi.fn(),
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

vi.mock('../data/whatsappLoginStore', () => ({
  useWhatsAppLogin: () => mocks.login,
  iniciarSesionPrivada: mocks.iniciarSesion,
  cerrarSesionPrivada: mocks.cerrarSesion,
  configurarWhatsAppLogin: mocks.configurarLogin,
  verificarWhatsAppLogin: mocks.verificarLogin,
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

/** Lo que da el hook de WhatsApp Login: por defecto la persona ya configuró sus credenciales y está en Sesión Segura. */
const loginCon = (extra: Record<string, unknown> = {}, configurado = true) => ({
  estado: { configurado, usuarioSugerido: 'AnaPerez', bloqueadoHasta: null, sesiones: { web: { activa: false, expiraEn: null }, whatsapp: { activa: false, expiraEn: null } } },
  cargando: false,
  refrescar: vi.fn().mockResolvedValue(undefined),
  aplicarSesionWeb: vi.fn(),
  ahora: Date.now(),
  sesionWebActiva: false,
  expiraEnWeb: null,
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
  mocks.iniciarSesion.mockReset();
  mocks.cerrarSesion.mockReset().mockResolvedValue({ activa: false });
  mocks.configurarLogin.mockReset().mockResolvedValue({ configurado: true });
  mocks.verificarLogin.mockReset().mockResolvedValue({ ok: true });
  mocks.login = loginCon();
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
    expect(screen.getByText('En línea')).toBeInTheDocument();
    expect(screen.queryByText(/^Vista /)).toBeNull();
    expect(screen.getByRole('button', { name: '¿Qué espacios están libres mañana?' })).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Tu pregunta para Orbit' })).toHaveAttribute('placeholder', 'Pregunta por un espacio, un agendamiento o una oportunidad…');
    // Hubux también propone cambios con confirmación: el pie lo dice.
    expect(screen.getByText(/Los cambios solo se hacen si pulsas Confirmar/)).toBeInTheDocument();
  });

  it('quien supervisa todas las áreas (CEO) ve las 4 áreas y una pregunta de cada una, sin etiqueta de vista en el encabezado', () => {
    mocks.roles = ['ceo'];
    render(<OrbitPage />);
    expect(screen.queryByText(/^Vista /)).toBeNull();
    expect(screen.getByText(/Te atiendo como CEO: puedo darte información de las 4 áreas actuales \(FullService, IA Academy, Tech Leap y Hubux\)/)).toBeInTheDocument();
    for (const pregunta of ['¿Qué proyectos están activos?', '¿Qué formaciones están en curso?', '¿Qué vacantes siguen abiertas?', '¿Qué espacios están libres mañana?']) {
      expect(screen.getByRole('button', { name: pregunta })).toBeInTheDocument();
    }
    expect(screen.getByRole('textbox', { name: 'Tu pregunta para Orbit' })).toHaveAttribute('placeholder', 'Pregunta por cualquiera de tus áreas…');
    expect(screen.getByText(/Los cambios solo se hacen si pulsas Confirmar/)).toBeInTheDocument();
  });

  it('el cargo cambia según el rol: DEV y Coordinador de Operaciones también lo dicen al saludar', () => {
    mocks.roles = ['dev'];
    const { unmount } = render(<OrbitPage />);
    expect(screen.getByText(/Te atiendo como DEV/)).toBeInTheDocument();
    unmount();
    mocks.roles = ['coordinador-operaciones'];
    render(<OrbitPage />);
    expect(screen.getByText(/Te atiendo como Coordinador de Operaciones/)).toBeInTheDocument();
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

describe('Orbit: Sesión Segura y Sesión Privada (WhatsApp Login)', () => {
  const escribir = async (user: ReturnType<typeof userEvent.setup>, texto: string) => {
    await user.type(screen.getByRole('textbox', { name: 'Tu pregunta para Orbit' }), `${texto}{Enter}`);
  };

  it('por defecto está en Sesión Segura y lo dice: solo consultas', () => {
    render(<OrbitPage />);
    expect(screen.getByRole('button', { name: 'Sesión Segura' })).toBeInTheDocument();
    expect(screen.queryByText(/solo consultas/)).toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('con la Sesión Privada abierta lo informa, dice cuánto falta para que se cierre y permite cerrarla', async () => {
    const user = userEvent.setup();
    const ahora = Date.now();
    mocks.login = loginCon({ sesionWebActiva: true, expiraEnWeb: ahora + 12 * 60_000, ahora });
    render(<OrbitPage />);
    expect(screen.getByRole('button', { name: 'Sesión Privada' })).toBeInTheDocument();
    expect(screen.getByText('Sesión Privada · 12 min')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Más opciones' }));
    await user.click(await screen.findByRole('menuitem', { name: /Cerrar sesión privada/ }));
    expect(mocks.cerrarSesion).toHaveBeenCalledWith('web');
  });

  it('si pide crear, editar o eliminar sin sesión, salta la ventana dentro del chat; al entrar, su mensaje se envía de nuevo', async () => {
    const user = userEvent.setup();
    // Solo el primer envío pide la sesión; el reenvío, ya con la sesión abierta, pasa.
    mocks.enviar.mockResolvedValueOnce({ respuesta: 'Necesitas una Sesión Privada', requiereSesion: { motivo: 'requerida' } });
    mocks.iniciarSesion.mockResolvedValue({ activa: true, expiraEn: Date.now() + 20 * 60_000 });
    render(<OrbitPage />);
    await escribir(user, 'crea el proyecto Portal');
    const dialogo = await screen.findByRole('dialog', { name: 'Inicia tu Sesión Privada' });
    expect(within(dialogo).getByLabelText('Usuario')).toHaveValue('AnaPerez');
    await user.type(within(dialogo).getByLabelText('Contraseña'), 'Segura#2026');
    await user.click(within(dialogo).getByRole('button', { name: 'Iniciar Sesión Privada' }));
    await waitFor(() => expect(mocks.iniciarSesion).toHaveBeenCalledWith('web', 'AnaPerez', 'Segura#2026'));
    await waitFor(() => expect(mocks.enviar).toHaveBeenCalledTimes(2));
    expect(mocks.enviar).toHaveBeenLastCalledWith('crea el proyecto Portal');
    expect(mocks.login.aplicarSesionWeb).toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('con credenciales incorrectas la ventana sigue abierta y explica por qué', async () => {
    const user = userEvent.setup();
    mocks.enviar.mockResolvedValue({ respuesta: 'x', requiereSesion: { motivo: 'requerida' } });
    mocks.iniciarSesion.mockRejectedValue(new Error('Usuario o contraseña incorrectos. Te quedan 4 intentos.'));
    render(<OrbitPage />);
    await escribir(user, 'elimina el proyecto Portal');
    const dialogo = await screen.findByRole('dialog');
    await user.type(within(dialogo).getByLabelText('Contraseña'), 'mala{Enter}');
    expect(await within(dialogo).findByRole('alert')).toHaveTextContent('Te quedan 4 intentos');
    expect(mocks.enviar).toHaveBeenCalledTimes(1);
  });

  it('sin WhatsApp Login configurado, la ventana manda a los ajustes en vez de pedir una contraseña', async () => {
    const user = userEvent.setup();
    mocks.login = loginCon({}, false);
    mocks.enviar.mockResolvedValue({ respuesta: 'x', requiereSesion: { motivo: 'sin_configurar' } });
    render(<OrbitPage />);
    await escribir(user, 'crea una vacante');
    const dialogo = await screen.findByRole('dialog');
    expect(within(dialogo).getByText(/Aún no has registrado tu WhatsApp Login/)).toBeInTheDocument();
    expect(within(dialogo).queryByLabelText('Contraseña')).toBeNull();
    expect(within(dialogo).getByRole('button', { name: 'Abrir ajustes' })).toBeInTheDocument();
  });

  it('el enlace que manda el bot por WhatsApp (?sesion=whatsapp) abre la ventana de la Sesión Privada de WhatsApp', async () => {
    window.history.replaceState(null, '', '/orbit?sesion=whatsapp');
    try {
      render(<OrbitPage />);
      expect(await screen.findByRole('dialog', { name: 'Sesión Privada de WhatsApp' })).toBeInTheDocument();
    } finally {
      window.history.replaceState(null, '', '/');
    }
  });
});

describe('Orbit: WhatsApp Login Settings', () => {
  const seccion = () => screen.getByRole('region', { name: 'WhatsApp Login Settings' });

  it('la primera vez deja configurar: usuario por defecto del correo, y la contraseña solo se acepta en seguridad máxima', async () => {
    const user = userEvent.setup();
    mocks.login = loginCon({}, false);
    render(<OrbitPage />);
    await user.click(within(seccion()).getByRole('button', { name: 'Registrar' }));
    const guardar = within(seccion()).getByRole('button', { name: 'Guardar WhatsApp Login' });
    expect(within(seccion()).getByLabelText('Usuario')).toHaveValue('AnaPerez');
    expect(within(seccion()).getByText('Escribe una contraseña')).toBeInTheDocument();

    await user.type(within(seccion()).getByLabelText('Contraseña'), 'segura2026');
    expect(within(seccion()).getByText('Aceptable')).toBeInTheDocument();
    expect(guardar).toBeDisabled();

    await user.clear(within(seccion()).getByLabelText('Contraseña'));
    await user.type(within(seccion()).getByLabelText('Contraseña'), 'Segura#2026');
    expect(within(seccion()).getByText('Fuerte')).toBeInTheDocument();
    expect(guardar).toBeEnabled();
    await user.click(guardar);
    await waitFor(() => expect(mocks.configurarLogin).toHaveBeenCalledWith({ usuario: 'AnaPerez', contrasena: 'Segura#2026' }));
  });

  it('la contraseña se puede mostrar y ocultar con el ojo', async () => {
    const user = userEvent.setup();
    mocks.login = loginCon({}, false);
    render(<OrbitPage />);
    await user.click(within(seccion()).getByRole('button', { name: 'Registrar' }));
    const campo = within(seccion()).getByLabelText('Contraseña');
    expect(campo).toHaveAttribute('type', 'password');
    await user.click(within(seccion()).getByRole('button', { name: 'Mostrar contraseña' }));
    expect(campo).toHaveAttribute('type', 'text');
  });

  it('una vez configurado el apartado está bloqueado: hay que ingresar usuario y contraseña, y entonces se puede editar', async () => {
    const user = userEvent.setup();
    render(<OrbitPage />);
    expect(within(seccion()).queryByLabelText('Usuario')).toBeNull();
    expect(within(seccion()).queryByRole('button', { name: 'Guardar cambios' })).toBeNull();
    await user.click(within(seccion()).getByRole('button', { name: 'Editar' }));
    await user.type(within(seccion()).getByLabelText('Usuario'), 'AnaPerez');
    await user.type(within(seccion()).getByLabelText('Contraseña'), 'Segura#2026');
    await user.click(within(seccion()).getByRole('button', { name: 'Ingresar' }));
    await waitFor(() => expect(mocks.verificarLogin).toHaveBeenCalledWith('AnaPerez', 'Segura#2026'));
    expect(await within(seccion()).findByRole('button', { name: 'Guardar cambios' })).toBeInTheDocument();
  });

  it('con credenciales incorrectas no se desbloquea y se explica', async () => {
    const user = userEvent.setup();
    mocks.verificarLogin.mockRejectedValue(new Error('Usuario o contraseña incorrectos. Te quedan 3 intentos.'));
    render(<OrbitPage />);
    await user.click(within(seccion()).getByRole('button', { name: 'Editar' }));
    await user.type(within(seccion()).getByLabelText('Usuario'), 'AnaPerez');
    await user.type(within(seccion()).getByLabelText('Contraseña'), 'mala{Enter}');
    expect(await within(seccion()).findByRole('alert')).toHaveTextContent('Te quedan 3 intentos');
    expect(within(seccion()).getByRole('button', { name: 'Ingresar' })).toBeInTheDocument();
  });

  it('tras demasiados intentos avisa el bloqueo y quién puede desbloquearlo', async () => {
    const user = userEvent.setup();
    mocks.login = loginCon({ estado: { configurado: true, usuarioSugerido: 'AnaPerez', bloqueadoHasta: Date.now() + 10 * 60_000, sesiones: { web: { activa: false, expiraEn: null }, whatsapp: { activa: false, expiraEn: null } } } });
    render(<OrbitPage />);
    await user.click(within(seccion()).getByRole('button', { name: 'Editar' }));
    expect(within(seccion()).getByRole('alert')).toHaveTextContent(/bloqueado hasta las .*DEV, CEO o Coordinador de Operaciones/);
    expect(within(seccion()).getByRole('button', { name: 'Ingresar' })).toBeDisabled();
  });

  it('en reposo solo hay un botón: «Registrar» si aún no hay credenciales, «Editar» si ya las hay; sin texto de apoyo ni etiqueta «Protegido»', () => {
    mocks.login = loginCon({}, false);
    const { unmount } = render(<OrbitPage />);
    expect(within(seccion()).getByRole('button', { name: 'Registrar' })).toBeInTheDocument();
    expect(within(seccion()).queryByLabelText('Usuario')).toBeNull();
    unmount();
    mocks.login = loginCon();
    render(<OrbitPage />);
    expect(within(seccion()).getByRole('button', { name: 'Editar' })).toBeInTheDocument();
    expect(within(seccion()).queryByText('Protegido')).toBeNull();
    expect(within(seccion()).queryByText(/Apartado bloqueado/)).toBeNull();
  });

  it('el validador de contraseña aparece solo al tocar ese campo', async () => {
    const user = userEvent.setup();
    mocks.login = loginCon({}, false);
    render(<OrbitPage />);
    await user.click(within(seccion()).getByRole('button', { name: 'Registrar' }));
    const panel = () => within(seccion()).getByText('Escribe una contraseña').closest('[aria-hidden]');
    expect(panel()).toHaveAttribute('aria-hidden', 'true');
    await user.click(within(seccion()).getByLabelText('Contraseña'));
    expect(panel()).toHaveAttribute('aria-hidden', 'false');
  });

  it('«¿Olvidaste tus credenciales?» es solo el enlace: la explicación sale al pasar el cursor', async () => {
    const user = userEvent.setup();
    render(<OrbitPage />);
    await user.click(within(seccion()).getByRole('button', { name: 'Editar' }));
    expect(within(seccion()).getByText('¿Olvidaste tus credenciales?')).toBeInTheDocument();
    expect(screen.queryByText(/restablezca/)).toBeNull();
  });
});

describe('Orbit: encabezado y menú', () => {
  it('el borrado y la búsqueda están en el menú de tres puntos; ya no hay un botón «Eliminar chat» suelto', async () => {
    const user = userEvent.setup();
    mocks.mensajes = [mensaje('1', 'usuario', 'Hola equipo', 1)];
    render(<OrbitPage />);
    expect(screen.queryByRole('button', { name: 'Eliminar conversación' })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Más opciones' }));
    expect(await screen.findByRole('menuitem', { name: /Buscar/ })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: /Eliminar chat/ })).toBeInTheDocument();
  });

  it('Buscar filtra la conversación sin importar mayúsculas ni tildes, cuenta los resultados y se cierra', async () => {
    const user = userEvent.setup();
    mocks.mensajes = [mensaje('1', 'usuario', 'Hola equipo', 1), mensaje('2', 'asistente', 'Hay 3 vacantes abiertas, sí', 2)];
    render(<OrbitPage />);
    await user.click(screen.getByRole('button', { name: 'Más opciones' }));
    await user.click(await screen.findByRole('menuitem', { name: /Buscar/ }));
    await user.type(screen.getByRole('textbox', { name: 'Buscar en la conversación' }), 'SI');
    expect(screen.getByText('1 resultado')).toBeInTheDocument();
    expect(screen.getByText(/Hay 3 vacantes abiertas/)).toBeInTheDocument();
    expect(screen.queryByText('Hola equipo')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Cerrar búsqueda' }));
    expect(screen.getByText('Hola equipo')).toBeInTheDocument();
  });

  it('el encabezado ya no lleva la etiqueta «Vista», ni «responde solo con…», ni el texto de la sesión', () => {
    mocks.roles = ['ceo'];
    render(<OrbitPage />);
    expect(screen.queryByText(/^Vista /)).toBeNull();
    expect(screen.queryByText(/responde solo con datos reales/)).toBeNull();
    expect(screen.queryByText(/Para crear, editar o eliminar se pide/)).toBeNull();
  });
});

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { MensajeAsistenteArea } from '../data/asistenteAreasData';
import type { PerfilOrbit } from '@/features/orbit/data/orbitData';

const mocks = vi.hoisted(() => ({
  mensajes: [] as unknown[],
  perfil: null as unknown as PerfilOrbit,
  areaSuscrita: [] as string[],
  areaPerfil: [] as string[],
  enviar: vi.fn(),
  borrar: vi.fn(),
  registrar: vi.fn(),
  guardarPrefs: vi.fn(),
  toastError: vi.fn(),
  toastSuccess: vi.fn(),
  refs: { wrapperRef: { current: null }, contentRef: { current: null }, lenisRef: { current: null } },
}));

vi.mock('@/hooks/useSmoothScroll', () => ({ useSmoothScroll: () => mocks.refs }));
vi.mock('@/lib/toast', () => ({ toast: { error: mocks.toastError, success: mocks.toastSuccess } }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ currentUser: { email: 'Ana@Campuslands.com' } }) }));
vi.mock('../data/asistenteAreasStore', () => ({
  useMensajesAsistenteArea: (area: string) => { mocks.areaSuscrita.push(area); return mocks.mensajes; },
  enviarMensajeAsistenteArea: mocks.enviar,
  borrarConversacionAsistenteArea: mocks.borrar,
  nuevoIdMensaje: () => 'id-de-mensaje-1',
}));
vi.mock('@/features/orbit/data/orbitStore', () => ({
  usePerfilOrbit: (area: string) => { mocks.areaPerfil.push(area); return mocks.perfil; },
  registrarCelularOrbit: mocks.registrar,
  guardarPreferenciasOrbit: mocks.guardarPrefs,
}));

import AsistenteAreaPage from './AsistenteAreaPage';
import { AsistenteFullServicePage, AsistenteHubuxPage, AsistenteIaAcademyPage } from './AsistentesPorArea';

const perfilCon = (extra: Partial<PerfilOrbit> = {}): PerfilOrbit => ({
  cargando: false,
  nombre: 'LUIS GÓMEZ',
  celular: '573001234567',
  tieneCelular: true,
  preferencias: { apodo: '', tono: '', nombreAgente: '' },
  ...extra,
});

const mensaje = (id: string, rol: 'usuario' | 'asistente', texto: string, minuto: number): MensajeAsistenteArea => ({
  id, sesionId: 's', area: 'hubux', usuarioEmail: 'ana@campuslands.com', rol, texto, createdAt: new Date(2026, 9, 14, 10, minuto),
});

const cuadro = () => screen.getByRole('textbox', { name: 'Tu pregunta para el asistente' });

beforeEach(() => {
  mocks.mensajes = [];
  mocks.perfil = perfilCon();
  mocks.areaSuscrita.length = 0;
  mocks.areaPerfil.length = 0;
  mocks.enviar.mockReset().mockResolvedValue({ respuesta: 'ok', repetido: false });
  mocks.borrar.mockReset().mockResolvedValue(2);
  mocks.registrar.mockReset().mockResolvedValue('573001234567');
  mocks.guardarPrefs.mockReset().mockResolvedValue({ apodo: '', tono: '', nombreAgente: '' });
  mocks.toastError.mockReset();
  mocks.toastSuccess.mockReset();
  // jsdom no implementa esta y la pantalla la usa al desplazarse.
  Element.prototype.scrollTo = vi.fn();
});

describe('estado inicial de cada área', () => {
  it.each([
    ['hubux', 'Hubux', /espacios, agendamientos y oportunidades/],
    ['ia-academy', 'IA Academy', /formaciones, sesiones y estudiantes/],
    ['fullservice', 'FullService', /proyectos, facturas, recaudos y empresas/],
  ] as const)('%s: se llama «Orbit %s», dice qué consulta y que no ve otras áreas', (area, nombre, alcance) => {
    render(<AsistenteAreaPage area={area} />);
    // El nombre del agente está en la cabecera de la conversación y en el panel de ajustes.
    expect(screen.getAllByRole('heading', { name: `Orbit ${nombre}` }).length).toBeGreaterThan(0);
    expect(screen.getByText(`¿Qué quieres saber de ${nombre}?`)).toBeInTheDocument();
    expect(screen.getByText(alcance)).toBeInTheDocument();
    expect(screen.getByText(new RegExp(`Solo veo información de ${nombre}`))).toBeInTheDocument();
    expect(mocks.areaSuscrita.every((a) => a === area)).toBe(true);
    expect(mocks.areaPerfil.every((a) => a === area)).toBe(true);
  });

  it('cada ruta usa su envoltorio: cada uno muestra SU área', () => {
    const { unmount } = render(<AsistenteFullServicePage />);
    expect(screen.getByText('¿Qué quieres saber de FullService?')).toBeInTheDocument();
    unmount();
    const segundo = render(<AsistenteIaAcademyPage />);
    expect(screen.getByText('¿Qué quieres saber de IA Academy?')).toBeInTheDocument();
    segundo.unmount();
    render(<AsistenteHubuxPage />);
    expect(screen.getByText('¿Qué quieres saber de Hubux?')).toBeInTheDocument();
  });

  it('una pregunta sugerida se envía tal cual al asistente de esa área, con su id de mensaje', async () => {
    const user = userEvent.setup();
    render(<AsistenteAreaPage area="hubux" />);
    await user.click(screen.getByRole('button', { name: /¿Qué espacios están libres mañana\?/ }));
    expect(mocks.enviar).toHaveBeenCalledWith('hubux', '¿Qué espacios están libres mañana?', 'id-de-mensaje-1');
  });

  it('el nombre del agente que eligió la persona reemplaza al original en la cabecera y en la presentación', () => {
    mocks.perfil = perfilCon({ preferencias: { apodo: '', tono: '', nombreAgente: 'Nova' } });
    render(<AsistenteAreaPage area="hubux" />);
    expect(screen.getAllByRole('heading', { name: 'Nova' }).length).toBeGreaterThan(0);
    expect(screen.queryByRole('heading', { name: 'Orbit Hubux' })).toBeNull();
    expect(screen.getByText(/Soy Nova: consulto/)).toBeInTheDocument();
  });
});

describe('conversación', () => {
  it('muestra los mensajes de la persona y las respuestas del asistente, sin el estado vacío', () => {
    mocks.mensajes = [mensaje('m1', 'usuario', 'hola equipo', 1), mensaje('m2', 'asistente', 'Aquí tienes el resumen', 2)];
    render(<AsistenteAreaPage area="hubux" />);
    expect(screen.getByText('hola equipo')).toBeInTheDocument();
    expect(screen.getByText('Aquí tienes el resumen')).toBeInTheDocument();
    expect(screen.queryByText('¿Qué quieres saber de Hubux?')).toBeNull();
  });

  it('Enter envía la pregunta (sin espacios sobrantes) y vacía el cuadro; Shift+Enter no envía', async () => {
    const user = userEvent.setup();
    render(<AsistenteAreaPage area="fullservice" />);
    await user.type(cuadro(), '  ¿Cuánto facturamos?  {Shift>}{Enter}{/Shift}');
    expect(mocks.enviar).not.toHaveBeenCalled();
    await user.type(cuadro(), '{Enter}');
    expect(mocks.enviar).toHaveBeenCalledTimes(1);
    expect(mocks.enviar.mock.calls[0].slice(0, 2)).toEqual(['fullservice', '¿Cuánto facturamos?']);
    expect(cuadro()).toHaveValue('');
  });

  it('mientras el asistente responde no se puede enviar otro mensaje: el cuadro y el botón se apagan y Enter no duplica el envío', async () => {
    const user = userEvent.setup();
    let terminar: (v: unknown) => void = () => {};
    mocks.enviar.mockReturnValue(new Promise((resolver) => { terminar = resolver; }));
    render(<AsistenteAreaPage area="hubux" />);
    await user.type(cuadro(), 'primera{Enter}');
    expect(cuadro()).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Enviar pregunta' })).toBeDisabled();
    expect(screen.getByText('Consultando los datos de Hubux…')).toBeInTheDocument();
    await user.keyboard('{Enter}');
    expect(mocks.enviar).toHaveBeenCalledTimes(1);
    terminar({ respuesta: 'listo', repetido: false });
    await waitFor(() => expect(cuadro()).toBeEnabled());
  });

  it('si el envío falla (p. ej. ya hay una respuesta en curso desde otra pestaña), avisa con el motivo y devuelve lo escrito al cuadro', async () => {
    const user = userEvent.setup();
    mocks.enviar.mockRejectedValue(new Error('Todavía estoy respondiendo tu mensaje anterior. Espera un momento y vuelve a intentarlo.'));
    render(<AsistenteAreaPage area="ia-academy" />);
    await user.type(cuadro(), 'segunda pregunta{Enter}');
    await waitFor(() => expect(mocks.toastError).toHaveBeenCalledWith('No se pudo enviar el mensaje', { description: expect.stringContaining('Espera un momento') }));
    expect(cuadro()).toHaveValue('segunda pregunta');
    expect(cuadro()).toBeEnabled();
  });

  it('el botón de enviar está apagado con el cuadro vacío o con solo espacios', async () => {
    const user = userEvent.setup();
    render(<AsistenteAreaPage area="hubux" />);
    expect(screen.getByRole('button', { name: 'Enviar pregunta' })).toBeDisabled();
    await user.type(cuadro(), '   ');
    expect(screen.getByRole('button', { name: 'Enviar pregunta' })).toBeDisabled();
  });
});

describe('sin número de WhatsApp registrado', () => {
  beforeEach(() => { mocks.perfil = perfilCon({ celular: '', tieneCelular: false }); });

  it('no deja escribir ni enviar: sale el aviso de que debe registrarse y el formulario para hacerlo ahí mismo', () => {
    render(<AsistenteAreaPage area="hubux" />);
    expect(screen.queryByRole('textbox', { name: 'Tu pregunta para el asistente' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Enviar pregunta' })).toBeNull();
    const aviso = screen.getByRole('region', { name: 'Registra tu número de WhatsApp' });
    expect(within(aviso).getByText(/Para hablar con Orbit Hubux debes registrar tu número/)).toBeInTheDocument();
    expect(within(aviso).getByText(/también por WhatsApp/)).toBeInTheDocument();
    expect(within(aviso).getByText(/Hasta que lo registres no podrás enviar mensajes/)).toBeInTheDocument();
    expect(within(aviso).getByRole('button', { name: 'Registrar número' })).toBeInTheDocument();
    // Tampoco se ofrecen las preguntas sugeridas, que enviarían un mensaje.
    expect(screen.queryByText('¿Qué quieres saber de Hubux?')).toBeNull();
  });

  it('con conversación anterior, la conversación se ve y el registro ocupa el lugar del cuadro de mensaje', () => {
    mocks.mensajes = [mensaje('m1', 'usuario', 'hola equipo', 1)];
    render(<AsistenteAreaPage area="hubux" />);
    expect(screen.getByText('hola equipo')).toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: 'Tu pregunta para el asistente' })).toBeNull();
    expect(screen.getByRole('region', { name: 'Registra tu número de WhatsApp' })).toBeInTheDocument();
  });

  it('registrar el número ahí mismo lo guarda; un formato que no sirve se avisa al instante, sin llamar al servidor', async () => {
    const user = userEvent.setup();
    render(<AsistenteAreaPage area="hubux" />);
    const aviso = screen.getByRole('region', { name: 'Registra tu número de WhatsApp' });
    const campo = within(aviso).getByLabelText('Número de WhatsApp');
    await user.type(campo, '12345');
    await user.click(within(aviso).getByRole('button', { name: 'Registrar número' }));
    expect(await within(aviso).findByRole('alert')).toHaveTextContent(/indicativo de país/);
    expect(mocks.registrar).not.toHaveBeenCalled();

    await user.clear(campo);
    await user.type(campo, '300 123 4567');
    await user.click(within(aviso).getByRole('button', { name: 'Registrar número' }));
    await waitFor(() => expect(mocks.registrar).toHaveBeenCalledWith('300 123 4567'));
    expect(mocks.toastSuccess).toHaveBeenCalledWith('Número guardado');
  });

  it('si el servidor rechaza el número (p. ej. ya es de otra persona), el motivo se muestra en el formulario', async () => {
    const user = userEvent.setup();
    mocks.registrar.mockRejectedValue(new Error('Ese número ya está registrado por otra persona.'));
    render(<AsistenteAreaPage area="hubux" />);
    const aviso = screen.getByRole('region', { name: 'Registra tu número de WhatsApp' });
    await user.type(within(aviso).getByLabelText('Número de WhatsApp'), '300 123 4567');
    await user.click(within(aviso).getByRole('button', { name: 'Registrar número' }));
    expect(await within(aviso).findByRole('alert')).toHaveTextContent('Ese número ya está registrado por otra persona.');
  });

  it('mientras llegan los datos del perfil no se muestra el aviso (sin parpadeo) y tampoco se puede enviar', () => {
    mocks.perfil = perfilCon({ cargando: true, celular: '', tieneCelular: false });
    render(<AsistenteAreaPage area="hubux" />);
    expect(screen.queryByRole('region', { name: 'Registra tu número de WhatsApp' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Enviar pregunta' })).toBeDisabled();
  });

  it('aunque algo intentara enviar sin número, la pantalla no llama al servidor', async () => {
    const user = userEvent.setup();
    mocks.perfil = perfilCon({ cargando: true, celular: '', tieneCelular: false });
    render(<AsistenteAreaPage area="hubux" />);
    await user.click(screen.getByRole('button', { name: /¿Qué espacios están libres mañana\?/ }));
    expect(mocks.enviar).not.toHaveBeenCalled();
  });
});

describe('ajustes de Orbit (panel al lado de la conversación)', () => {
  const panel = () => screen.getByRole('region', { name: /Ajustes de / });
  const editar = async (user: ReturnType<typeof userEvent.setup>) => { await user.click(within(panel()).getByRole('button', { name: 'Editar' })); };
  const guardarCambios = () => within(panel()).getByRole('button', { name: 'Guardar cambios' });
  /** Valor (en texto) del dato informativo con esa etiqueta. */
  const dato = (etiqueta: string) => within(panel()).getByText(etiqueta, { selector: 'dt' }).parentElement?.querySelector('dd')?.textContent?.trim();

  it('por defecto es informativo: muestra los datos como texto, sin campos, con un solo botón «Editar»', () => {
    render(<AsistenteAreaPage area="hubux" />);
    const p = within(panel());
    expect(dato('Número de WhatsApp')).toMatch(/\+57 300 123 4567.*Registrado/);
    expect(dato('Te llama')).toMatch(/Luis/);
    expect(dato('Tono')).toBe('Estándar');
    expect(dato('Nombre del agente')).toBe('Orbit Hubux');
    expect(p.queryAllByRole('textbox')).toHaveLength(0);
    expect(p.queryByRole('combobox')).toBeNull();
    expect(p.queryByRole('button', { name: 'Guardar cambios' })).toBeNull();
    expect(p.getByRole('button', { name: 'Editar' })).toBeInTheDocument();
  });

  it('muestra lo que la persona ya eligió', () => {
    mocks.perfil = perfilCon({ preferencias: { apodo: 'Jefa', tono: 'directo', nombreAgente: 'Nova' } });
    render(<AsistenteAreaPage area="hubux" />);
    expect(dato('Te llama')).toBe('Jefa');
    expect(dato('Tono')).toBe('Directo');
    expect(dato('Nombre del agente')).toBe('Nova');
  });

  it('«Editar» pasa los datos a campos y el botón cambia a «Guardar cambios» (apagado mientras no haya cambios)', async () => {
    const user = userEvent.setup();
    render(<AsistenteAreaPage area="hubux" />);
    await editar(user);
    const p = within(panel());
    expect(p.queryByRole('button', { name: 'Editar' })).toBeNull();
    expect(p.getByLabelText('Número de WhatsApp')).toHaveValue('+57 300 123 4567');
    expect(p.getByLabelText('¿Cómo quieres que te llame?')).toHaveAttribute('placeholder', 'Luis');
    expect(p.getByLabelText('Nombre del agente')).toHaveAttribute('placeholder', 'Orbit Hubux');
    expect(guardarCambios()).toBeDisabled();
    await user.type(p.getByLabelText('Nombre del agente'), 'Nova');
    expect(guardarCambios()).toBeEnabled();
  });

  it('el tono ofrece exactamente Directo, Amigable, Profesional y Argumentativo', async () => {
    const user = userEvent.setup();
    render(<AsistenteAreaPage area="fullservice" />);
    await editar(user);
    await user.click(within(panel()).getByRole('combobox', { name: 'Tono de comunicación' }));
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Directo', 'Amigable', 'Profesional', 'Argumentativo']);
  });

  it('guarda el apodo, el tono y el nombre del agente de ESA área, sin tocar el número si no cambió', async () => {
    const user = userEvent.setup();
    render(<AsistenteAreaPage area="ia-academy" />);
    await editar(user);
    await user.type(within(panel()).getByLabelText('¿Cómo quieres que te llame?'), 'Jefa');
    await user.click(within(panel()).getByRole('combobox', { name: 'Tono de comunicación' }));
    await user.click(screen.getByRole('option', { name: 'Argumentativo' }));
    await user.type(within(panel()).getByLabelText('Nombre del agente'), 'Nova');
    await user.click(guardarCambios());
    await waitFor(() => expect(mocks.guardarPrefs).toHaveBeenCalledWith('ia-academy', { apodo: 'Jefa', tono: 'argumentativo', nombreAgente: 'Nova' }));
    expect(mocks.registrar).not.toHaveBeenCalled();
    expect(mocks.toastSuccess).toHaveBeenCalledWith('Cambios guardados');
    // Al terminar vuelve a la vista informativa.
    await waitFor(() => expect(within(panel()).getByRole('button', { name: 'Editar' })).toBeInTheDocument());
  });

  it('cambiar solo el número guarda solo el número', async () => {
    const user = userEvent.setup();
    render(<AsistenteAreaPage area="hubux" />);
    await editar(user);
    const campo = within(panel()).getByLabelText('Número de WhatsApp');
    await user.clear(campo);
    await user.type(campo, '311 000 0000');
    await user.click(guardarCambios());
    await waitFor(() => expect(mocks.registrar).toHaveBeenCalledWith('311 000 0000'));
    expect(mocks.guardarPrefs).not.toHaveBeenCalled();
  });

  it('un número que no sirve se avisa al instante y no se guarda nada (tampoco las preferencias); se sigue editando', async () => {
    const user = userEvent.setup();
    render(<AsistenteAreaPage area="hubux" />);
    await editar(user);
    const p = within(panel());
    await user.clear(p.getByLabelText('Número de WhatsApp'));
    await user.type(p.getByLabelText('Número de WhatsApp'), '12345');
    await user.type(p.getByLabelText('Nombre del agente'), 'Nova');
    await user.click(guardarCambios());
    expect(await p.findByRole('alert')).toHaveTextContent(/indicativo de país/);
    expect(mocks.registrar).not.toHaveBeenCalled();
    expect(mocks.guardarPrefs).not.toHaveBeenCalled();
    expect(p.getByLabelText('Nombre del agente')).toHaveValue('Nova');
  });

  it('no se puede dejar el número vacío si ya había uno registrado', async () => {
    const user = userEvent.setup();
    render(<AsistenteAreaPage area="hubux" />);
    await editar(user);
    await user.clear(within(panel()).getByLabelText('Número de WhatsApp'));
    await user.click(guardarCambios());
    expect(await within(panel()).findByRole('alert')).toHaveTextContent('Escribe tu número de celular.');
    expect(mocks.registrar).not.toHaveBeenCalled();
  });

  it('si el servidor rechaza el número (p. ej. ya es de otra persona), se muestra el motivo, no se guardan las preferencias y se sigue editando', async () => {
    const user = userEvent.setup();
    mocks.registrar.mockRejectedValue(new Error('Ese número ya está registrado por otra persona.'));
    render(<AsistenteAreaPage area="hubux" />);
    await editar(user);
    const p = within(panel());
    await user.clear(p.getByLabelText('Número de WhatsApp'));
    await user.type(p.getByLabelText('Número de WhatsApp'), '311 000 0000');
    await user.type(p.getByLabelText('Nombre del agente'), 'Nova');
    await user.click(guardarCambios());
    expect(await p.findByRole('alert')).toHaveTextContent('Ese número ya está registrado por otra persona.');
    expect(mocks.guardarPrefs).not.toHaveBeenCalled();
    expect(mocks.toastSuccess).not.toHaveBeenCalled();
    expect(p.getByLabelText('Nombre del agente')).toBeInTheDocument();
  });

  it('número y preferencias juntos: se guardan los dos y se avisa una sola vez', async () => {
    const user = userEvent.setup();
    render(<AsistenteAreaPage area="hubux" />);
    await editar(user);
    const p = within(panel());
    await user.clear(p.getByLabelText('Número de WhatsApp'));
    await user.type(p.getByLabelText('Número de WhatsApp'), '311 000 0000');
    await user.type(p.getByLabelText('¿Cómo quieres que te llame?'), 'Jefa');
    await user.click(guardarCambios());
    await waitFor(() => expect(mocks.registrar).toHaveBeenCalledWith('311 000 0000'));
    await waitFor(() => expect(mocks.guardarPrefs).toHaveBeenCalledWith('hubux', { apodo: 'Jefa', tono: '', nombreAgente: '' }));
    expect(mocks.toastSuccess).toHaveBeenCalledTimes(1);
  });

  it('si no se pueden guardar las preferencias, avisa con el motivo y se sigue editando', async () => {
    const user = userEvent.setup();
    mocks.guardarPrefs.mockRejectedValue(new Error('Sin conexión'));
    render(<AsistenteAreaPage area="hubux" />);
    await editar(user);
    await user.type(within(panel()).getByLabelText('Nombre del agente'), 'Nova');
    await user.click(guardarCambios());
    await waitFor(() => expect(mocks.toastError).toHaveBeenCalledWith('No se pudieron guardar los cambios', { description: 'Sin conexión' }));
    expect(within(panel()).getByLabelText('Nombre del agente')).toHaveValue('Nova');
  });

  it('«Cancelar» descarta lo escrito y vuelve a la vista informativa sin guardar nada', async () => {
    const user = userEvent.setup();
    render(<AsistenteAreaPage area="hubux" />);
    await editar(user);
    await user.type(within(panel()).getByLabelText('Nombre del agente'), 'Nova');
    await user.click(within(panel()).getByRole('button', { name: 'Cancelar' }));
    expect(within(panel()).getByRole('button', { name: 'Editar' })).toBeInTheDocument();
    expect(within(panel()).queryByText('Nova')).toBeNull();
    expect(mocks.guardarPrefs).not.toHaveBeenCalled();
    expect(mocks.registrar).not.toHaveBeenCalled();
    await editar(user);
    expect(within(panel()).getByLabelText('Nombre del agente')).toHaveValue('');
  });

  it('sin número registrado el panel dice «Sin registrar», y se puede registrar desde «Editar»', async () => {
    const user = userEvent.setup();
    mocks.perfil = perfilCon({ celular: '', tieneCelular: false });
    render(<AsistenteAreaPage area="hubux" />);
    expect(within(panel()).getByText('Sin registrar')).toBeInTheDocument();
    await editar(user);
    await user.type(within(panel()).getByLabelText('Número de WhatsApp'), '300 123 4567');
    await user.click(guardarCambios());
    await waitFor(() => expect(mocks.registrar).toHaveBeenCalledWith('300 123 4567'));
  });
});

describe('eliminar la conversación', () => {
  it('sin mensajes no hay nada que eliminar', () => {
    render(<AsistenteAreaPage area="hubux" />);
    expect(screen.getByRole('button', { name: 'Eliminar conversación' })).toBeDisabled();
  });

  it('pide confirmación, dice que solo es de esta área, y borra únicamente la conversación del área', async () => {
    const user = userEvent.setup();
    mocks.mensajes = [mensaje('m1', 'usuario', 'hola', 1), mensaje('m2', 'asistente', 'qué tal', 2)];
    render(<AsistenteAreaPage area="ia-academy" />);
    await user.click(screen.getByRole('button', { name: 'Eliminar conversación' }));
    expect(screen.getByText(/de este chat con Orbit IA Academy\. Los datos del área y tus chats de otras áreas no se tocan/)).toBeInTheDocument();
    expect(mocks.borrar).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Eliminar chat' }));
    await waitFor(() => expect(mocks.borrar).toHaveBeenCalledWith('ia-academy'));
  });
});

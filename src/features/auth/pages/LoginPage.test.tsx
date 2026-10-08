import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

/* Estado de `useAuth` mutable: cada prueba fija la fase de verificación y luego la hace avanzar, como lo haría Firebase. */
const fb = vi.hoisted(() => ({
  auth: {} as Record<string, unknown>,
  navigate: vi.fn(),
  escritorio: true,
}));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => fb.auth }));
vi.mock('react-router-dom', () => ({
  useNavigate: () => fb.navigate,
  useLocation: () => ({ state: null, pathname: '/login' }),
}));
vi.mock('@/features/auth/components/GhostFibersBackground', () => ({ GhostFibersBackground: () => <div data-testid="fibras" /> }));
vi.mock('@/hooks/useEsEscritorio', () => ({ useEsEscritorio: () => fb.escritorio }));

import LoginPage from './LoginPage';
import { MENSAJE_ACCESO_NO_VERIFICADO, MENSAJE_NO_AUTORIZADO } from '@/lib/mensajesAcceso';

const sesion = { login: vi.fn(), loginWithMicrosoft: vi.fn(), pendingLinkEmail: null, roles: ['ia-academy'], currentUser: { email: 'ana@campuslands.com' } };

beforeEach(() => {
  fb.navigate.mockReset();
  fb.escritorio = true;
});

describe('LoginPage — mensaje de acceso', () => {
  it('mientras el servidor confirma el correo no dice «no autorizado»; entra cuando llega el acceso', () => {
    fb.auth = { ...sesion, isAuthorized: false, loading: true, accesoNoVerificado: false };
    const { rerender } = render(<LoginPage />);
    expect(screen.queryByText(MENSAJE_NO_AUTORIZADO)).toBeNull();
    expect(fb.navigate).not.toHaveBeenCalled();

    fb.auth = { ...fb.auth, isAuthorized: true, loading: false };
    rerender(<LoginPage />);
    expect(fb.navigate).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(MENSAJE_NO_AUTORIZADO)).toBeNull();
  });

  it('sin veredicto del servidor (sin conexión) muestra que no pudo verificar, no que no está autorizado', () => {
    fb.auth = { ...sesion, isAuthorized: false, loading: false, accesoNoVerificado: true };
    render(<LoginPage />);
    expect(screen.getByText(MENSAJE_ACCESO_NO_VERIFICADO)).toBeInTheDocument();
    expect(screen.queryByText(MENSAJE_NO_AUTORIZADO)).toBeNull();
  });

  it('con el veredicto del servidor (correo sin documento) sí muestra «no autorizado»', () => {
    fb.auth = { ...sesion, isAuthorized: false, loading: false, accesoNoVerificado: false };
    render(<LoginPage />);
    expect(screen.getByText(MENSAJE_NO_AUTORIZADO)).toBeInTheDocument();
    expect(screen.queryByText(MENSAJE_ACCESO_NO_VERIFICADO)).toBeNull();
  });
});

describe('LoginPage — diseño', () => {
  const sinSesion = () => {
    fb.auth = { login: vi.fn(), loginWithMicrosoft: vi.fn(), pendingLinkEmail: null, roles: [], currentUser: null, isAuthorized: false, loading: false, accesoNoVerificado: false };
  };

  it('tiene un título, la explicación y los dos accesos corporativos', () => {
    sinSesion();
    render(<LoginPage />);
    expect(screen.getByRole('heading', { level: 1, name: 'Inicia sesión' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Continuar con Google' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Continuar con Microsoft' })).toBeEnabled();
    expect(screen.getByText(/solo para personal autorizado/i)).toBeInTheDocument();
  });

  it('no ofrece cambiar de tema: el login tiene una apariencia fija', () => {
    sinSesion();
    render(<LoginPage />);
    expect(screen.queryByRole('button', { name: /modo|tema/i })).toBeNull();
    // Solo los dos botones de acceso.
    expect(screen.getAllByRole('button')).toHaveLength(2);
  });

  it('usa solo el texto en el panel de marca y solo el ícono en móvil, nunca el logo combinado anterior', () => {
    sinSesion();
    const { container } = render(<LoginPage />);
    const imagenes = [...container.querySelectorAll('img')].map((img) => img.getAttribute('src'));
    expect(imagenes).toContain('/campuslands-texto.svg');
    expect(imagenes).toContain('/campuslands-icon-vertical.svg');
    expect(imagenes).not.toContain('/login-icon.svg');
    // El ícono es solo de la versión móvil; el texto, solo del panel de escritorio.
    expect(container.querySelector('img[src="/campuslands-icon-vertical.svg"]')?.className).toContain('lg:hidden');
    expect(container.querySelector('aside')?.className).toContain('hidden');
    expect(container.querySelector('aside img[src="/campuslands-texto.svg"]')).not.toBeNull();
  });

  it('el fondo animado solo se crea en escritorio (en móvil no se abre un contexto WebGL)', () => {
    sinSesion();
    fb.escritorio = true;
    const { unmount } = render(<LoginPage />);
    expect(screen.getByTestId('fibras')).toBeInTheDocument();
    unmount();
    fb.escritorio = false;
    render(<LoginPage />);
    expect(screen.queryByTestId('fibras')).toBeNull();
  });

  it('el panel de marca tiene el mensaje principal y no lista áreas ni módulos', () => {
    sinSesion();
    const { container } = render(<LoginPage />);
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Todo el trabajo del equipo, en un solo lugar.');
    expect(container.querySelector('aside ul')).toBeNull();
    for (const area of ['FullService', 'Tech Leap', 'IA Academy', 'Hubux']) expect(screen.queryByText(new RegExp(area))).toBeNull();
  });

  it('cada botón inicia su proveedor; mientras se espera, ese botón dice «Conectando…» y los dos quedan deshabilitados', async () => {
    sinSesion();
    const user = userEvent.setup();
    const pendiente = new Promise<void>(() => {});
    (fb.auth.login as ReturnType<typeof vi.fn>).mockReturnValue(pendiente);
    const { container } = render(<LoginPage />);
    await user.click(screen.getByRole('button', { name: 'Continuar con Google' }));
    expect(fb.auth.login).toHaveBeenCalledTimes(1);
    expect(fb.auth.loginWithMicrosoft).not.toHaveBeenCalled();

    const enCurso = screen.getByRole('button', { name: 'Conectando con Google…' });
    expect(enCurso).toBeDisabled();
    expect(enCurso).toHaveAttribute('aria-busy', 'true');
    expect(enCurso.querySelector('svg.animate-spin')).not.toBeNull();
    // El otro proveedor sigue con su texto de siempre, apagado y sin spinner.
    const otro = screen.getByRole('button', { name: 'Continuar con Microsoft' });
    expect(otro).toBeDisabled();
    expect(otro).toHaveAttribute('aria-busy', 'false');
    expect(container.querySelectorAll('.animate-spin')).toHaveLength(1);
    // Aviso para lectores de pantalla.
    expect(screen.getByRole('status')).toHaveTextContent('Conectando con Google…');
  });

  it('si la persona cierra la ventana del proveedor, el botón vuelve a su estado normal', async () => {
    sinSesion();
    const user = userEvent.setup();
    (fb.auth.loginWithMicrosoft as ReturnType<typeof vi.fn>).mockRejectedValueOnce({ code: 'auth/popup-closed-by-user' });
    render(<LoginPage />);
    await user.click(screen.getByRole('button', { name: 'Continuar con Microsoft' }));
    expect(await screen.findByRole('button', { name: 'Continuar con Microsoft' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Continuar con Google' })).toBeEnabled();
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });

  it('Microsoft: cerrar la ventana no muestra error, y un bloqueo de ventanas emergentes sí explica qué hacer', async () => {
    sinSesion();
    const user = userEvent.setup();
    const microsoft = fb.auth.loginWithMicrosoft as ReturnType<typeof vi.fn>;
    microsoft.mockRejectedValueOnce({ code: 'auth/popup-closed-by-user' });
    render(<LoginPage />);
    await user.click(screen.getByRole('button', { name: 'Continuar con Microsoft' }));
    expect(screen.queryByRole('alert')).toBeNull();
    expect(await screen.findByRole('button', { name: 'Continuar con Microsoft' })).toBeEnabled();

    microsoft.mockRejectedValueOnce({ code: 'auth/popup-blocked' });
    await user.click(screen.getByRole('button', { name: 'Continuar con Microsoft' }));
    expect(await screen.findByText(/bloqueó la ventana emergente/)).toBeInTheDocument();
  });

  it('si Google falla se muestra el error y se puede volver a intentar', async () => {
    sinSesion();
    const user = userEvent.setup();
    (fb.auth.login as ReturnType<typeof vi.fn>).mockRejectedValueOnce(new Error('falló'));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    render(<LoginPage />);
    await user.click(screen.getByRole('button', { name: 'Continuar con Google' }));
    expect(await screen.findByText('Error al iniciar sesión con Google.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Continuar con Google' })).toBeEnabled();
  });
});

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

/* Estado de `useAuth` mutable: cada prueba fija la fase de verificación y luego la hace avanzar, como lo haría Firebase. */
const fb = vi.hoisted(() => ({
  auth: {} as Record<string, unknown>,
  navigate: vi.fn(),
}));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => fb.auth }));
vi.mock('react-router-dom', () => ({
  useNavigate: () => fb.navigate,
  useLocation: () => ({ state: null, pathname: '/login' }),
}));

import LoginPage from './LoginPage';
import { guiaInicial } from '@/lib/rutaInicial';
import { DURACION_INGRESO_MS } from '../data/ingresoExitosoData';
import { MENSAJE_ACCESO_NO_VERIFICADO, MENSAJE_NO_AUTORIZADO } from '@/lib/mensajesAcceso';

const sesion = { login: vi.fn(), loginWithMicrosoft: vi.fn(), pendingLinkEmail: null, roles: ['ia-academy'], currentUser: { email: 'ana@campuslands.com' } };

beforeEach(() => {
  fb.navigate.mockReset();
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
    expect(screen.getByRole('heading', { level: 1, name: 'Bienvenido de nuevo' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Continuar con Google' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Continuar con Microsoft' })).toBeEnabled();
    expect(screen.getByText(/solo para personal autorizado/i)).toBeInTheDocument();
  });

  it('no ofrece cambiar de tema: el login tiene una apariencia fija', () => {
    sinSesion();
    render(<LoginPage />);
    expect(screen.queryByRole('button', { name: /modo|tema/i })).toBeNull();
    // Solo los dos botones de acceso: sin correo ni contraseña, sin enlaces ni un «o» que prometa otra forma de entrar.
    expect(screen.getAllByRole('button')).toHaveLength(2);
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(screen.queryByRole('link')).toBeNull();
    expect(screen.queryByText(/^o$/)).toBeNull();
  });

  it('toda la página es clara fija, con la web en el tema que sea: panel de marca blanco y panel de acceso celeste, ambos con degradado', () => {
    sinSesion();
    const { container } = render(<LoginPage />);
    expect(container.firstElementChild?.className).toContain('acceso-claro');
    expect(container.querySelector('aside')?.className).toContain('from-[hsl(var(--acceso-tarjeta))]');
    expect(container.querySelector('main')?.className).toContain('from-[hsl(var(--acceso-fondo))]');
    expect(container.querySelector('aside')?.className).toContain('bg-gradient-to-br');
    expect(container.querySelector('main')?.className).toContain('bg-gradient-to-br');
  });

  it('el panel de marca lleva el nombre arriba y el casco al centro; en móvil solo el casco, nunca el logo combinado anterior', () => {
    sinSesion();
    const { container } = render(<LoginPage />);
    const imagenes = [...container.querySelectorAll('img')].map((img) => img.getAttribute('src'));
    expect(imagenes).toContain('/campuslands-texto.svg');
    expect(imagenes).toContain('/campuslands-icon-vertical.svg');
    expect(imagenes).not.toContain('/login-icon.svg');
    // El panel de marca es solo de escritorio y tiene el nombre y el casco (decorativo: el nombre ya lo dice).
    const panel = container.querySelector('aside');
    expect(panel?.className).toContain('hidden');
    expect(panel?.querySelector('img[src="/campuslands-texto.svg"]')).not.toBeNull();
    const casco = panel?.querySelector('img[src="/campuslands-icon-vertical.svg"]');
    expect(casco).toHaveAttribute('aria-hidden', 'true');
    expect(casco?.className).toContain('motion-reduce:animate-none');
    // En móvil el casco va sobre la tarjeta y se oculta en escritorio.
    expect(container.querySelector('main img[src="/campuslands-icon-vertical.svg"]')?.className).toContain('lg:hidden');
    expect(container.querySelector('main img[src="/campuslands-texto.svg"]')).toBeNull();
  });

  it('el panel de marca tiene el mensaje del CRM y no lista áreas ni módulos', () => {
    sinSesion();
    const { container } = render(<LoginPage />);
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Tus clientes, tu equipo y tus proyectos, conectados en un solo lugar.');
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
    // El título de la alerta hereda el color del aviso: los h1-h6 de la base llevan el color claro de Cobalto y sobre la tarjeta blanca no se leería.
    expect(screen.getByRole('alert').querySelector('h5')?.className).toContain('text-inherit');
    expect(screen.getByRole('button', { name: 'Continuar con Google' })).toBeEnabled();
  });
});

describe('LoginPage — ingreso exitoso', () => {
  const cuenta = { email: 'ana@campuslands.com', displayName: 'Ana Pérez' };
  const sinSesion = () => {
    fb.auth = { login: vi.fn(), loginWithMicrosoft: vi.fn(), pendingLinkEmail: null, roles: ['ia-academy'], currentUser: null, isAuthorized: false, loading: false, accesoNoVerificado: false };
  };
  /** Pulsa un proveedor y deja el acceso «en curso» (la ventana emergente sigue abierta). */
  const elegir = (nombre: 'Google' | 'Microsoft') => {
    const proveedor = (nombre === 'Google' ? fb.auth.login : fb.auth.loginWithMicrosoft) as ReturnType<typeof vi.fn>;
    proveedor.mockReturnValue(new Promise<void>(() => {}));
    fireEvent.click(screen.getByRole('button', { name: `Continuar con ${nombre}` }));
  };
  const avanzar = (ms: number) => {
    let restante = ms;
    do {
      const paso = Math.min(100, restante);
      act(() => { vi.advanceTimersByTime(paso); });
      restante -= paso;
    } while (restante > 0);
  };

  /**
   * Registra si un texto llegó a AGREGARSE al documento en algún momento. Mirar el DOM al final no basta: una pantalla que aparece y se
   * quita en el mismo ciclo de React (un destello de un fotograma) no deja rastro, pero la persona sí la vería.
   */
  const vigilarAparicion = (texto: string) => {
    let aparecio = false;
    const revisar = (registros: MutationRecord[]) => {
      for (const registro of registros) {
        registro.addedNodes.forEach((nodo) => { if (nodo.textContent?.includes(texto)) aparecio = true; });
      }
    };
    const observador = new MutationObserver(revisar);
    observador.observe(document.body, { childList: true, subtree: true });
    return {
      /** Vacía los registros pendientes y dice si el texto apareció alguna vez. */
      aparecio: () => { revisar(observador.takeRecords()); return aparecio; },
      detener: () => observador.disconnect(),
    };
  };

  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('tras elegir un proveedor: verifica el acceso, celebra el ingreso con el nombre y, al terminar, entra al CRM', () => {
    sinSesion();
    const { rerender } = render(<LoginPage />);
    elegir('Google');

    // La cuenta se autenticó, pero el servidor aún confirma que el correo tenga acceso.
    fb.auth = { ...fb.auth, currentUser: cuenta, loading: true };
    rerender(<LoginPage />);
    expect(screen.getByText('Verificando tu acceso…')).toBeInTheDocument();
    expect(screen.queryByText('Ingreso exitoso')).toBeNull();
    expect(fb.navigate).not.toHaveBeenCalled();

    // El servidor confirma el acceso: ahora sí, el ingreso es exitoso.
    fb.auth = { ...fb.auth, loading: false, isAuthorized: true };
    rerender(<LoginPage />);
    expect(screen.getByText('Ingreso exitoso')).toBeInTheDocument();
    expect(screen.getByText('Hola, Ana')).toBeInTheDocument();
    expect(screen.queryByText('Verificando tu acceso…')).toBeNull();
    // Mientras se ve la animación no se navega, y la página de login ya no está (ni su fondo animado).
    expect(fb.navigate).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: /Continuar con/ })).toBeNull();

    // Al terminar, entra por la pantalla que le corresponde, reemplazando /login en el historial.
    avanzar(DURACION_INGRESO_MS + 300);
    expect(fb.navigate).toHaveBeenCalledTimes(1);
    expect(fb.navigate).toHaveBeenCalledWith(guiaInicial(['ia-academy']) ?? '/', { replace: true });
  });

  it('el observador detecta una aparición real, aunque se quite enseguida (control de las pruebas de «no celebra»)', () => {
    sinSesion();
    const { rerender } = render(<LoginPage />);
    const celebracion = vigilarAparicion('Ingreso exitoso');
    elegir('Google');
    fb.auth = { ...fb.auth, currentUser: cuenta, loading: false, isAuthorized: true };
    rerender(<LoginPage />);
    // La pantalla de éxito se dibuja…
    fb.auth = { ...fb.auth, isAuthorized: false };
    rerender(<LoginPage />);
    // …y se retiró en el mismo test: el DOM final ya no la tiene, pero sí quedó registrada.
    expect(screen.queryByText('Ingreso exitoso')).toBeNull();
    expect(celebracion.aparecio()).toBe(true);
    celebracion.detener();
  });

  it('también con Microsoft', () => {
    sinSesion();
    const { rerender } = render(<LoginPage />);
    elegir('Microsoft');
    fb.auth = { ...fb.auth, currentUser: { ...cuenta, displayName: 'LUIS GÓMEZ' }, loading: false, isAuthorized: true };
    rerender(<LoginPage />);
    expect(screen.getByText('Hola, Luis')).toBeInTheDocument();
    avanzar(DURACION_INGRESO_MS + 300);
    expect(fb.navigate).toHaveBeenCalledTimes(1);
  });

  it('«Entrar ahora» entra sin esperar el tiempo completo, una sola vez', () => {
    sinSesion();
    const { rerender } = render(<LoginPage />);
    elegir('Google');
    fb.auth = { ...fb.auth, currentUser: cuenta, loading: false, isAuthorized: true };
    rerender(<LoginPage />);
    fireEvent.click(screen.getByRole('button', { name: 'Entrar ahora' }));
    avanzar(300);
    expect(fb.navigate).toHaveBeenCalledTimes(1);
    avanzar(DURACION_INGRESO_MS * 2);
    expect(fb.navigate).toHaveBeenCalledTimes(1);
  });

  it('con la sesión ya abierta (no ingresó desde esta página) entra directo, sin celebración', () => {
    fb.auth = { ...sesion, isAuthorized: true, loading: false, accesoNoVerificado: false, currentUser: cuenta };
    render(<LoginPage />);
    expect(fb.navigate).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Ingreso exitoso')).toBeNull();
  });

  it('al abrir la app (aún cargando la sesión) muestra el spinner simple, sin hablar de verificación', () => {
    fb.auth = { ...sesion, isAuthorized: false, loading: true, accesoNoVerificado: false, currentUser: null };
    render(<LoginPage />);
    expect(screen.queryByText('Verificando tu acceso…')).toBeNull();
    expect(screen.queryByText('Ingreso exitoso')).toBeNull();
  });

  it('si la cuenta no está autorizada NO celebra: avisa y deja los botones disponibles para probar con otra cuenta', () => {
    sinSesion();
    const { rerender } = render(<LoginPage />);
    const celebracion = vigilarAparicion('Ingreso exitoso');
    elegir('Google');
    fb.auth = { ...fb.auth, currentUser: cuenta, loading: true };
    rerender(<LoginPage />);
    fb.auth = { ...fb.auth, loading: false, isAuthorized: false };
    rerender(<LoginPage />);

    expect(screen.queryByText('Ingreso exitoso')).toBeNull();
    // Ni siquiera un destello: la pantalla de éxito no llegó a dibujarse en ningún momento.
    expect(celebracion.aparecio()).toBe(false);
    celebracion.detener();
    expect(screen.getByText(MENSAJE_NO_AUTORIZADO)).toBeInTheDocument();
    // Antes quedaban deshabilitados para siempre tras un acceso que no se podía usar.
    expect(screen.getByRole('button', { name: 'Continuar con Google' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Continuar con Microsoft' })).toBeEnabled();
    avanzar(DURACION_INGRESO_MS + 1000);
    expect(fb.navigate).not.toHaveBeenCalled();
  });

  it('sin conexión (el servidor no confirmó el acceso) NO celebra y deja reintentar', () => {
    sinSesion();
    const { rerender } = render(<LoginPage />);
    const celebracion = vigilarAparicion('Ingreso exitoso');
    elegir('Microsoft');
    fb.auth = { ...fb.auth, currentUser: cuenta, loading: false, isAuthorized: false, accesoNoVerificado: true };
    rerender(<LoginPage />);

    expect(screen.queryByText('Ingreso exitoso')).toBeNull();
    expect(celebracion.aparecio()).toBe(false);
    celebracion.detener();
    expect(screen.getByText(MENSAJE_ACCESO_NO_VERIFICADO)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Continuar con Microsoft' })).toBeEnabled();
    avanzar(DURACION_INGRESO_MS + 1000);
    expect(fb.navigate).not.toHaveBeenCalled();
  });

  it('si el acceso se concede y luego se retira mientras se ve la animación, la animación se va y se avisa', () => {
    sinSesion();
    const { rerender } = render(<LoginPage />);
    elegir('Google');
    fb.auth = { ...fb.auth, currentUser: cuenta, loading: false, isAuthorized: true };
    rerender(<LoginPage />);
    expect(screen.getByText('Ingreso exitoso')).toBeInTheDocument();

    fb.auth = { ...fb.auth, isAuthorized: false };
    rerender(<LoginPage />);
    expect(screen.queryByText('Ingreso exitoso')).toBeNull();
    expect(screen.getByText(MENSAJE_NO_AUTORIZADO)).toBeInTheDocument();
    avanzar(DURACION_INGRESO_MS + 1000);
    expect(fb.navigate).not.toHaveBeenCalled();
  });
});

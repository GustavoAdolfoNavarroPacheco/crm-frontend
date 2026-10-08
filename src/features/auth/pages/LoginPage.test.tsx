import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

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
vi.mock('@/features/auth/components/GhostFibersBackground', () => ({ GhostFibersBackground: () => null }));
vi.mock('@/components/layout/ThemeToggle', () => ({ ThemeToggle: () => null }));

import LoginPage from './LoginPage';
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

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import type { RoleSlug } from '@/lib/permissions';

const { sesion } = vi.hoisted(() => ({
  sesion: {
    current: { currentUser: null, isAuthorized: false, loading: false, roles: [] } as {
      currentUser: { email: string } | null;
      isAuthorized: boolean;
      loading: boolean;
      roles: RoleSlug[];
    },
  },
}));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => sesion.current }));

import ProtectedRoute from './ProtectedRoute';
import RequireModuleAccess from './RequireModuleAccess';
import { DefaultRedirect } from './DefaultRedirect';

function Ubicacion() {
  const { pathname, state } = useLocation();
  return <p data-testid="ubicacion">{pathname}{(state as { error?: string } | null)?.error ? ` · ${(state as { error: string }).error}` : ''}</p>;
}

const entrar = (roles: RoleSlug[], email = 'persona@campuslands.com') => {
  sesion.current = { currentUser: { email }, isAuthorized: true, loading: false, roles };
};

describe('ProtectedRoute', () => {
  const montar = () =>
    render(
      <MemoryRouter initialEntries={['/privado']}>
        <Routes>
          <Route path="/login" element={<Ubicacion />} />
          <Route path="/privado" element={<ProtectedRoute><p>Contenido privado</p></ProtectedRoute>} />
        </Routes>
      </MemoryRouter>,
    );

  beforeEach(() => { sesion.current = { currentUser: null, isAuthorized: false, loading: false, roles: [] }; });

  it('mientras carga la sesión no decide: muestra el indicador y ni el contenido ni la redirección', () => {
    sesion.current = { currentUser: null, isAuthorized: false, loading: true, roles: [] };
    const { container } = montar();
    expect(screen.queryByText('Contenido privado')).toBeNull();
    expect(screen.queryByTestId('ubicacion')).toBeNull();
    expect(container.querySelector('.animate-spin')).not.toBeNull();
  });

  it('sin sesión redirige a /login', () => {
    montar();
    expect(screen.getByTestId('ubicacion')).toHaveTextContent('/login');
    expect(screen.queryByText('Contenido privado')).toBeNull();
  });

  it('con sesión pero sin autorización (correo fuera de allowed_users) vuelve a /login con el motivo', () => {
    sesion.current = { currentUser: { email: 'intruso@gmail.com' }, isAuthorized: false, loading: false, roles: [] };
    montar();
    expect(screen.getByTestId('ubicacion')).toHaveTextContent('/login · No tienes permiso para acceder a esta aplicación.');
    expect(screen.queryByText('Contenido privado')).toBeNull();
  });

  it('con sesión autorizada muestra el contenido', () => {
    entrar(['tech-leap']);
    montar();
    expect(screen.getByText('Contenido privado')).toBeInTheDocument();
  });
});

describe('RequireModuleAccess', () => {
  const montar = (modulo: Parameters<typeof RequireModuleAccess>[0]['module']) =>
    render(
      <MemoryRouter initialEntries={['/modulo']}>
        <Routes>
          <Route path="/" element={<Ubicacion />} />
          <Route path="/modulo" element={<RequireModuleAccess module={modulo}><p>Módulo visible</p></RequireModuleAccess>} />
        </Routes>
      </MemoryRouter>,
    );

  it('con acceso al módulo muestra su contenido', () => {
    entrar(['tech-leap']);
    montar('oportunidades-tech-leap');
    expect(screen.getByText('Módulo visible')).toBeInTheDocument();
  });

  it('entrar por URL directa a un módulo ajeno devuelve a «/» (no basta con ocultar el menú)', () => {
    entrar(['tech-leap']);
    montar('proyectos');
    expect(screen.queryByText('Módulo visible')).toBeNull();
    expect(screen.getByTestId('ubicacion')).toHaveTextContent('/');
  });

  it('«Usuarios» de un área lo abre quien es del área y no quien es de otra', () => {
    entrar(['tech-leap'], 'cualquiera@campuslands.com');
    montar('usuarios-tech-leap');
    expect(screen.getByText('Módulo visible')).toBeInTheDocument();
  });

  it('«Usuarios» de otra área devuelve a «/»', () => {
    entrar(['tech-leap']);
    montar('usuarios-hubux');
    expect(screen.queryByText('Módulo visible')).toBeNull();
  });

  it('acceso total (ceo) entra a cualquier módulo', () => {
    entrar(['ceo']);
    montar('config-usuarios');
    expect(screen.getByText('Módulo visible')).toBeInTheDocument();
  });
});

describe('DefaultRedirect', () => {
  const montar = () =>
    render(
      <MemoryRouter initialEntries={['/']}>
        <Routes>
          <Route path="/" element={<DefaultRedirect />} />
          <Route path="*" element={<Ubicacion />} />
        </Routes>
      </MemoryRouter>,
    );

  it('un rol de área con Guía propia aterriza en ella', () => {
    entrar(['tech-leap']);
    montar();
    expect(screen.getByTestId('ubicacion')).toHaveTextContent('/tech-leap/guia');
  });

  it('el resto aterriza en Empresas', () => {
    entrar(['ceo']);
    montar();
    expect(screen.getByTestId('ubicacion')).toHaveTextContent('/empresas');
  });
});

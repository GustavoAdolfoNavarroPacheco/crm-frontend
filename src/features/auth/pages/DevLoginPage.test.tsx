import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';

const m = vi.hoisted(() => ({
  signIn: vi.fn(),
  logout: vi.fn(),
  sesion: { currentUser: null as null | { email: string; uid: string }, roles: [] as string[], isAuthorized: false },
}));
vi.mock('firebase/auth', () => ({ signInWithCustomToken: m.signIn }));
vi.mock('@/firebase', () => ({ auth: { __auth: true } }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ ...m.sesion, logout: m.logout }) }));
vi.mock('@/components/layout/ThemeToggle', () => ({ ThemeToggle: () => <button type="button">tema</button> }));

import DevLoginPage from './DevLoginPage';

const b64url = (o: unknown) => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const tokenCon = (exp: number, extra: Record<string, unknown> = {}) => `${b64url({ alg: 'RS256' })}.${b64url({ uid: 'qa-hubux', exp, ...extra })}.firma`;
const ahoraS = () => Math.floor(Date.now() / 1000);
const vigente = () => tokenCon(ahoraS() + 3000, { claims: { rol: 'hubux' } });
const vencido = () => tokenCon(ahoraS() - 600);

function Ubicacion() {
  return <p data-testid="ruta">{useLocation().pathname}</p>;
}
const montar = () =>
  render(
    <MemoryRouter initialEntries={['/dev-login']}>
      <Routes>
        <Route path="/dev-login" element={<DevLoginPage />} />
        <Route path="*" element={<Ubicacion />} />
      </Routes>
    </MemoryRouter>,
  );
const escribir = (valor: string) => fireEvent.change(screen.getByLabelText('Custom token'), { target: { value: valor } });
const botonEntrar = () => screen.getByRole('button', { name: /Entrar con este token|Entrando/ });

beforeEach(() => {
  m.signIn.mockReset();
  m.logout.mockReset();
  m.sesion = { currentUser: null, roles: [], isAuthorized: false };
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

describe('DevLoginPage — estado del token', () => {
  it('sin token, «Entrar» está deshabilitado y no se muestra ningún estado', () => {
    montar();
    expect(botonEntrar()).toBeDisabled();
    expect(screen.queryByText(/Vigente|Vencido|No parece/)).not.toBeInTheDocument();
  });

  it('un token vigente muestra la cuenta, los claims y el tiempo que le queda, y habilita «Entrar»', () => {
    montar();
    escribir(vigente());
    expect(screen.getByText(/Vigente · vence en (49|50) min/)).toBeInTheDocument();
    expect(screen.getByText('qa-hubux')).toBeInTheDocument();
    expect(screen.getByText('rol')).toBeInTheDocument();
    expect(botonEntrar()).toBeEnabled();
  });

  it('un token vencido avisa hace cuánto y no deja enviarlo', () => {
    montar();
    escribir(vencido());
    expect(screen.getByText(/Vencido hace 10 min/)).toBeInTheDocument();
    expect(botonEntrar()).toBeDisabled();
  });

  it('texto que no es un token se marca como tal y no deja enviarlo', () => {
    montar();
    escribir('hola mundo');
    expect(screen.getByText('No parece un custom token de Firebase')).toBeInTheDocument();
    expect(botonEntrar()).toBeDisabled();
  });
});

describe('DevLoginPage — entrar', () => {
  it('canjea el token (sin espacios ni saltos de línea) y va al inicio', async () => {
    m.signIn.mockResolvedValue({});
    montar();
    const t = vigente();
    escribir(`  ${t.slice(0, 30)}\n${t.slice(30)}  `);
    fireEvent.click(botonEntrar());
    await waitFor(() => expect(screen.getByTestId('ruta')).toHaveTextContent('/'));
    expect(m.signIn).toHaveBeenCalledWith({ __auth: true }, t);
  });

  it('Ctrl+Enter también envía el token', async () => {
    m.signIn.mockResolvedValue({});
    montar();
    escribir(vigente());
    fireEvent.keyDown(screen.getByLabelText('Custom token'), { key: 'Enter', ctrlKey: true });
    await waitFor(() => expect(m.signIn).toHaveBeenCalledTimes(1));
  });

  it('Enter solo (sin Ctrl) no envía: es un salto de línea', () => {
    montar();
    escribir(vigente());
    fireEvent.keyDown(screen.getByLabelText('Custom token'), { key: 'Enter' });
    expect(m.signIn).not.toHaveBeenCalled();
  });

  it('un token vencido no llega a enviarse ni con Ctrl+Enter', () => {
    montar();
    escribir(vencido());
    fireEvent.keyDown(screen.getByLabelText('Custom token'), { key: 'Enter', ctrlKey: true });
    expect(m.signIn).not.toHaveBeenCalled();
  });

  it('si Firebase lo rechaza, muestra el motivo, se queda en la página y deja reintentar', async () => {
    m.signIn.mockRejectedValue({ code: 'auth/custom-token-mismatch' });
    montar();
    escribir(vigente());
    fireEvent.click(botonEntrar());
    expect(await screen.findByRole('alert')).toHaveTextContent('otro proyecto de Firebase');
    expect(screen.queryByTestId('ruta')).not.toBeInTheDocument();
    expect(botonEntrar()).toBeEnabled();
  });

  it('al editar el token se borra el error anterior', async () => {
    m.signIn.mockRejectedValue({ code: 'auth/invalid-custom-token' });
    montar();
    escribir(vigente());
    fireEvent.click(botonEntrar());
    await screen.findByRole('alert');
    escribir(vigente() + ' ');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});

describe('DevLoginPage — portapapeles y limpieza', () => {
  it('«Pegar» trae el token del portapapeles', async () => {
    const t = vigente();
    Object.assign(navigator, { clipboard: { readText: vi.fn().mockResolvedValue(t) } });
    montar();
    fireEvent.click(screen.getByRole('button', { name: /Pegar/ }));
    await waitFor(() => expect(screen.getByLabelText('Custom token')).toHaveValue(t));
  });

  it('si el navegador no deja leer el portapapeles, lo dice y sugiere Ctrl+V', async () => {
    Object.assign(navigator, { clipboard: { readText: vi.fn().mockRejectedValue(new Error('denegado')) } });
    montar();
    fireEvent.click(screen.getByRole('button', { name: /Pegar/ }));
    expect(await screen.findByText(/no permitió leer el portapapeles/)).toBeInTheDocument();
  });

  it('«Limpiar» solo aparece con texto y lo vacía', () => {
    montar();
    expect(screen.queryByRole('button', { name: /Limpiar/ })).not.toBeInTheDocument();
    escribir(vigente());
    fireEvent.click(screen.getByRole('button', { name: /Limpiar/ }));
    expect(screen.getByLabelText('Custom token')).toHaveValue('');
  });
});

describe('DevLoginPage — sesión actual', () => {
  it('sin sesión no muestra el panel', () => {
    montar();
    expect(screen.queryByLabelText('Sesión actual')).not.toBeInTheDocument();
  });

  it('con sesión muestra el correo y los roles; «Cerrar» cierra la sesión', () => {
    m.sesion = { currentUser: { email: 'qa@campuslands.com', uid: 'u1' }, roles: ['tech-leap'], isAuthorized: true };
    montar();
    const panel = screen.getByLabelText('Sesión actual');
    expect(panel).toHaveTextContent('qa@campuslands.com');
    expect(panel).toHaveTextContent('Tech Leap');
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar la sesión actual' }));
    expect(m.logout).toHaveBeenCalledTimes(1);
  });

  it('una sesión sin autorización lo dice en vez de mostrar roles', () => {
    m.sesion = { currentUser: { email: 'intruso@gmail.com', uid: 'u2' }, roles: [], isAuthorized: false };
    montar();
    expect(screen.getByLabelText('Sesión actual')).toHaveTextContent('Sin acceso autorizado');
  });

  it('si cerrar la sesión falla, avisa', async () => {
    m.logout.mockRejectedValue(new Error('red'));
    m.sesion = { currentUser: { email: 'qa@campuslands.com', uid: 'u1' }, roles: ['hubux'], isAuthorized: true };
    montar();
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar la sesión actual' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo cerrar la sesión');
  });

  it('«Ir al CRM» navega al inicio', () => {
    m.sesion = { currentUser: { email: 'qa@campuslands.com', uid: 'u1' }, roles: ['hubux'], isAuthorized: true };
    montar();
    fireEvent.click(screen.getByRole('button', { name: 'Ir al CRM' }));
    expect(screen.getByTestId('ruta')).toHaveTextContent('/');
  });
});

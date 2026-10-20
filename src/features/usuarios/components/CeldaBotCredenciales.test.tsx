import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const mocks = vi.hoisted(() => ({ restablecer: vi.fn(), desbloquear: vi.fn() }));

vi.mock('@/lib/toast', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock('@/features/orbit/data/whatsappLoginStore', () => ({
  restablecerWhatsAppLogin: mocks.restablecer,
  desbloquearWhatsAppLogin: mocks.desbloquear,
}));

import { CeldaBotCredenciales } from './CeldaBotCredenciales';

const registro = (extra = {}) => ({ email: 'ana@x.co', usuario: 'AnaPerez', actualizadoEn: new Date(2026, 9, 14).getTime(), bloqueadoHasta: null, ...extra });

beforeEach(() => {
  mocks.restablecer.mockReset().mockResolvedValue({ ok: true });
  mocks.desbloquear.mockReset().mockResolvedValue({ ok: true });
});

describe('Bot Credenciales (columna de Usuarios)', () => {
  it('sin credenciales dice «Sin configurar» y no ofrece nada más', () => {
    render(<CeldaBotCredenciales nombre="Ana Pérez" registro={undefined} onCambio={vi.fn()} />);
    expect(screen.getByText('Sin configurar')).toBeInTheDocument();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('con credenciales dice «Configurado»; al tocarlo muestra el usuario, cuándo se actualizó y Restablecer, y nunca una contraseña', async () => {
    const user = userEvent.setup();
    render(<CeldaBotCredenciales nombre="Ana Pérez" registro={registro()} onCambio={vi.fn()} />);
    expect(screen.queryByText('AnaPerez')).toBeNull();
    await user.click(screen.getByRole('button', { name: /Configurado/ }));
    expect(await screen.findByText('AnaPerez')).toBeInTheDocument();
    expect(screen.getByText('Usuario de WhatsApp Login')).toBeInTheDocument();
    expect(screen.getByText('Actualizado')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Restablecer/ })).toBeInTheDocument();
    expect(screen.queryByText(/contraseña:/i)).toBeNull();
  });

  it('Restablecer pide confirmación y solo entonces llama al servidor', async () => {
    const user = userEvent.setup();
    const onCambio = vi.fn();
    render(<CeldaBotCredenciales nombre="Ana Pérez" registro={registro()} onCambio={onCambio} />);
    await user.click(screen.getByRole('button', { name: /Configurado/ }));
    await user.click(await screen.findByRole('button', { name: /Restablecer/ }));
    expect(mocks.restablecer).not.toHaveBeenCalled();
    const dialogo = await screen.findByRole('dialog');
    expect(within(dialogo).getByText(/Se borrarán el usuario y la contraseña de WhatsApp Login de Ana Pérez/)).toBeInTheDocument();
    await user.click(within(dialogo).getByRole('button', { name: 'Restablecer' }));
    await waitFor(() => expect(mocks.restablecer).toHaveBeenCalledWith('ana@x.co'));
    await waitFor(() => expect(onCambio).toHaveBeenCalled());
  });

  it('si está bloqueada por intentos fallidos lo avisa y permite desbloquear', async () => {
    const user = userEvent.setup();
    render(<CeldaBotCredenciales nombre="Ana Pérez" registro={registro({ bloqueadoHasta: Date.now() + 10 * 60_000 })} onCambio={vi.fn()} />);
    await user.click(screen.getByRole('button', { name: /Configurado/ }));
    expect(await screen.findByText(/Bloqueado por intentos fallidos/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Desbloquear/ }));
    await waitFor(() => expect(mocks.desbloquear).toHaveBeenCalledWith('ana@x.co'));
  });
});

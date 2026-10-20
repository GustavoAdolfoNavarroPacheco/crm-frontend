import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const mocks = vi.hoisted(() => ({
  listar: vi.fn(),
  restablecer: vi.fn(),
  desbloquear: vi.fn(),
  toastError: vi.fn(),
  toastSuccess: vi.fn(),
}));

vi.mock('@/lib/toast', () => ({ toast: { error: mocks.toastError, success: mocks.toastSuccess } }));
vi.mock('@/contexts/DataContext', () => ({
  useData: () => ({
    allowedUsers: [
      { id: 'ana@x.co', email: 'ana@x.co', nombre: 'Ana Pérez', roles: ['tech-leap'] },
      { id: 'luis@x.co', email: 'luis@x.co', nombre: 'Luis Paz', roles: ['fullservice'] },
      { id: 'eva@x.co', email: 'eva@x.co', nombre: 'Eva Ríos', roles: ['hubux'] },
      { id: 'sin@x.co', email: 'sin@x.co', nombre: 'Sin Rol', roles: [] },
    ],
  }),
}));
vi.mock('@/features/orbit/data/whatsappLoginStore', () => ({
  listarWhatsAppLogin: mocks.listar,
  restablecerWhatsAppLogin: mocks.restablecer,
  desbloquearWhatsAppLogin: mocks.desbloquear,
}));

import { WhatsAppLoginAdminTab } from './WhatsAppLoginAdminTab';

const fila = (nombre: string) => screen.getByText(nombre).closest('tr') as HTMLElement;

beforeEach(() => {
  mocks.listar.mockReset().mockResolvedValue({
    registros: [
      { email: 'ana@x.co', usuario: 'AnaPerez', actualizadoEn: new Date(2026, 9, 14).getTime(), bloqueadoHasta: null },
      { email: 'luis@x.co', usuario: 'LuisPaz', actualizadoEn: new Date(2026, 9, 10).getTime(), bloqueadoHasta: Date.now() + 10 * 60_000 },
    ],
  });
  mocks.restablecer.mockReset().mockResolvedValue({ ok: true });
  mocks.desbloquear.mockReset().mockResolvedValue({ ok: true });
  mocks.toastError.mockReset();
  mocks.toastSuccess.mockReset();
});

describe('WhatsApp Login Credenciales (administración)', () => {
  it('lista a las personas con su usuario y su estado, sin contraseñas, y avisa que no se pueden ver', async () => {
    render(<WhatsAppLoginAdminTab />);
    expect(await screen.findByText('AnaPerez')).toBeInTheDocument();
    expect(within(fila('Ana Pérez')).getByText('Configurado')).toBeInTheDocument();
    expect(within(fila('Luis Paz')).getByText(/Bloqueado hasta las/)).toBeInTheDocument();
    expect(within(fila('Eva Ríos')).getByText('Sin configurar')).toBeInTheDocument();
    expect(screen.queryByText('Sin Rol')).toBeNull();
    expect(screen.getByText(/Las contraseñas no se pueden ver: se guardan con hash/)).toBeInTheDocument();
  });

  it('desbloquear solo aparece a quien está bloqueado, y restablecer a quien ya configuró', async () => {
    render(<WhatsAppLoginAdminTab />);
    await screen.findByText('AnaPerez');
    expect(within(fila('Luis Paz')).getByRole('button', { name: /Desbloquear/ })).toBeInTheDocument();
    expect(within(fila('Ana Pérez')).queryByRole('button', { name: /Desbloquear/ })).toBeNull();
    expect(within(fila('Eva Ríos')).queryByRole('button', { name: /Restablecer/ })).toBeNull();
  });

  it('desbloquear llama al servidor con el correo de la persona', async () => {
    const user = userEvent.setup();
    render(<WhatsAppLoginAdminTab />);
    await screen.findByText('AnaPerez');
    await user.click(within(fila('Luis Paz')).getByRole('button', { name: /Desbloquear/ }));
    await waitFor(() => expect(mocks.desbloquear).toHaveBeenCalledWith('luis@x.co'));
  });

  it('restablecer pide confirmación y no actúa hasta confirmar', async () => {
    const user = userEvent.setup();
    render(<WhatsAppLoginAdminTab />);
    await screen.findByText('AnaPerez');
    await user.click(within(fila('Ana Pérez')).getByRole('button', { name: /Restablecer/ }));
    expect(mocks.restablecer).not.toHaveBeenCalled();
    const dialogo = await screen.findByRole('alertdialog').catch(() => screen.findByRole('dialog'));
    expect(within(dialogo).getByText(/Se borrarán el usuario y la contraseña de Ana Pérez/)).toBeInTheDocument();
    await user.click(within(dialogo).getByRole('button', { name: 'Restablecer' }));
    await waitFor(() => expect(mocks.restablecer).toHaveBeenCalledWith('ana@x.co'));
  });

  it('si el servidor lo rechaza (no es administrador), muestra el motivo', async () => {
    mocks.listar.mockRejectedValue(new Error('Solo DEV, CEO y Coordinador de Operaciones pueden gestionar el WhatsApp Login de otras personas.'));
    render(<WhatsAppLoginAdminTab />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Solo DEV, CEO y Coordinador de Operaciones');
  });
});

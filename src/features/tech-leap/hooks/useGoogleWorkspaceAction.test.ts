import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';

const m = vi.hoisted(() => ({
  toastError: vi.fn(),
  connect: vi.fn(),
  auth: { googleAccessToken: null as string | null },
}));
vi.mock('@/lib/toast', () => ({ toast: { error: m.toastError } }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ googleAccessToken: m.auth.googleAccessToken, connectGoogleWorkspace: m.connect }),
}));

import { GoogleAuthExpiredError } from '@/services/googleWorkspaceService';
import { useGoogleWorkspaceAction } from './useGoogleWorkspaceAction';

beforeEach(() => {
  m.toastError.mockReset();
  m.connect.mockReset();
  m.auth.googleAccessToken = null;
});

/** Provoca el aviso de «La conexión con Google expiró» y devuelve la función del botón «Reconectar Google». */
async function botonReconectar() {
  m.auth.googleAccessToken = 'viejo';
  const { result } = renderHook(() => useGoogleWorkspaceAction());
  await result.current.ejecutar(async () => { throw new GoogleAuthExpiredError(); });
  const opciones = m.toastError.mock.calls[0][1] as { action: { onClick: () => void } };
  return opciones.action.onClick;
}

describe('useGoogleWorkspaceAction', () => {
  it('con token vigente ejecuta la acción con ese token', async () => {
    m.auth.googleAccessToken = 'tok';
    const { result } = renderHook(() => useGoogleWorkspaceAction());
    await expect(result.current.ejecutar(async (t) => `ok:${t}`)).resolves.toBe('ok:tok');
    expect(m.connect).not.toHaveBeenCalled();
  });

  it('sin token conecta primero y usa el token nuevo', async () => {
    m.connect.mockResolvedValue('nuevo');
    const { result } = renderHook(() => useGoogleWorkspaceAction());
    await expect(result.current.ejecutar(async (t) => `ok:${t}`)).resolves.toBe('ok:nuevo');
  });

  it('un token expirado avisa con el botón «Reconectar Google» en vez de fallar en silencio', async () => {
    await botonReconectar();
    expect(m.toastError).toHaveBeenCalledWith('La conexión con Google expiró', expect.objectContaining({ action: expect.objectContaining({ label: 'Reconectar Google' }) }));
  });

  it('otros errores se propagan', async () => {
    m.auth.googleAccessToken = 'tok';
    const { result } = renderHook(() => useGoogleWorkspaceAction());
    await expect(result.current.ejecutar(async () => { throw new Error('boom'); })).rejects.toThrow('boom');
  });

  it('si reconectar falla, AVISA con el motivo (antes se tragaba, p. ej. «cuenta ya asociada a otro usuario»)', async () => {
    const reconectar = await botonReconectar();
    m.toastError.mockClear();
    m.connect.mockRejectedValue(new Error('Esa cuenta de Google ya está asociada a otro usuario del CRM.'));
    reconectar();
    await vi.waitFor(() => expect(m.toastError).toHaveBeenCalledTimes(1));
    expect(m.toastError).toHaveBeenCalledWith('No se pudo reconectar con Google', { description: 'Esa cuenta de Google ya está asociada a otro usuario del CRM.' });
  });

  it('si la persona cierra la ventana de Google no se muestra ningún error', async () => {
    const reconectar = await botonReconectar();
    m.toastError.mockClear();
    m.connect.mockRejectedValue(Object.assign(new Error('closed'), { code: 'auth/popup-closed-by-user' }));
    reconectar();
    await new Promise((r) => setTimeout(r, 20));
    expect(m.toastError).not.toHaveBeenCalled();
  });
});

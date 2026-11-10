import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';

/* ───────────── Firebase simulado ─────────────
 * `authListener` y `docListeners` guardan los callbacks que el contexto registra, para que cada prueba pueda
 * «iniciar sesión» y «cambiar el documento de permisos» a voluntad, como haría Firebase. */
const fb = vi.hoisted(() => {
  const estado = {
    authListener: null as null | ((user: unknown) => void),
    docs: [] as { ruta: string; next: (snap: unknown) => void; error: (e: unknown) => void; unsub: ReturnType<typeof vi.fn> }[],
    unsubAuth: vi.fn(),
  };
  return {
    estado,
    signInWithPopup: vi.fn(),
    signOut: vi.fn(),
    linkWithCredential: vi.fn(),
    linkWithPopup: vi.fn(),
    reauthenticateWithPopup: vi.fn(),
    credentialFromError: vi.fn(),
    credentialFromResult: vi.fn(),
    credentialMicrosoftFromResult: vi.fn(),
    toastSuccess: vi.fn(),
    toastError: vi.fn(),
  };
});

vi.mock('firebase/auth', () => {
  class GoogleAuthProvider {
    static credentialFromResult = fb.credentialFromResult;
    scopes: string[] = [];
    params: Record<string, string> = {};
    addScope(s: string) { this.scopes.push(s); }
    setCustomParameters(p: Record<string, string>) { this.params = p; }
  }
  class OAuthProvider {
    static credentialFromError = fb.credentialFromError;
    static credentialFromResult = fb.credentialMicrosoftFromResult;
    constructor(public id: string) {}
    scopes: string[] = [];
    params: Record<string, string> = {};
    addScope(s: string) { this.scopes.push(s); }
    setCustomParameters(p: Record<string, string>) { this.params = p; }
  }
  return {
    GoogleAuthProvider,
    OAuthProvider,
    onAuthStateChanged: (_auth: unknown, cb: (user: unknown) => void) => {
      fb.estado.authListener = cb;
      return fb.estado.unsubAuth;
    },
    signInWithPopup: fb.signInWithPopup,
    signOut: fb.signOut,
    linkWithCredential: fb.linkWithCredential,
    linkWithPopup: fb.linkWithPopup,
    reauthenticateWithPopup: fb.reauthenticateWithPopup,
  };
});

vi.mock('firebase/firestore', () => ({
  doc: (_db: unknown, coleccion: string, id: string) => ({ ruta: `${coleccion}/${id}` }),
  onSnapshot: (ref: { ruta: string }, next: (snap: unknown) => void, error: (e: unknown) => void) => {
    const unsub = vi.fn();
    fb.estado.docs.push({ ruta: ref.ruta, next, error, unsub });
    return unsub;
  },
}));

vi.mock('@/firebase', () => ({ auth: { __auth: true }, db: { __db: true } }));
vi.mock('@/lib/toast', () => ({ toast: { success: fb.toastSuccess, error: fb.toastError } }));

import { AuthProvider, useAuth } from './AuthContext';
import { obtenerTokenGraph, establecerTokenGraph } from '@/services/microsoftGraphToken';

const wrapper = ({ children }: { children: ReactNode }) => <AuthProvider>{children}</AuthProvider>;

/** `fromCache` imita `DocumentSnapshot.metadata`: true cuando la respuesta sale de la caché local, no del servidor. */
const snap = (data: Record<string, unknown> | null, { fromCache = false }: { fromCache?: boolean } = {}) => ({
  exists: () => data !== null,
  data: () => data,
  metadata: { fromCache },
});
const usuario = (email: string, extra: Record<string, unknown> = {}) => ({ email, providerData: [{ providerId: 'google.com' }], ...extra });

/** Inicia sesión y entrega el documento de permisos. */
function iniciarSesion(email: string, datos: Record<string, unknown> | null, extra: Record<string, unknown> = {}) {
  act(() => fb.estado.authListener!(usuario(email, extra)));
  const ultimo = fb.estado.docs[fb.estado.docs.length - 1];
  act(() => ultimo.next(snap(datos)));
  return ultimo;
}

/** Ejecuta una acción que se espera que falle y devuelve su error. El `catch` va DENTRO de `act`: si `act` recibe una
 * promesa rechazada no vacía las actualizaciones de estado que la acción alcanzó a hacer antes de fallar. */
async function fallo(accion: () => Promise<unknown>): Promise<unknown> {
  let capturado: unknown;
  await act(async () => {
    try { await accion(); } catch (e) { capturado = e; }
  });
  return capturado;
}

beforeEach(() => {
  fb.estado.authListener = null;
  fb.estado.docs = [];
  fb.estado.unsubAuth = vi.fn();
  for (const m of [fb.signInWithPopup, fb.signOut, fb.linkWithCredential, fb.linkWithPopup, fb.reauthenticateWithPopup, fb.credentialFromError, fb.credentialFromResult, fb.credentialMicrosoftFromResult, fb.toastSuccess, fb.toastError]) {
    m.mockReset();
  }
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

describe('useAuth', () => {
  it('fuera del AuthProvider lanza un error claro', () => {
    expect(() => renderHook(() => useAuth())).toThrow('useAuth must be used within an AuthProvider');
  });
});

describe('AuthProvider — sesión y permisos', () => {
  it('mientras Firebase no responde está cargando y sin acceso', () => {
    const { result } = renderHook(() => useAuth(), { wrapper });
    expect(result.current.loading).toBe(true);
    expect(result.current.isAuthorized).toBe(false);
    expect(result.current.roles).toEqual([]);
  });

  it('sin sesión: deja de cargar, sin acceso y sin permisos', () => {
    const { result } = renderHook(() => useAuth(), { wrapper });
    act(() => fb.estado.authListener!(null));
    expect(result.current).toMatchObject({ loading: false, isAuthorized: false, roles: [], currentUser: null, canModify: false, canManageUsers: false, canModifyEmpresas: false, hasRestrictedView: false, isCotizador: false });
    expect(fb.estado.docs).toHaveLength(0);
  });

  it('una sesión sin correo se trata como sin sesión (no consulta permisos)', () => {
    const { result } = renderHook(() => useAuth(), { wrapper });
    act(() => fb.estado.authListener!({ email: null }));
    expect(result.current.isAuthorized).toBe(false);
    expect(result.current.loading).toBe(false);
    expect(fb.estado.docs).toHaveLength(0);
  });

  it('escucha allowed_users/{correo en minúsculas}', () => {
    renderHook(() => useAuth(), { wrapper });
    act(() => fb.estado.authListener!(usuario('Persona.Mayus@Campuslands.com')));
    expect(fb.estado.docs.map((d) => d.ruta)).toEqual(['allowed_users/persona.mayus@campuslands.com']);
  });

  it('con documento: autorizado, con los roles, isCotizador y las marcas de administrador', () => {
    const { result } = renderHook(() => useAuth(), { wrapper });
    iniciarSesion('ana@campuslands.com', { roles: ['ia-academy'], isCotizador: true, adminUsuariosIaAcademy: true });
    expect(result.current).toMatchObject({
      loading: false,
      isAuthorized: true,
      roles: ['ia-academy'],
      isCotizador: true,
      admins: { iaAcademy: true, techLeap: false, fullService: false, hubux: false },
      hasRestrictedView: true,
      canModify: false,
      canManageUsers: false,
      canModifyEmpresas: true,
    });
  });

  it('una marca que no es exactamente `true` no hace administrador', () => {
    const { result } = renderHook(() => useAuth(), { wrapper });
    iniciarSesion('ana@campuslands.com', { roles: ['tech-leap'], adminUsuariosTechLeap: 'true' });
    expect(result.current.admins).toEqual({ iaAcademy: false, techLeap: false, fullService: false, hubux: false, redCampus: false });
  });

  it('documentos viejos: sin `roles`, deriva los permisos del campo `role` (texto)', () => {
    const { result } = renderHook(() => useAuth(), { wrapper });
    iniciarSesion('vieja@campuslands.com', { role: 'fullservice' });
    expect(result.current.roles).toEqual(['fullservice']);
    expect(result.current.canModify).toBe(true);
    expect(result.current.isCotizador).toBe(false);
  });

  it('ignora los roles desconocidos y, si ninguno vale, queda autorizado pero sin permisos', () => {
    const { result } = renderHook(() => useAuth(), { wrapper });
    iniciarSesion('rara@campuslands.com', { roles: ['superadmin', 'ceo', 42] });
    expect(result.current.roles).toEqual(['ceo']);
    iniciarSesion('rara@campuslands.com', { roles: ['superadmin'] });
    expect(result.current.roles).toEqual([]);
    expect(result.current.isAuthorized).toBe(true);
    expect(result.current.canModifyEmpresas).toBe(false);
  });

  it('roles de acceso total: puede modificar y gestionar usuarios, y no cae en solo-vista', () => {
    const { result } = renderHook(() => useAuth(), { wrapper });
    iniciarSesion('jefe@campuslands.com', { roles: ['coordinador-operaciones', 'tech-leap'] });
    expect(result.current).toMatchObject({ canModify: true, canManageUsers: true, hasRestrictedView: false });
  });

  it('con sesión pero sin documento en allowed_users: no autorizado y sin permisos', () => {
    const { result } = renderHook(() => useAuth(), { wrapper });
    iniciarSesion('intruso@gmail.com', null);
    expect(result.current).toMatchObject({ loading: false, isAuthorized: false, roles: [], canModify: false, canManageUsers: false, accesoNoVerificado: false });
    expect(result.current.currentUser?.email).toBe('intruso@gmail.com');
  });

  it('al iniciar sesión, sigue verificando hasta que el servidor responde (no hay veredicto todavía)', () => {
    const { result } = renderHook(() => useAuth(), { wrapper });
    // Antes del login, Firebase ya confirmó que no hay sesión: `loading` queda en false.
    act(() => fb.estado.authListener!(null));
    expect(result.current.loading).toBe(false);
    // El login llega después: hasta que el documento responde no debe decidir nada.
    act(() => fb.estado.authListener!(usuario('nueva@campuslands.com')));
    expect(result.current).toMatchObject({ loading: true, isAuthorized: false, accesoNoVerificado: false });
    expect(result.current.currentUser?.email).toBe('nueva@campuslands.com');
  });

  it('sin conexión, la caché sin el documento no se toma como «no autorizado»; el servidor sí decide', () => {
    const { result } = renderHook(() => useAuth(), { wrapper });
    act(() => fb.estado.authListener!(usuario('ana@campuslands.com')));
    const documento = fb.estado.docs[fb.estado.docs.length - 1];
    act(() => documento.next(snap(null, { fromCache: true })));
    expect(result.current).toMatchObject({ loading: false, isAuthorized: false, accesoNoVerificado: true });
    act(() => documento.next(snap(null)));
    expect(result.current).toMatchObject({ loading: false, isAuthorized: false, accesoNoVerificado: false });
  });

  it('si la lectura del documento falla (p. ej. reglas), cierra el acceso en lugar de quedarse cargando', () => {
    const { result } = renderHook(() => useAuth(), { wrapper });
    // Parte de una sesión ya autorizada: el error debe CERRAR el acceso, no solo dejarlo como estaba.
    const documento = iniciarSesion('ana@campuslands.com', { roles: ['dev'] });
    expect(result.current).toMatchObject({ isAuthorized: true, canManageUsers: true, accesoNoVerificado: false });
    act(() => documento.error(new Error('permission-denied')));
    // Cerrado, pero NO es un «no autorizado» confirmado: no pudo comprobarse.
    expect(result.current).toMatchObject({ loading: false, isAuthorized: false, roles: [], canManageUsers: false, accesoNoVerificado: true });
    expect(console.error).toHaveBeenCalledWith('Error escuchando permisos del usuario:', expect.any(Error));
  });

  it('los permisos se actualizan en vivo cuando cambia el documento, sin recargar', () => {
    const { result } = renderHook(() => useAuth(), { wrapper });
    const documento = iniciarSesion('ana@campuslands.com', { roles: ['tech-leap'] });
    expect(result.current.canManageUsers).toBe(false);
    act(() => documento.next(snap({ roles: ['tech-leap', 'dev'], isCotizador: true })));
    expect(result.current).toMatchObject({ canManageUsers: true, canModify: true, isCotizador: true });
    // Y si le revocan el acceso (documento borrado), la sesión lo refleja al instante.
    act(() => documento.next(snap(null)));
    expect(result.current).toMatchObject({ isAuthorized: false, roles: [], canManageUsers: false });
  });

  it('al cambiar de usuario se cancela la escucha del anterior (no quedan permisos ajenos escuchándose)', () => {
    const { result } = renderHook(() => useAuth(), { wrapper });
    const primero = iniciarSesion('uno@campuslands.com', { roles: ['dev'] });
    expect(result.current.canManageUsers).toBe(true);
    act(() => fb.estado.authListener!(null)); // cierra sesión
    expect(primero.unsub).toHaveBeenCalledTimes(1);
    expect(result.current).toMatchObject({ isAuthorized: false, roles: [], canManageUsers: false });
    iniciarSesion('dos@campuslands.com', { roles: ['hubux'] });
    expect(result.current.roles).toEqual(['hubux']);
    expect(result.current.canManageUsers).toBe(false);
  });

  it('al desmontar cancela la sesión y la escucha del documento', () => {
    const { unmount } = renderHook(() => useAuth(), { wrapper });
    const documento = iniciarSesion('ana@campuslands.com', { roles: ['dev'] });
    unmount();
    expect(fb.estado.unsubAuth).toHaveBeenCalledTimes(1);
    expect(documento.unsub).toHaveBeenCalledTimes(1);
  });
});

describe('AuthProvider — inicio y cierre de sesión', () => {
  it('login abre el popup de Google y propaga el error si falla', async () => {
    const { result } = renderHook(() => useAuth(), { wrapper });
    fb.signInWithPopup.mockResolvedValueOnce({});
    await act(() => result.current.login());
    expect(fb.signInWithPopup).toHaveBeenCalledTimes(1);

    fb.signInWithPopup.mockRejectedValueOnce(new Error('popup-closed'));
    await expect(act(() => result.current.login())).rejects.toThrow('popup-closed');
  });

  it('logout cierra la sesión en Firebase y olvida el token de Google', async () => {
    const { result } = renderHook(() => useAuth(), { wrapper });
    iniciarSesion('ana@campuslands.com', { roles: ['tech-leap'] });
    fb.credentialFromResult.mockReturnValue({ accessToken: 'tok-1' });
    fb.reauthenticateWithPopup.mockResolvedValue({});
    await act(() => result.current.connectGoogleWorkspace());
    expect(result.current.googleAccessToken).toBe('tok-1');

    fb.signOut.mockResolvedValue(undefined);
    await act(() => result.current.logout());
    expect(fb.signOut).toHaveBeenCalledTimes(1);
    expect(result.current.googleAccessToken).toBeNull();
  });

  it('si signOut falla, el error se propaga y el token de Google se conserva', async () => {
    const { result } = renderHook(() => useAuth(), { wrapper });
    iniciarSesion('ana@campuslands.com', { roles: ['tech-leap'] });
    fb.credentialFromResult.mockReturnValue({ accessToken: 'tok-1' });
    fb.reauthenticateWithPopup.mockResolvedValue({});
    await act(() => result.current.connectGoogleWorkspace());
    fb.signOut.mockRejectedValue(new Error('red'));
    await expect(act(() => result.current.logout())).rejects.toThrow('red');
    expect(result.current.googleAccessToken).toBe('tok-1');
  });
});

describe('AuthProvider — vinculación con Microsoft', () => {
  const cuentaExistente = { code: 'auth/account-exists-with-different-credential', customData: { email: 'ana@campuslands.com' } };

  it('si el correo ya existe con otro proveedor, guarda la credencial pendiente y propaga el error', async () => {
    const { result } = renderHook(() => useAuth(), { wrapper });
    fb.signInWithPopup.mockRejectedValueOnce(cuentaExistente);
    fb.credentialFromError.mockReturnValueOnce({ cred: 'ms' });
    expect(await fallo(() => result.current.loginWithMicrosoft())).toBe(cuentaExistente);
    expect(result.current.pendingLinkEmail).toBe('ana@campuslands.com');
  });

  it('otros errores de Microsoft no dejan nada pendiente', async () => {
    const { result } = renderHook(() => useAuth(), { wrapper });
    fb.signInWithPopup.mockRejectedValueOnce({ code: 'auth/popup-closed-by-user' });
    expect(await fallo(() => result.current.loginWithMicrosoft())).toBeDefined();
    expect(result.current.pendingLinkEmail).toBeNull();
  });

  it('sin credencial utilizable en el error, tampoco queda pendiente', async () => {
    const { result } = renderHook(() => useAuth(), { wrapper });
    fb.signInWithPopup.mockRejectedValueOnce(cuentaExistente);
    fb.credentialFromError.mockReturnValueOnce(null);
    expect(await fallo(() => result.current.loginWithMicrosoft())).toBeDefined();
    expect(result.current.pendingLinkEmail).toBeNull();
  });

  it('al entrar con el proveedor original, vincula Microsoft una sola vez y avisa', async () => {
    const { result } = renderHook(() => useAuth(), { wrapper });
    fb.signInWithPopup.mockRejectedValueOnce(cuentaExistente);
    fb.credentialFromError.mockReturnValueOnce({ cred: 'ms' });
    expect(await fallo(() => result.current.loginWithMicrosoft())).toBeDefined();

    fb.linkWithCredential.mockResolvedValue({});
    iniciarSesion('ANA@campuslands.com', { roles: ['tech-leap'] }); // mayúsculas: se compara sin distinguirlas
    await waitFor(() => expect(result.current.pendingLinkEmail).toBeNull());
    expect(fb.linkWithCredential).toHaveBeenCalledTimes(1);
    expect(fb.linkWithCredential).toHaveBeenCalledWith(expect.objectContaining({ email: 'ANA@campuslands.com' }), { cred: 'ms' });
    expect(fb.toastSuccess).toHaveBeenCalledWith('Cuenta de Microsoft vinculada', expect.anything());
  });

  it('si la vinculación falla, avisa del error y limpia lo pendiente', async () => {
    const { result } = renderHook(() => useAuth(), { wrapper });
    fb.signInWithPopup.mockRejectedValueOnce(cuentaExistente);
    fb.credentialFromError.mockReturnValueOnce({ cred: 'ms' });
    expect(await fallo(() => result.current.loginWithMicrosoft())).toBeDefined();

    fb.linkWithCredential.mockRejectedValue(new Error('credential-expired'));
    iniciarSesion('ana@campuslands.com', { roles: ['tech-leap'] });
    await waitFor(() => expect(result.current.pendingLinkEmail).toBeNull());
    expect(fb.toastError).toHaveBeenCalledWith('No se pudo vincular la cuenta de Microsoft', expect.anything());
    expect(fb.toastSuccess).not.toHaveBeenCalled();
  });

  it('si entra OTRA persona, descarta la credencial pendiente sin vincularla a la cuenta equivocada', async () => {
    const { result } = renderHook(() => useAuth(), { wrapper });
    fb.signInWithPopup.mockRejectedValueOnce(cuentaExistente);
    fb.credentialFromError.mockReturnValueOnce({ cred: 'ms' });
    expect(await fallo(() => result.current.loginWithMicrosoft())).toBeDefined();

    iniciarSesion('otra@campuslands.com', { roles: ['tech-leap'] });
    await waitFor(() => expect(result.current.pendingLinkEmail).toBeNull());
    expect(fb.linkWithCredential).not.toHaveBeenCalled();
  });
});

describe('AuthProvider — Google Workspace', () => {
  it('sin sesión no puede conectar', async () => {
    const { result } = renderHook(() => useAuth(), { wrapper });
    await expect(act(() => result.current.connectGoogleWorkspace())).rejects.toThrow('No hay una sesión activa.');
  });

  it('con Google ya vinculado reautentica y guarda el token', async () => {
    const { result } = renderHook(() => useAuth(), { wrapper });
    iniciarSesion('ana@campuslands.com', { roles: ['tech-leap'] });
    fb.reauthenticateWithPopup.mockResolvedValue({});
    fb.credentialFromResult.mockReturnValue({ accessToken: 'tok-g' });
    let token = '';
    await act(async () => { token = await result.current.connectGoogleWorkspace(); });
    expect(token).toBe('tok-g');
    expect(result.current.googleAccessToken).toBe('tok-g');
    expect(fb.reauthenticateWithPopup).toHaveBeenCalledTimes(1);
    expect(fb.linkWithPopup).not.toHaveBeenCalled();
    // Pide exactamente los 3 permisos mínimos (calendario, solo enviar correo, solo archivos de la app) y fuerza el consentimiento.
    const proveedor = fb.reauthenticateWithPopup.mock.calls[0][1] as { scopes: string[]; params: Record<string, string> };
    expect(proveedor.scopes).toEqual([
      'https://www.googleapis.com/auth/calendar.events',
      'https://www.googleapis.com/auth/gmail.send',
      'https://www.googleapis.com/auth/drive.file',
    ]);
    expect(proveedor.params).toEqual({ prompt: 'consent' });
  });

  it('si entró con Microsoft (sin Google vinculado) vincula una cuenta de Google en vez de reautenticar', async () => {
    const { result } = renderHook(() => useAuth(), { wrapper });
    iniciarSesion('ana@campuslands.com', { roles: ['tech-leap'] }, { providerData: [{ providerId: 'microsoft.com' }] });
    fb.linkWithPopup.mockResolvedValue({});
    fb.credentialFromResult.mockReturnValue({ accessToken: 'tok-ms' });
    await act(() => result.current.connectGoogleWorkspace());
    expect(fb.linkWithPopup).toHaveBeenCalledTimes(1);
    expect(fb.reauthenticateWithPopup).not.toHaveBeenCalled();
    expect(result.current.googleAccessToken).toBe('tok-ms');
  });

  it('si Google no devuelve token, falla con un mensaje claro y no guarda nada', async () => {
    const { result } = renderHook(() => useAuth(), { wrapper });
    iniciarSesion('ana@campuslands.com', { roles: ['tech-leap'] });
    fb.reauthenticateWithPopup.mockResolvedValue({});
    fb.credentialFromResult.mockReturnValue(null);
    await expect(act(() => result.current.connectGoogleWorkspace())).rejects.toThrow('Google no devolvió un token de acceso.');
    expect(result.current.googleAccessToken).toBeNull();
  });

  it('una cuenta de Google ya asociada a otro usuario da un mensaje accionable', async () => {
    const { result } = renderHook(() => useAuth(), { wrapper });
    iniciarSesion('ana@campuslands.com', { roles: ['tech-leap'] }, { providerData: [] });
    fb.linkWithPopup.mockRejectedValue({ code: 'auth/credential-already-in-use' });
    await expect(act(() => result.current.connectGoogleWorkspace())).rejects.toThrow(/ya está asociada a otro usuario del CRM/);
  });

  it('cualquier otro error del popup se propaga tal cual', async () => {
    const { result } = renderHook(() => useAuth(), { wrapper });
    iniciarSesion('ana@campuslands.com', { roles: ['tech-leap'] });
    const cerrado = Object.assign(new Error('cerrado'), { code: 'auth/popup-closed-by-user' });
    fb.reauthenticateWithPopup.mockRejectedValue(cerrado);
    await expect(act(() => result.current.connectGoogleWorkspace())).rejects.toBe(cerrado);
  });
});

describe('AuthProvider — Microsoft Graph (Outlook y Teams)', () => {
  const conMicrosoft = { providerData: [{ providerId: 'microsoft.com' }] };

  beforeEach(() => establecerTokenGraph(null));

  it('sin sesión no puede conectar', async () => {
    const { result } = renderHook(() => useAuth(), { wrapper });
    await expect(act(() => result.current.connectMicrosoftGraph())).rejects.toThrow('No hay una sesión activa.');
  });

  it('con Microsoft ya vinculado reautentica, guarda el token en el contexto y en el módulo de los almacenes', async () => {
    const { result } = renderHook(() => useAuth(), { wrapper });
    iniciarSesion('ana@campuslands.com', { roles: ['ia-academy'] }, conMicrosoft);
    fb.reauthenticateWithPopup.mockResolvedValue({});
    fb.credentialMicrosoftFromResult.mockReturnValue({ accessToken: 'tok-graph' });
    let token = '';
    await act(async () => { token = await result.current.connectMicrosoftGraph(); });
    expect(token).toBe('tok-graph');
    expect(result.current.microsoftAccessToken).toBe('tok-graph');
    expect(obtenerTokenGraph()).toBe('tok-graph');
    expect(fb.linkWithPopup).not.toHaveBeenCalled();
    // Pide solo perfil y calendario (ni correo, ni archivos) y propone la cuenta del CRM.
    const proveedor = fb.reauthenticateWithPopup.mock.calls[0][1] as { id: string; scopes: string[]; params: Record<string, string> };
    expect(proveedor.id).toBe('microsoft.com');
    expect(proveedor.scopes).toEqual(['User.Read', 'Calendars.ReadWrite']);
    expect(proveedor.params.login_hint).toBe('ana@campuslands.com');
  });

  it('si entró con Google (sin Microsoft vinculado) vincula una cuenta de Microsoft', async () => {
    const { result } = renderHook(() => useAuth(), { wrapper });
    iniciarSesion('ana@campuslands.com', { roles: ['ia-academy'] });
    fb.linkWithPopup.mockResolvedValue({});
    fb.credentialMicrosoftFromResult.mockReturnValue({ accessToken: 'tok-graph' });
    await act(() => result.current.connectMicrosoftGraph());
    expect(fb.linkWithPopup).toHaveBeenCalledTimes(1);
    expect(fb.reauthenticateWithPopup).not.toHaveBeenCalled();
    expect(result.current.microsoftAccessToken).toBe('tok-graph');
  });

  it('si Microsoft no devuelve token, falla con un mensaje claro y no guarda nada', async () => {
    const { result } = renderHook(() => useAuth(), { wrapper });
    iniciarSesion('ana@campuslands.com', { roles: ['ia-academy'] }, conMicrosoft);
    fb.reauthenticateWithPopup.mockResolvedValue({});
    fb.credentialMicrosoftFromResult.mockReturnValue(null);
    await expect(act(() => result.current.connectMicrosoftGraph())).rejects.toThrow('Microsoft no devolvió un token de acceso.');
    expect(result.current.microsoftAccessToken).toBeNull();
    expect(obtenerTokenGraph()).toBeNull();
  });

  it('una cuenta de Microsoft ya asociada a otro usuario da un mensaje accionable', async () => {
    const { result } = renderHook(() => useAuth(), { wrapper });
    iniciarSesion('ana@campuslands.com', { roles: ['ia-academy'] }, { providerData: [] });
    fb.linkWithPopup.mockRejectedValue({ code: 'auth/credential-already-in-use' });
    await expect(act(() => result.current.connectMicrosoftGraph())).rejects.toThrow(/cuenta de Microsoft ya está asociada a otro usuario del CRM/);
  });

  it('disconnectMicrosoftGraph olvida el token en el contexto y en el módulo', async () => {
    const { result } = renderHook(() => useAuth(), { wrapper });
    iniciarSesion('ana@campuslands.com', { roles: ['ia-academy'] }, conMicrosoft);
    fb.reauthenticateWithPopup.mockResolvedValue({});
    fb.credentialMicrosoftFromResult.mockReturnValue({ accessToken: 'tok-graph' });
    await act(() => result.current.connectMicrosoftGraph());
    act(() => result.current.disconnectMicrosoftGraph());
    expect(result.current.microsoftAccessToken).toBeNull();
    expect(obtenerTokenGraph()).toBeNull();
  });

  it('cerrar sesión borra el token de Microsoft', async () => {
    const { result } = renderHook(() => useAuth(), { wrapper });
    iniciarSesion('ana@campuslands.com', { roles: ['ia-academy'] }, conMicrosoft);
    fb.reauthenticateWithPopup.mockResolvedValue({});
    fb.credentialMicrosoftFromResult.mockReturnValue({ accessToken: 'tok-graph' });
    await act(() => result.current.connectMicrosoftGraph());
    fb.signOut.mockResolvedValue(undefined);
    await act(() => result.current.logout());
    expect(result.current.microsoftAccessToken).toBeNull();
    expect(obtenerTokenGraph()).toBeNull();
  });

  it('si la sesión de Firebase termina (usuario nulo) también se borra el token', async () => {
    const { result } = renderHook(() => useAuth(), { wrapper });
    iniciarSesion('ana@campuslands.com', { roles: ['ia-academy'] }, conMicrosoft);
    fb.reauthenticateWithPopup.mockResolvedValue({});
    fb.credentialMicrosoftFromResult.mockReturnValue({ accessToken: 'tok-graph' });
    await act(() => result.current.connectMicrosoftGraph());
    act(() => fb.estado.authListener!(null));
    expect(result.current.microsoftAccessToken).toBeNull();
    expect(obtenerTokenGraph()).toBeNull();
  });
});

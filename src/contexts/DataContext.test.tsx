import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import type { RoleSlug } from '@/lib/permissions';

/* ───────────── Simulaciones ─────────────
 * `subs` registra cada suscripción (colección → callback + función de baja) para que las pruebas entreguen datos y
 * comprueben que se dan de baja. `sesion` es lo que devolvería useAuth(); se muta y se hace `rerender()`. */
const sim = vi.hoisted(() => ({
  subs: [] as { coleccion: string; orden?: string; cb: (datos: unknown[]) => void; baja: ReturnType<typeof vi.fn> }[],
  addItem: vi.fn(),
  updateItem: vi.fn(),
  setItem: vi.fn(),
  deleteItem: vi.fn(),
  crearNotificacion: vi.fn(),
  ref: vi.fn(),
  uploadBytes: vi.fn(),
  getDownloadURL: vi.fn(),
  deleteObject: vi.fn(),
}));

vi.mock('@/services/firebaseService', () => ({
  subscribeToCollection: (coleccion: string, cb: (datos: unknown[]) => void, orden?: string) => {
    const baja = vi.fn();
    sim.subs.push({ coleccion, orden, cb, baja });
    return baja;
  },
  addItem: sim.addItem,
  updateItem: sim.updateItem,
  setItem: sim.setItem,
  deleteItem: sim.deleteItem,
}));
vi.mock('@/services/notificationService', () => ({ crearNotificacion: sim.crearNotificacion }));
vi.mock('firebase/storage', () => ({ ref: sim.ref, uploadBytes: sim.uploadBytes, getDownloadURL: sim.getDownloadURL, deleteObject: sim.deleteObject }));
vi.mock('firebase/firestore', () => ({ Timestamp: { now: () => ({ __ahora: true }) } }));
vi.mock('@/firebase', () => ({ storage: { __storage: true } }));

interface Sesion {
  isAuthorized: boolean;
  canModify: boolean;
  canModifyEmpresas: boolean;
  canManageUsers: boolean;
  hasRestrictedView: boolean;
  roles: RoleSlug[];
  currentUser: { email: string } | null;
  admins?: { iaAcademy: boolean; techLeap: boolean; fullService: boolean; hubux: boolean; redCampus?: boolean };
}
const sesion = vi.hoisted(() => ({ current: null as unknown as Sesion }));
vi.mock('./AuthContext', () => ({ useAuth: () => sesion.current }));

import { DataProvider, useData } from './DataContext';

const wrapper = ({ children }: { children: ReactNode }) => <DataProvider>{children}</DataProvider>;

/** Una sesión con todos los permisos de FullService/gestión; cada prueba la ajusta. */
const entrar = (cambios: Partial<Sesion> = {}) => {
  sesion.current = {
    isAuthorized: true,
    canModify: true,
    canModifyEmpresas: true,
    canManageUsers: false,
    hasRestrictedView: false,
    roles: ['fullservice'],
    currentUser: { email: 'Ana.Perez@Campuslands.com' },
    ...cambios,
  };
};
const sub = (coleccion: string) => {
  const s = sim.subs.find((x) => x.coleccion === coleccion);
  if (!s) throw new Error(`No hay suscripción a ${coleccion}`);
  return s;
};
const entregar = (coleccion: string, datos: unknown[]) => act(() => sub(coleccion).cb(datos));

const COLECCIONES_DE_NEGOCIO = ['empresas', 'clientes', 'proyectos', 'facturas', 'recaudos', 'metas', 'categorias', 'sectores', 'ciudades', 'estados', 'comerciales', 'lineas', 'proyecciones_productos'];

beforeEach(() => {
  sim.subs = [];
  for (const m of [sim.addItem, sim.updateItem, sim.setItem, sim.deleteItem, sim.crearNotificacion, sim.ref, sim.uploadBytes, sim.getDownloadURL, sim.deleteObject]) m.mockReset();
  sim.addItem.mockResolvedValue({ id: 'nuevo-id' });
  sim.crearNotificacion.mockResolvedValue(undefined);
  vi.spyOn(console, 'error').mockImplementation(() => {});
  entrar();
});

describe('useData', () => {
  it('fuera del DataProvider lanza un error claro', () => {
    expect(() => renderHook(() => useData())).toThrow('useData must be used within a DataProvider');
  });
});

describe('DataProvider — suscripciones', () => {
  it('sin acceso no se suscribe a nada (ni lee datos de negocio)', () => {
    entrar({ isAuthorized: false });
    const { result } = renderHook(() => useData(), { wrapper });
    expect(sim.subs).toHaveLength(0);
    expect(result.current.empresasLoading).toBe(true);
    expect(result.current.empresas).toEqual([]);
  });

  it('con acceso se suscribe a las 13 colecciones de negocio, ordenando por createdAt las 6 principales', () => {
    entrar({ roles: ['formacion'] });
    renderHook(() => useData(), { wrapper });
    expect(sim.subs.map((s) => s.coleccion).sort()).toEqual([...COLECCIONES_DE_NEGOCIO].sort());
    for (const c of ['empresas', 'clientes', 'proyectos', 'facturas', 'recaudos', 'metas']) expect(sub(c).orden).toBe('createdAt');
    for (const c of ['categorias', 'sectores', 'ciudades', 'estados', 'comerciales', 'lineas', 'proyecciones_productos']) expect(sub(c).orden).toBeUndefined();
  });

  it('empresas y clientes están «cargando» hasta recibir su primer lote', () => {
    const { result } = renderHook(() => useData(), { wrapper });
    expect(result.current.empresasLoading).toBe(true);
    expect(result.current.clientesLoading).toBe(true);
    entregar('empresas', [{ id: 'e1', nombre: 'Acme' }]);
    expect(result.current.empresasLoading).toBe(false);
    expect(result.current.clientesLoading).toBe(true);
    entregar('clientes', []);
    expect(result.current.clientesLoading).toBe(false);
    expect(result.current.empresas).toEqual([{ id: 'e1', nombre: 'Acme' }]);
  });

  it('los datos de cada colección llegan a su propio estado', () => {
    const { result } = renderHook(() => useData(), { wrapper });
    entregar('proyectos', [{ id: 'p1' }]);
    entregar('facturas', [{ id: 'f1' }]);
    entregar('recaudos', [{ id: 'r1' }]);
    entregar('metas', [{ id: 'm1' }]);
    entregar('proyecciones_productos', [{ id: 'pp1' }]);
    expect(result.current.proyectos).toEqual([{ id: 'p1' }]);
    expect(result.current.facturas).toEqual([{ id: 'f1' }]);
    expect(result.current.recaudos).toEqual([{ id: 'r1' }]);
    expect(result.current.metas).toEqual([{ id: 'm1' }]);
    expect(result.current.productosProyeccion).toEqual([{ id: 'pp1' }]);
  });

  it('allowed_users se escucha si puede gestionar usuarios, tiene solo-vista o es de FullService (ve el «Usuarios» de su área)', () => {
    entrar({ canManageUsers: false, hasRestrictedView: false, roles: ['formacion'] });
    renderHook(() => useData(), { wrapper });
    expect(sim.subs.some((s) => s.coleccion === 'allowed_users')).toBe(false);

    sim.subs = [];
    entrar({ canManageUsers: true });
    renderHook(() => useData(), { wrapper });
    expect(sim.subs.some((s) => s.coleccion === 'allowed_users')).toBe(true);

    sim.subs = [];
    entrar({ hasRestrictedView: true });
    renderHook(() => useData(), { wrapper });
    expect(sim.subs.some((s) => s.coleccion === 'allowed_users')).toBe(true);

    sim.subs = [];
    entrar({ roles: ['fullservice'] });
    renderHook(() => useData(), { wrapper });
    expect(sim.subs.some((s) => s.coleccion === 'allowed_users')).toBe(true);
  });

  it('al perder el acceso se dan de baja TODAS las suscripciones y se vacía TODO, sin dejar datos de la sesión anterior', () => {
    entrar({ canManageUsers: true });
    const { result, rerender } = renderHook(() => useData(), { wrapper });
    const llenas: Record<string, unknown[]> = {
      empresas: [{ id: 'e' }], clientes: [{ id: 'c' }], proyectos: [{ id: 'p' }], facturas: [{ id: 'f' }], recaudos: [{ id: 'r' }],
      metas: [{ id: 'm' }], categorias: [{ id: 'k' }], sectores: [{ id: 's' }], ciudades: [{ id: 'ci' }], estados: [{ id: 'es' }],
      comerciales: [{ id: 'co' }], lineas: [{ id: 'l' }], proyecciones_productos: [{ id: 'pp' }], allowed_users: [{ id: 'u' }],
    };
    for (const [c, d] of Object.entries(llenas)) entregar(c, d);
    const bajas = sim.subs.map((s) => s.baja);

    entrar({ isAuthorized: false });
    rerender();

    for (const baja of bajas) expect(baja).toHaveBeenCalledTimes(1);
    expect(result.current).toMatchObject({
      empresas: [], clientes: [], proyectos: [], facturas: [], recaudos: [], metas: [], categorias: [], sectores: [],
      ciudades: [], estados: [], comerciales: [], lineas: [], productosProyeccion: [], allowedUsers: [],
      empresasLoading: true, clientesLoading: true,
    });
  });

  it('celular y función Tech Leap: se leen de allowed_users_privado y se unen a cada cuenta; solo quien gestiona o es Tech Leap los escucha', () => {
    entrar({ canManageUsers: false, hasRestrictedView: true, roles: ['ia-academy'] });
    renderHook(() => useData(), { wrapper });
    expect(sim.subs.some((s) => s.coleccion === 'allowed_users_privado')).toBe(false);

    sim.subs = [];
    entrar({ canManageUsers: false, hasRestrictedView: true, roles: ['tech-leap'] });
    const { result } = renderHook(() => useData(), { wrapper });
    expect(sim.subs.some((s) => s.coleccion === 'allowed_users_privado')).toBe(true);
    entregar('allowed_users', [{ id: 'ana@campuslands.com', email: 'ana@campuslands.com', roles: ['tech-leap'] }]);
    entregar('allowed_users_privado', [{ id: 'ana@campuslands.com', celular: '573001112233', funcionTechLeap: 'Operativo' }]);
    expect(result.current.allowedUsers).toEqual([expect.objectContaining({ id: 'ana@campuslands.com', celular: '573001112233', funcionTechLeap: 'Operativo' })]);
  });

  it('al desmontar se dan de baja todas las suscripciones', () => {
    entrar({ canManageUsers: true });
    const { unmount } = renderHook(() => useData(), { wrapper });
    const bajas = sim.subs.map((s) => s.baja);
    expect(bajas).toHaveLength(15);
    unmount();
    for (const baja of bajas) expect(baja).toHaveBeenCalledTimes(1);
  });

  it('si el permiso de listar usuarios cambia, se vuelve a suscribir sin duplicar escuchas', () => {
    entrar({ canManageUsers: false, roles: ['formacion'] });
    const { rerender } = renderHook(() => useData(), { wrapper });
    const primeras = sim.subs.map((s) => s.baja);
    entrar({ canManageUsers: true });
    rerender();
    for (const baja of primeras) expect(baja).toHaveBeenCalledTimes(1);
    expect(sim.subs.filter((s) => s.coleccion === 'empresas')).toHaveLength(2);
    expect(sim.subs.some((s) => s.coleccion === 'allowed_users')).toBe(true);
  });
});

describe('DataProvider — permisos de escritura', () => {
  type Ctx = ReturnType<typeof useData>;
  /** [nombre, acción, mock que debe invocarse, permiso que la habilita] */
  const escrituras: [string, (c: Ctx) => Promise<void>, () => unknown, 'canModify' | 'canModifyEmpresas'][] = [
    ['addEmpresa', (c) => c.addEmpresa({ nombre: 'A' } as never), () => sim.addItem, 'canModifyEmpresas'],
    ['updateEmpresa', (c) => c.updateEmpresa('e1', {}), () => sim.updateItem, 'canModifyEmpresas'],
    ['deleteEmpresa', (c) => c.deleteEmpresa('e1'), () => sim.deleteItem, 'canModifyEmpresas'],
    ['addCliente', (c) => c.addCliente({ nombre: 'A' } as never), () => sim.addItem, 'canModifyEmpresas'],
    ['updateCliente', (c) => c.updateCliente('c1', {}), () => sim.updateItem, 'canModifyEmpresas'],
    ['deleteCliente', (c) => c.deleteCliente('c1'), () => sim.deleteItem, 'canModifyEmpresas'],
    ['addSector', (c) => c.addSector('x'), () => sim.addItem, 'canModifyEmpresas'],
    ['updateSector', (c) => c.updateSector('s1', 'x'), () => sim.updateItem, 'canModifyEmpresas'],
    ['deleteSector', (c) => c.deleteSector('s1'), () => sim.deleteItem, 'canModifyEmpresas'],
    ['addCiudad', (c) => c.addCiudad('x'), () => sim.addItem, 'canModifyEmpresas'],
    ['updateCiudad', (c) => c.updateCiudad('ci1', 'x'), () => sim.updateItem, 'canModifyEmpresas'],
    ['deleteCiudad', (c) => c.deleteCiudad('ci1'), () => sim.deleteItem, 'canModifyEmpresas'],
    ['addProyecto', (c) => c.addProyecto({ nombre: 'A' } as never), () => sim.addItem, 'canModify'],
    ['updateProyecto', (c) => c.updateProyecto('p1', {}), () => sim.setItem, 'canModify'],
    ['deleteProyecto', (c) => c.deleteProyecto('p1'), () => sim.deleteItem, 'canModify'],
    ['addFactura', (c) => c.addFactura({ numeroFactura: '1' } as never), () => sim.addItem, 'canModify'],
    ['updateFactura', (c) => c.updateFactura('f1', {}), () => sim.updateItem, 'canModify'],
    ['deleteFactura', (c) => c.deleteFactura('f1'), () => sim.deleteItem, 'canModify'],
    ['addRecaudo', (c) => c.addRecaudo({} as never), () => sim.addItem, 'canModify'],
    ['updateRecaudo', (c) => c.updateRecaudo('r1', {}), () => sim.updateItem, 'canModify'],
    ['deleteRecaudo', (c) => c.deleteRecaudo('r1'), () => sim.deleteItem, 'canModify'],
    ['addMeta', (c) => c.addMeta({} as never), () => sim.addItem, 'canModify'],
    ['updateMeta', (c) => c.updateMeta('m1', {}), () => sim.updateItem, 'canModify'],
    ['deleteMeta', (c) => c.deleteMeta('m1'), () => sim.deleteItem, 'canModify'],
    ['addProductoProyeccion', (c) => c.addProductoProyeccion({} as never), () => sim.addItem, 'canModify'],
    ['updateProductoProyeccion', (c) => c.updateProductoProyeccion('pp1', {}), () => sim.setItem, 'canModify'],
    ['deleteProductoProyeccion', (c) => c.deleteProductoProyeccion('pp1'), () => sim.deleteItem, 'canModify'],
    ['addCategoria', (c) => c.addCategoria('x'), () => sim.addItem, 'canModify'],
    ['updateCategoria', (c) => c.updateCategoria('k1', 'x'), () => sim.updateItem, 'canModify'],
    ['deleteCategoria', (c) => c.deleteCategoria('k1'), () => sim.deleteItem, 'canModify'],
    ['addEstado', (c) => c.addEstado('x'), () => sim.addItem, 'canModify'],
    ['updateEstado', (c) => c.updateEstado('es1', 'x'), () => sim.updateItem, 'canModify'],
    ['deleteEstado', (c) => c.deleteEstado('es1'), () => sim.deleteItem, 'canModify'],
    ['addComercial', (c) => c.addComercial('x'), () => sim.addItem, 'canModify'],
    ['updateComercial', (c) => c.updateComercial('co1', 'x'), () => sim.updateItem, 'canModify'],
    ['deleteComercial', (c) => c.deleteComercial('co1'), () => sim.deleteItem, 'canModify'],
    ['addLinea', (c) => c.addLinea('x'), () => sim.addItem, 'canModify'],
    ['updateLinea', (c) => c.updateLinea('l1', 'x'), () => sim.updateItem, 'canModify'],
    ['deleteLinea', (c) => c.deleteLinea('l1'), () => sim.deleteItem, 'canModify'],
  ];

  it.each(escrituras)('%s: no escribe nada sin su permiso', async (_nombre, accion, mock, permiso) => {
    entrar({ canModify: permiso !== 'canModify', canModifyEmpresas: permiso !== 'canModifyEmpresas' }); // el OTRO permiso sí, el suyo no
    const { result } = renderHook(() => useData(), { wrapper });
    await act(async () => { await accion(result.current); });
    expect(mock()).not.toHaveBeenCalled();
    expect(sim.crearNotificacion).not.toHaveBeenCalled();
  });

  it.each(escrituras)('%s: escribe con su permiso', async (_nombre, accion, mock, permiso) => {
    entrar({ canModify: permiso === 'canModify', canModifyEmpresas: permiso === 'canModifyEmpresas' }); // solo el suyo
    const { result } = renderHook(() => useData(), { wrapper });
    await act(async () => { await accion(result.current); });
    expect(mock()).toHaveBeenCalledTimes(1);
  });

  it('cada permiso es independiente: canModify no abre Empresas ni canModifyEmpresas abre FullService', async () => {
    entrar({ canModify: true, canModifyEmpresas: false });
    const { result } = renderHook(() => useData(), { wrapper });
    await act(async () => {
      await result.current.addEmpresa({ nombre: 'A' } as never);
      await result.current.addSector('x');
      await result.current.addProyecto({ nombre: 'P' } as never);
    });
    expect(sim.addItem).toHaveBeenCalledTimes(1);
    expect(sim.addItem).toHaveBeenCalledWith('proyectos', { nombre: 'P' });
  });
});

describe('DataProvider — operaciones y notificaciones', () => {
  it('los catálogos guardan solo el nombre, en su colección', async () => {
    const { result } = renderHook(() => useData(), { wrapper });
    await act(async () => {
      await result.current.addCategoria('Software');
      await result.current.updateCiudad('ci1', 'Bogotá');
    });
    expect(sim.addItem).toHaveBeenCalledWith('categorias', { nombre: 'Software' });
    expect(sim.updateItem).toHaveBeenCalledWith('ciudades', 'ci1', { nombre: 'Bogotá' });
  });

  it('addEmpresa crea la empresa y avisa a todos con el enlace a su ficha', async () => {
    const { result } = renderHook(() => useData(), { wrapper });
    await act(async () => { await result.current.addEmpresa({ nombre: 'Acme' } as never); });
    expect(sim.addItem).toHaveBeenCalledWith('empresas', { nombre: 'Acme' });
    expect(sim.crearNotificacion).toHaveBeenCalledWith(expect.objectContaining({
      tipo: 'empresa_registro',
      mensaje: 'Se registró la Empresa "Acme"',
      visibilidad: 'todos',
      creadoPor: 'ana.perez@campuslands.com',
      accion: { label: 'Ver Empresa', tipo: 'ver', ruta: '/empresas/nuevo-id' },
      entidad: { coleccion: 'empresas', id: 'nuevo-id' },
    }));
  });

  it('addCliente y addProyecto nombran a la empresa; si no existe, dicen «la empresa»', async () => {
    const { result } = renderHook(() => useData(), { wrapper });
    entregar('empresas', [{ id: 'e1', nombre: 'Acme' }]);
    await act(async () => {
      await result.current.addCliente({ nombre: 'Luis', empresaId: 'e1' } as never);
      await result.current.addProyecto({ nombre: 'Portal', empresaId: 'desconocida' } as never);
    });
    const mensajes = sim.crearNotificacion.mock.calls.map((c) => c[0].mensaje);
    expect(mensajes).toEqual([
      'Se registró un nuevo cliente para la Empresa "Acme"',
      'Se registró el Proyecto "Portal" para la Empresa "la empresa"',
    ]);
    expect(sim.crearNotificacion.mock.calls[1][0].accion.ruta).toBe('/fullservice/proyectos/nuevo-id/seguimiento');
  });

  it('un fallo al crear la notificación no hace fallar la operación (solo se registra)', async () => {
    sim.crearNotificacion.mockRejectedValue(new Error('sin permiso'));
    const { result } = renderHook(() => useData(), { wrapper });
    await expect(act(async () => { await result.current.addFactura({ numeroFactura: 'F-1', empresaNombre: 'Acme' } as never); })).resolves.not.toThrow();
    await vi.waitFor(() => expect(console.error).toHaveBeenCalled());
  });

  it('deleteEmpresa elimina y deja la notificación PRIVADA del actor con los datos para «Deshacer»', async () => {
    const { result } = renderHook(() => useData(), { wrapper });
    entregar('empresas', [{ id: 'e1', nombre: 'Acme', nit: '900' }]);
    await act(async () => { await result.current.deleteEmpresa('e1'); });
    expect(sim.deleteItem).toHaveBeenCalledWith('empresas', 'e1');
    expect(sim.crearNotificacion).toHaveBeenCalledWith(expect.objectContaining({
      tipo: 'empresa_eliminacion',
      visibilidad: 'ana.perez@campuslands.com',
      creadoPor: 'ana.perez@campuslands.com',
      accion: { label: 'Deshacer', tipo: 'deshacer' },
      entidad: { coleccion: 'empresas', id: 'e1' },
      datosRestauracion: { id: 'e1', nombre: 'Acme', nit: '900' },
    }));
  });

  it.each([
    ['deleteCliente', 'clientes', 'cliente_eliminacion'],
    ['deleteProyecto', 'proyectos', 'proyecto_eliminacion'],
    ['deleteFactura', 'facturas', 'factura_eliminacion'],
  ] as const)('%s deja su notificación de «Deshacer» con los datos originales', async (accion, coleccion, tipo) => {
    const { result } = renderHook(() => useData(), { wrapper });
    const original = { id: 'x1', nombre: 'Algo', numeroFactura: 'F-9' };
    entregar(coleccion, [original]);
    await act(async () => { await result.current[accion]('x1'); });
    expect(sim.deleteItem).toHaveBeenCalledWith(coleccion, 'x1');
    expect(sim.crearNotificacion).toHaveBeenCalledWith(expect.objectContaining({ tipo, datosRestauracion: original }));
  });

  it('si el registro ya no estaba cargado, o no hay correo del actor, elimina igual pero sin notificación', async () => {
    const { result } = renderHook(() => useData(), { wrapper });
    await act(async () => { await result.current.deleteEmpresa('inexistente'); });
    expect(sim.deleteItem).toHaveBeenCalledWith('empresas', 'inexistente');
    expect(sim.crearNotificacion).not.toHaveBeenCalled();

    entrar({ currentUser: null });
    const otro = renderHook(() => useData(), { wrapper });
    entregar('empresas', [{ id: 'e1', nombre: 'Acme' }]);
    await act(async () => { await otro.result.current.deleteEmpresa('e1'); });
    expect(sim.crearNotificacion).not.toHaveBeenCalled();
  });

  it('getClientesByEmpresa devuelve solo los clientes de esa empresa', () => {
    const { result } = renderHook(() => useData(), { wrapper });
    entregar('clientes', [{ id: 'c1', empresaId: 'e1' }, { id: 'c2', empresaId: 'e2' }, { id: 'c3', empresaId: 'e1' }]);
    expect(result.current.getClientesByEmpresa('e1').map((c) => c.id)).toEqual(['c1', 'c3']);
    expect(result.current.getClientesByEmpresa('nada')).toEqual([]);
  });

  it('un fallo al escribir se propaga a quien llamó (para que la pantalla muestre el error)', async () => {
    sim.updateItem.mockRejectedValue(new Error('permission-denied'));
    const { result } = renderHook(() => useData(), { wrapper });
    await expect(act(async () => { await result.current.updateEmpresa('e1', {}); })).rejects.toThrow('permission-denied');
  });
});

describe('DataProvider — archivos', () => {
  it('uploadFile sube a la ruta indicada y devuelve la URL de descarga', async () => {
    sim.ref.mockReturnValue({ ruta: 'docs/a.pdf' });
    sim.uploadBytes.mockResolvedValue({ ref: { __snapshotRef: true } });
    sim.getDownloadURL.mockResolvedValue('https://storage/a.pdf');
    const { result } = renderHook(() => useData(), { wrapper });
    const archivo = new File(['x'], 'a.pdf');
    let url = '';
    await act(async () => { url = await result.current.uploadFile(archivo, 'docs/a.pdf'); });
    expect(sim.ref).toHaveBeenCalledWith({ __storage: true }, 'docs/a.pdf');
    expect(sim.uploadBytes).toHaveBeenCalledWith({ ruta: 'docs/a.pdf' }, archivo);
    expect(sim.getDownloadURL).toHaveBeenCalledWith({ __snapshotRef: true });
    expect(url).toBe('https://storage/a.pdf');
  });

  it('deleteFile borra por la URL', async () => {
    sim.ref.mockReturnValue({ ruta: 'r' });
    const { result } = renderHook(() => useData(), { wrapper });
    await act(async () => { await result.current.deleteFile('https://storage/a.pdf'); });
    expect(sim.ref).toHaveBeenCalledWith({ __storage: true }, 'https://storage/a.pdf');
    expect(sim.deleteObject).toHaveBeenCalledWith({ ruta: 'r' });
  });
});

describe('DataProvider — gestión de usuarios', () => {
  const gestor = (roles: RoleSlug[], email = 'jefe@campuslands.com') => entrar({ canManageUsers: true, roles, currentUser: { email } });
  const usuarios = (lista: { id: string; roles: RoleSlug[] }[]) => entregar('allowed_users', lista);

  it('sin rol de gestión, ninguna operación sobre usuarios se permite (y no toca Firestore)', async () => {
    entrar({ canManageUsers: false });
    const { result } = renderHook(() => useData(), { wrapper });
    const mensaje = 'No autorizado: se requiere un rol de gestión de usuarios.';
    await expect(result.current.addAllowedUser('a@x.com', 'A', { roles: ['hubux'], isCotizador: false })).rejects.toThrow(mensaje);
    await expect(result.current.updateAllowedUser('a@x.com', { nombre: 'B' })).rejects.toThrow(mensaje);
    await expect(result.current.removeAllowedUser('a@x.com')).rejects.toThrow(mensaje);
    expect(sim.setItem).not.toHaveBeenCalled();
    expect(sim.updateItem).not.toHaveBeenCalled();
    expect(sim.deleteItem).not.toHaveBeenCalled();
  });

  it('addAllowedUser normaliza el correo (minúsculas, sin espacios) y el nombre, y fecha el alta', async () => {
    gestor(['dev']);
    const { result } = renderHook(() => useData(), { wrapper });
    await act(async () => {
      await result.current.addAllowedUser('  Nueva.Persona@Campuslands.COM ', '  Nueva Persona ', { roles: ['tech-leap'], isCotizador: true, funcionTechLeap: 'comercial' as never });
    });
    // La función Tech Leap se guarda en allowed_users_privado, no en la cuenta.
    expect(sim.setItem).toHaveBeenCalledWith('allowed_users_privado', 'nueva.persona@campuslands.com', {
      email: 'nueva.persona@campuslands.com',
      funcionTechLeap: 'comercial',
    });
    expect(sim.setItem).toHaveBeenCalledWith('allowed_users', 'nueva.persona@campuslands.com', {
      email: 'nueva.persona@campuslands.com',
      nombre: 'Nueva Persona',
      roles: ['tech-leap'],
      isCotizador: true,
      createdAt: { __ahora: true },
      asignadoPor: 'jefe@campuslands.com',
    });
  });

  describe('líderes de área', () => {
    const lider = (area: 'iaAcademy' | 'techLeap' | 'fullService' | 'hubux', roles: RoleSlug[]) =>
      entrar({ roles, currentUser: { email: 'Lider@Campuslands.com' }, admins: { iaAcademy: false, techLeap: false, fullService: false, hubux: false, [area]: true } });

    it('un líder agrega a una persona a SU área: solo con el rol del área, sin otros permisos, y con él como quien la asignó', async () => {
      lider('iaAcademy', ['ia-academy']);
      const { result } = renderHook(() => useData(), { wrapper });
      await act(async () => { await result.current.addAreaUser('ia-academy', '  Nueva@Campuslands.COM ', '  Nueva Persona '); });
      expect(sim.setItem).toHaveBeenCalledExactlyOnceWith('allowed_users', 'nueva@campuslands.com', {
        email: 'nueva@campuslands.com', nombre: 'Nueva Persona', roles: ['ia-academy'], isCotizador: false, createdAt: { __ahora: true }, asignadoPor: 'lider@campuslands.com',
      });
    });

    it('un líder NO agrega a otra área (aunque pertenezca a las dos)', async () => {
      lider('iaAcademy', ['ia-academy', 'hubux']);
      const { result } = renderHook(() => useData(), { wrapper });
      await expect(result.current.addAreaUser('hubux', 'x@campuslands.com', 'X')).rejects.toThrow(/No autorizado/);
      await expect(result.current.addAreaUser('tech-leap', 'x@campuslands.com', 'X')).rejects.toThrow(/No autorizado/);
      expect(sim.setItem).not.toHaveBeenCalled();
    });

    it('quien no es líder solo mira: no agrega a nadie', async () => {
      entrar({ roles: ['ia-academy'], admins: { iaAcademy: false, techLeap: false, fullService: false, hubux: false } });
      const { result } = renderHook(() => useData(), { wrapper });
      await expect(result.current.addAreaUser('ia-academy', 'x@campuslands.com', 'X')).rejects.toThrow(/No autorizado/);
      expect(sim.setItem).not.toHaveBeenCalled();
    });

    it('DEV/CEO/Coordinador de Operaciones agregan a cualquier área sin ser líderes', async () => {
      gestor(['ceo']);
      const { result } = renderHook(() => useData(), { wrapper });
      await act(async () => { await result.current.addAreaUser('hubux', 'h@campuslands.com', 'H'); });
      expect(sim.setItem).toHaveBeenCalledWith('allowed_users', 'h@campuslands.com', expect.objectContaining({ roles: ['hubux'], isCotizador: false, asignadoPor: 'jefe@campuslands.com' }));
    });

    it('no pisa a quien ya tiene acceso: si el correo ya está en la lista, se rechaza antes de escribir', async () => {
      lider('hubux', ['hubux']);
      // Un rol de área es de solo-vista: por eso escucha la lista de usuarios (ver canListUsers).
      sesion.current.hasRestrictedView = true;
      const { result } = renderHook(() => useData(), { wrapper });
      entregar('allowed_users', [{ id: 'ya@campuslands.com', roles: ['ceo'] }]);
      await expect(result.current.addAreaUser('hubux', ' YA@campuslands.com', 'Ya')).rejects.toThrow(/ya tiene acceso/);
      expect(sim.setItem).not.toHaveBeenCalled();
    });

    it('la función de Tech Leap la cambia su líder o quien gestiona usuarios; nadie se la cambia a sí mismo (salvo gestión)', async () => {
      lider('techLeap', ['tech-leap']);
      const { result } = renderHook(() => useData(), { wrapper });
      await act(async () => { await result.current.setFuncionTechLeap('otra@campuslands.com', 'Comercial'); });
      expect(sim.setItem).toHaveBeenCalledWith('allowed_users_privado', 'otra@campuslands.com', { email: 'otra@campuslands.com', funcionTechLeap: 'Comercial' });
      await expect(result.current.setFuncionTechLeap('lider@campuslands.com', 'Líderes')).rejects.toThrow(/tu propia función/);
    });

    it('si el documento privado ya existe (p. ej. solo con el celular que registró Orbit), la función se guarda SIN reenviar el email: las reglas lo rechazarían', async () => {
      lider('techLeap', ['tech-leap', 'red-campus']);
      const { result } = renderHook(() => useData(), { wrapper });
      entregar('allowed_users_privado', [{ id: 'otra@campuslands.com', celular: '573001112233' }]);
      await act(async () => { await result.current.setFuncionTechLeap('Otra@Campuslands.com', 'Comercial'); });
      expect(sim.setItem).toHaveBeenLastCalledWith('allowed_users_privado', 'otra@campuslands.com', { funcionTechLeap: 'Comercial' });
      await act(async () => { await result.current.setFuncionTechLeap('otra@campuslands.com', null); });
      expect(sim.setItem).toHaveBeenLastCalledWith('allowed_users_privado', 'otra@campuslands.com', { funcionTechLeap: null });
    });

    it('lo mismo con la función de Red Campus: con documento existente no se reenvía el email, y sin documento sí (lo exige la creación)', async () => {
      entrar({ roles: ['red-campus'], currentUser: { email: 'Lider@Campuslands.com' }, admins: { iaAcademy: false, techLeap: false, fullService: false, hubux: false, redCampus: true } });
      const { result } = renderHook(() => useData(), { wrapper });
      entregar('allowed_users_privado', [{ id: 'otra@campuslands.com', celular: '573001112233' }]);
      await act(async () => { await result.current.setFuncionRedCampus('otra@campuslands.com', 'Gestor de proyectos'); });
      expect(sim.setItem).toHaveBeenLastCalledWith('allowed_users_privado', 'otra@campuslands.com', { funcionRedCampus: 'Gestor de proyectos' });
      await act(async () => { await result.current.setFuncionRedCampus('nueva@campuslands.com', 'Gestor de proyectos'); });
      expect(sim.setItem).toHaveBeenLastCalledWith('allowed_users_privado', 'nueva@campuslands.com', { email: 'nueva@campuslands.com', funcionRedCampus: 'Gestor de proyectos' });
    });

    it('quien no lidera Tech Leap no cambia funciones', async () => {
      lider('iaAcademy', ['ia-academy']);
      const { result } = renderHook(() => useData(), { wrapper });
      await expect(result.current.setFuncionTechLeap('otra@campuslands.com', 'Comercial')).rejects.toThrow(/No autorizado/);
      expect(sim.setItem).not.toHaveBeenCalled();
    });
  });

  it('un Coordinador de Operaciones «puro» no puede asignar el rol CEO, pero un CEO sí', async () => {
    gestor(['coordinador-operaciones']);
    const coordinador = renderHook(() => useData(), { wrapper });
    await expect(coordinador.result.current.addAllowedUser('a@x.com', 'A', { roles: ['ceo'], isCotizador: false })).rejects.toThrow('No autorizado: no puedes asignar el rol CEO.');
    await expect(coordinador.result.current.updateAllowedUser('a@x.com', { roles: ['ceo'] })).rejects.toThrow('No autorizado: no puedes asignar el rol CEO.');
    expect(sim.setItem).not.toHaveBeenCalled();

    gestor(['ceo']);
    const ceo = renderHook(() => useData(), { wrapper });
    await act(async () => { await ceo.result.current.addAllowedUser('a@x.com', 'A', { roles: ['ceo'], isCotizador: false }); });
    expect(sim.setItem).toHaveBeenCalledTimes(1);
  });

  it('un Coordinador de Operaciones «puro» no puede editar ni revocar a un CEO existente', async () => {
    gestor(['coordinador-operaciones']);
    const { result } = renderHook(() => useData(), { wrapper });
    usuarios([{ id: 'ceo@campuslands.com', roles: ['ceo'] }, { id: 'otra@campuslands.com', roles: ['hubux'] }]);
    const mensaje = 'No autorizado: no puedes editar a un usuario con rol CEO.';
    await expect(result.current.updateAllowedUser('CEO@campuslands.com ', { nombre: 'X' })).rejects.toThrow(mensaje);
    await expect(result.current.removeAllowedUser('ceo@campuslands.com')).rejects.toThrow(mensaje);
    expect(sim.updateItem).not.toHaveBeenCalled();
    expect(sim.deleteItem).not.toHaveBeenCalled();

    await act(async () => { await result.current.updateAllowedUser('otra@campuslands.com', { nombre: 'Y' }); });
    expect(sim.updateItem).toHaveBeenCalledWith('allowed_users', 'otra@campuslands.com', { nombre: 'Y' });
  });

  it('quien tiene además el rol dev puede tocar a un CEO (el rol que lo eleva cuenta)', async () => {
    gestor(['coordinador-operaciones', 'dev']);
    const { result } = renderHook(() => useData(), { wrapper });
    usuarios([{ id: 'ceo@campuslands.com', roles: ['ceo'] }]);
    await act(async () => { await result.current.updateAllowedUser('ceo@campuslands.com', { nombre: 'X' }); });
    expect(sim.updateItem).toHaveBeenCalledTimes(1);
  });

  it('nadie puede quitarse a sí mismo el rol que le permite gestionar usuarios (aunque vea mayúsculas o espacios)', async () => {
    gestor(['dev'], 'jefe@campuslands.com');
    const { result } = renderHook(() => useData(), { wrapper });
    await expect(result.current.updateAllowedUser(' JEFE@campuslands.com', { roles: ['hubux'] })).rejects.toThrow(/No puedes quitarte a ti mismo tu rol de gestión/);
    expect(sim.updateItem).not.toHaveBeenCalled();
  });

  it('sí puede cambiarse a sí mismo otros datos, o sus roles si conserva uno de gestión', async () => {
    gestor(['dev'], 'jefe@campuslands.com');
    const { result } = renderHook(() => useData(), { wrapper });
    await act(async () => {
      await result.current.updateAllowedUser('jefe@campuslands.com', { nombre: 'Jefe' });
      await result.current.updateAllowedUser('jefe@campuslands.com', { roles: ['dev', 'tech-leap'], isCotizador: true });
    });
    expect(sim.updateItem).toHaveBeenCalledTimes(2);
    expect(sim.updateItem).toHaveBeenLastCalledWith('allowed_users', 'jefe@campuslands.com', { roles: ['dev', 'tech-leap'], isCotizador: true });
  });

  it('puede quitarle el rol de gestión a OTRA persona', async () => {
    gestor(['dev'], 'jefe@campuslands.com');
    const { result } = renderHook(() => useData(), { wrapper });
    await act(async () => { await result.current.updateAllowedUser('otro@campuslands.com', { roles: ['hubux'] }); });
    expect(sim.updateItem).toHaveBeenCalledWith('allowed_users', 'otro@campuslands.com', { roles: ['hubux'] });
  });

  it('nadie puede revocarse a sí mismo el acceso', async () => {
    gestor(['dev'], 'jefe@campuslands.com');
    const { result } = renderHook(() => useData(), { wrapper });
    await expect(result.current.removeAllowedUser('Jefe@Campuslands.com')).rejects.toThrow('No puedes revocar tu propio acceso. Pídele a otro DEV, CEO o Coordinador de Operaciones que lo haga.');
    expect(sim.deleteItem).not.toHaveBeenCalled();
  });

  it('revoca a otra persona', async () => {
    gestor(['dev'], 'jefe@campuslands.com');
    const { result } = renderHook(() => useData(), { wrapper });
    await act(async () => { await result.current.removeAllowedUser('otro@campuslands.com'); });
    expect(sim.deleteItem).toHaveBeenCalledWith('allowed_users', 'otro@campuslands.com');
  });
});

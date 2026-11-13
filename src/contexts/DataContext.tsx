import { createContext, useContext, ReactNode, useState, useEffect, useMemo } from 'react';
import { useAuth } from './AuthContext';
import {
  Empresa, Cliente, Proyecto, Factura, Recaudo, Categoria, Sector, Ciudad, Estado, Comercial, Linea, Meta, ProductoProyeccion
} from '@/types';
import {
    subscribeToCollection,
    addItem,
    updateItem,
    setItem,
    deleteItem
} from '@/services/firebaseService';
import { crearNotificacion } from '@/services/notificationService';
import { ref, uploadBytes, getDownloadURL, deleteObject } from 'firebase/storage';
import { storage } from '@/firebase';
import { Timestamp } from 'firebase/firestore';
import { AREAS_USUARIOS, RoleSlug, FuncionTechLeap, FuncionRedCampus, canEditUser, rolesDeDocumento, canManageUsers as canManageUsersFromRoles, puedeAdministrarUsuariosDeArea, type AreaUsuariosId } from '@/lib/permissions';

export interface UserPermission {
    id: string; // email
    email: string;
    nombre?: string;
    roles: RoleSlug[];
    isCotizador: boolean;
    /** Lidera el apartado «Usuarios» de IA Academy (solo tiene efecto con el rol 'ia-academy'). Solo se escribe desde lideresStore.ts (las reglas no dejan tocarla por otra vía). */
    adminUsuariosIaAcademy?: boolean;
    /** Lidera el apartado «Usuarios» de Tech Leap (solo tiene efecto con el rol 'tech-leap'). */
    adminUsuariosTechLeap?: boolean;
    /** Lidera el apartado «Usuarios» de FullService (solo tiene efecto con el rol 'fullservice'). */
    adminUsuariosFullService?: boolean;
    /** Lidera el apartado «Usuarios» de Hubux (solo tiene efecto con el rol 'hubux'). */
    adminUsuariosHubux?: boolean;
    /** Lidera el apartado «Usuarios» de Red Campus (solo tiene efecto con el rol 'red-campus'). */
    adminUsuariosRedCampus?: boolean;
    /** Correo de quien le dio el acceso (se fija al crearlo; las cuentas anteriores no lo tienen). */
    asignadoPor?: string;
    /** Última vez que entró al CRM: lo marca la propia persona al iniciar sesión (ver features/usuarios/data/ultimoIngreso.ts). */
    ultimoIngreso?: Date;
    /** Solo aplica a quien tiene el rol 'tech-leap' — ver FuncionTechLeap en lib/permissions.ts. */
    funcionTechLeap?: FuncionTechLeap;
    /** Solo aplica a quien tiene el rol 'red-campus' — ver FuncionRedCampus en features/red-campus/reglas/permisos.ts. */
    funcionRedCampus?: FuncionRedCampus;
    /** Celular de WhatsApp (solo dígitos con código de país, ej. "573001234567") — habilita a esta persona
     * a hablar con Orbit (el ChatBot de cada área), también por WhatsApp. Lo registra la propia persona desde
     * su Orbit (orbitRegistrarCelular en functions/asistenteAreas/); nadie lo edita por otra, y firestore.rules
     * lo cierra incluso para quien gestiona usuarios. techLeapChatbotWebhook lo busca por este campo. */
    celular?: string;
    createdAt?: Date;
    /** URL de Storage de la foto de perfil, subida por el propio usuario desde /perfil. */
    fotoUrl?: string;
}

/** Datos personales de una persona (celular y función Tech Leap), en allowed_users_privado. Se unen a su cuenta en `allowedUsers`. */
interface DatosPrivadosPersona {
    celular?: string;
    funcionTechLeap?: FuncionTechLeap | null;
    funcionRedCampus?: FuncionRedCampus | null;
}

/** Colecciones que el contexto escucha en tiempo real (ver `estaCargada`). */
export type ColeccionDatos =
  | 'empresas' | 'clientes' | 'proyectos' | 'facturas' | 'recaudos' | 'metas' | 'categorias' | 'sectores' | 'ciudades'
  | 'estados' | 'comerciales' | 'lineas' | 'proyecciones_productos' | 'allowed_users';

interface DataContextType {
  /** `true` cuando la colección ya recibió su primera respuesta (o su error). Antes, la página muestra un esqueleto. */
  estaCargada: (coleccion: ColeccionDatos) => boolean;

  // Empresas
  empresas: Empresa[];
  empresasLoading: boolean;
  addEmpresa: (empresa: Omit<Empresa, 'id' | 'createdAt'>) => Promise<void>;
  updateEmpresa: (id: string, data: Partial<Empresa>) => Promise<void>;
  deleteEmpresa: (id: string) => Promise<void>;

  // Clientes
  clientes: Cliente[];
  clientesLoading: boolean;
  addCliente: (cliente: Omit<Cliente, 'id' | 'createdAt'>) => Promise<void>;
  updateCliente: (id: string, data: Partial<Cliente>) => Promise<void>;
  deleteCliente: (id: string) => Promise<void>;
  getClientesByEmpresa: (empresaId: string) => Cliente[];

  // Proyectos
  proyectos: Proyecto[];
  addProyecto: (proyecto: Omit<Proyecto, 'id' | 'createdAt'>) => Promise<void>;
  updateProyecto: (id: string, data: Partial<Proyecto>) => Promise<void>;
  deleteProyecto: (id: string) => Promise<void>;

  facturas: Factura[];
  addFactura: (factura: Omit<Factura, 'id' | 'createdAt'>) => Promise<void>;
  updateFactura: (id: string, data: Partial<Factura>) => Promise<void>;
  deleteFactura: (id: string) => Promise<void>;
  
  recaudos: Recaudo[];
  addRecaudo: (recaudo: Omit<Recaudo, 'id' | 'createdAt'>) => Promise<void>;
  updateRecaudo: (id: string, data: Partial<Recaudo>) => Promise<void>;
  deleteRecaudo: (id: string) => Promise<void>;

  metas: Meta[];
  addMeta: (meta: Omit<Meta, 'id' | 'createdAt'>) => Promise<void>;
  updateMeta: (id: string, data: Partial<Meta>) => Promise<void>;
  deleteMeta: (id: string) => Promise<void>;

  // Proyecciones Productos
  productosProyeccion: ProductoProyeccion[];
  addProductoProyeccion: (producto: Omit<ProductoProyeccion, 'id' | 'createdAt'>) => Promise<void>;
  updateProductoProyeccion: (id: string, data: Partial<ProductoProyeccion>) => Promise<void>;
  deleteProductoProyeccion: (id: string) => Promise<void>;

  // Catálogos
  categorias: Categoria[];
  addCategoria: (nombre: string) => Promise<void>;
  updateCategoria: (id: string, nombre: string) => Promise<void>;
  deleteCategoria: (id: string) => Promise<void>;

  sectores: Sector[];
  addSector: (nombre: string) => Promise<void>;
  updateSector: (id: string, nombre: string) => Promise<void>;
  deleteSector: (id: string) => Promise<void>;

  ciudades: Ciudad[];
  addCiudad: (nombre: string) => Promise<void>;
  updateCiudad: (id: string, nombre: string) => Promise<void>;
  deleteCiudad: (id: string) => Promise<void>;

  estados: Estado[];
  addEstado: (nombre: string) => Promise<void>;
  updateEstado: (id: string, nombre: string) => Promise<void>;
  deleteEstado: (id: string) => Promise<void>;

  comerciales: Comercial[];
  addComercial: (nombre: string) => Promise<void>;
  updateComercial: (id: string, nombre: string) => Promise<void>;
  deleteComercial: (id: string) => Promise<void>;

  lineas: Linea[];
  addLinea: (nombre: string) => Promise<void>;
  updateLinea: (id: string, nombre: string) => Promise<void>;
  deleteLinea: (id: string) => Promise<void>;

  // Utils
  uploadFile: (file: File, path: string) => Promise<string>;
  deleteFile: (url: string) => Promise<void>;

  // Auth / Users
  allowedUsers: UserPermission[];
  addAllowedUser: (email: string, nombre: string, permissions: { roles: RoleSlug[], isCotizador: boolean, funcionTechLeap?: FuncionTechLeap }) => Promise<void>;
  /** Agrega a una persona al «Usuarios» de un área, con el rol de esa área y nada más. Lo hacen los líderes del área (solo en la suya) y DEV/CEO/Coordinador de Operaciones (en cualquiera). */
  addAreaUser: (area: AreaUsuariosId, email: string, nombre: string) => Promise<void>;
  /** Las marcas de líder no se editan aquí: se nombran con lideresStore.ts (features/usuarios/data/). */
  updateAllowedUser: (email: string, data: Partial<{ nombre: string, roles: RoleSlug[], isCotizador: boolean }>) => Promise<void>;
  /** Cambia la función dentro de Tech Leap de otra persona del área. Lo hace su líder o DEV/CEO/Coordinador de Operaciones (ver `esCambioSoloFuncionTechLeap` en firestore.rules). */
  setFuncionTechLeap: (email: string, funcion: FuncionTechLeap | null) => Promise<void>;
  setFuncionRedCampus: (email: string, funcion: FuncionRedCampus | null) => Promise<void>;
  removeAllowedUser: (email: string) => Promise<void>;
  canModify: boolean;
  canManageUsers: boolean;
}

const DataContext = createContext<DataContextType | undefined>(undefined);

export function DataProvider({ children }: { children: ReactNode }) {
  const { isAuthorized, canModify: canModifyFromAuth, canModifyEmpresas: canModifyEmpresasFromAuth, canManageUsers, hasRestrictedView, roles: currentUserRoles, admins, currentUser } = useAuth();
  // La colección allowed_users la puede *listar* quien gestiona usuarios (ver firestore.rules),
  // un rol de solo-vista (necesita ver la pestaña Usuarios en modo lectura) o FullService (ve el «Usuarios»
  // de su área) — los demás roles pueden leer únicamente su propio documento, vía AuthContext.
  const canListUsers = canManageUsers || hasRestrictedView || currentUserRoles.includes('fullservice');
  // Celular y función Tech Leap (allowed_users_privado): los leen quien gestiona usuarios y quien tiene el rol tech-leap.
  const puedeVerDatosPrivados = canManageUsers || currentUserRoles.includes('tech-leap') || currentUserRoles.includes('red-campus');
  const [empresas, setEmpresas] = useState<Empresa[]>([]);
  const [empresasLoading, setEmpresasLoading] = useState(true);
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [clientesLoading, setClientesLoading] = useState(true);
  const [proyectos, setProyectos] = useState<Proyecto[]>([]);
  const [facturas, setFacturas] = useState<Factura[]>([]);
  const [recaudos, setRecaudos] = useState<Recaudo[]>([]);
  const [metas, setMetas] = useState<Meta[]>([]);
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [sectores, setSectores] = useState<Sector[]>([]);
  const [ciudades, setCiudades] = useState<Ciudad[]>([]);
  const [estados, setEstados] = useState<Estado[]>([]);
  const [comerciales, setComerciales] = useState<Comercial[]>([]);
  const [lineas, setLineas] = useState<Linea[]>([]);
  const [productosProyeccion, setProductosProyeccion] = useState<ProductoProyeccion[]>([]);
  // Cuentas de allowed_users y sus datos privados; `allowedUsers` las une para que el resto de la app vea una sola lista.
  const [cuentas, setCuentas] = useState<UserPermission[]>([]);
  const [datosPrivados, setDatosPrivados] = useState<Record<string, DatosPrivadosPersona>>({});
  const allowedUsers = useMemo<UserPermission[]>(() => cuentas.map((cuenta) => {
    // Un documento creado a mano (consola de Firebase) puede venir sin `roles` o sin `email`: se completan aquí, en el único punto de
    // lectura, para que ninguna pantalla reciba una cuenta incompleta (antes `u.roles.includes` rompía toda la web).
    const u: UserPermission = { ...cuenta, email: cuenta.email || cuenta.id, roles: rolesDeDocumento(cuenta as { roles?: unknown; role?: unknown }), isCotizador: cuenta.isCotizador === true };
    const privado = datosPrivados[u.id];
    return privado ? { ...u, celular: privado.celular, funcionTechLeap: privado.funcionTechLeap ?? undefined, funcionRedCampus: privado.funcionRedCampus ?? undefined } : u;
  }), [cuentas, datosPrivados]);
  const [coleccionesCargadas, setColeccionesCargadas] = useState<Partial<Record<ColeccionDatos, boolean>>>({});

  const canModify = canModifyFromAuth;
  const canModifyEmpresas = canModifyEmpresasFromAuth;

  useEffect(() => {
    if (!isAuthorized) {
      setColeccionesCargadas({});
      setEmpresas([]);
      setEmpresasLoading(true);
      setClientes([]);
      setClientesLoading(true);
      setProyectos([]);
      setFacturas([]);
      setRecaudos([]);
      setMetas([]);
      setCategorias([]);
      setSectores([]);
      setCiudades([]);
      setEstados([]);
      setComerciales([]);
      setLineas([]);
      setProductosProyeccion([]);
      setCuentas([]);
      setDatosPrivados({});
      return;
    }

    setEmpresasLoading(true);
    setClientesLoading(true);

    // Cada colección marca su primera respuesta (o su error) como cargada: así las páginas muestran un esqueleto
    // mientras no llega, en vez de un estado vacío que parece "sin datos".
    const marcarCargada = (coleccion: ColeccionDatos) =>
      setColeccionesCargadas((prev) => (prev[coleccion] ? prev : { ...prev, [coleccion]: true }));
    const suscribir = <T extends { id: string }>(coleccion: ColeccionDatos, aplicar: (datos: T[]) => void, orden?: string) =>
      subscribeToCollection<T>(
        coleccion,
        (datos) => {
          aplicar(datos);
          marcarCargada(coleccion);
        },
        orden,
        () => marcarCargada(coleccion),
      );

    // Real-time listeners using service
    const unsubEmpresas = subscribeToCollection<Empresa>('empresas', (data) => {
      setEmpresas(data);
      setEmpresasLoading(false);
      marcarCargada('empresas');
    }, 'createdAt', () => {
      setEmpresasLoading(false);
      marcarCargada('empresas');
    });
    const unsubClientes = subscribeToCollection<Cliente>('clientes', (data) => {
      setClientes(data);
      setClientesLoading(false);
      marcarCargada('clientes');
    }, 'createdAt', () => {
      setClientesLoading(false);
      marcarCargada('clientes');
    });
    const unsubProyectos = suscribir<Proyecto>('proyectos', setProyectos, 'createdAt');
    const unsubFacturas = suscribir<Factura>('facturas', setFacturas, 'createdAt');
    const unsubRecaudos = suscribir<Recaudo>('recaudos', setRecaudos, 'createdAt');
    const unsubMetas = suscribir<Meta>('metas', setMetas, 'createdAt');

    const unsubCats = suscribir<Categoria>('categorias', setCategorias);
    const unsubSectors = suscribir<Sector>('sectores', setSectores);
    const unsubCities = suscribir<Ciudad>('ciudades', setCiudades);
    const unsubStates = suscribir<Estado>('estados', setEstados);
    const unsubComs = suscribir<Comercial>('comerciales', setComerciales);
    const unsubLines = suscribir<Linea>('lineas', setLineas);
    const unsubProds = suscribir<ProductoProyeccion>('proyecciones_productos', setProductosProyeccion);

    // Solo un Dev puede listar la colección completa (ver firestore.rules); para los
    // demás roles, intentar suscribirse solo produciría un permission-denied inútil.
    let unsubUsers = () => {};
    if (canListUsers) {
      unsubUsers = suscribir<UserPermission>('allowed_users', setCuentas);
    } else {
      setCuentas([]);
      marcarCargada('allowed_users');
    }

    let unsubPrivados = () => {};
    if (puedeVerDatosPrivados) {
      unsubPrivados = subscribeToCollection<{ id: string } & DatosPrivadosPersona>('allowed_users_privado', (datos) => {
        setDatosPrivados(Object.fromEntries(datos.map(({ id, ...resto }) => [id, resto])));
      });
    } else {
      setDatosPrivados({});
    }

    return () => {
      unsubEmpresas(); unsubClientes(); unsubProyectos(); unsubFacturas(); unsubRecaudos(); unsubMetas();
      unsubCats(); unsubSectors(); unsubCities(); unsubStates(); unsubComs(); unsubLines(); unsubProds();
      unsubUsers();
      unsubPrivados();
    };
  }, [isAuthorized, canListUsers, puedeVerDatosPrivados]);

  // CRUD Operations using service
  const addEmpresa = async (empresa: Omit<Empresa, 'id' | 'createdAt'>) => {
    if (!canModifyEmpresas) return;
    const ref = await addItem('empresas', empresa);
    crearNotificacion({
      tipo: 'empresa_registro',
      mensaje: `Se registró la Empresa "${empresa.nombre}"`,
      visibilidad: 'todos',
      creadoPor: currentUser?.email?.toLowerCase(),
      accion: { label: 'Ver Empresa', tipo: 'ver', ruta: `/empresas/${ref.id}` },
      entidad: { coleccion: 'empresas', id: ref.id },
    }).catch((err) => console.error('Error creando notificación de registro de empresa:', err));
  };

  const updateEmpresa = async (id: string, data: Partial<Empresa>) => {
    if (!canModifyEmpresas) return;
    await updateItem('empresas', id, data);
  };

  const deleteEmpresa = async (id: string) => {
    if (!canModifyEmpresas) return;
    const snap = empresas.find(e => e.id === id);
    await deleteItem('empresas', id);
    if (snap && currentUser?.email) {
      const actor = currentUser.email.toLowerCase();
      crearNotificacion({
        tipo: 'empresa_eliminacion',
        mensaje: `Se eliminó correctamente la Empresa "${snap.nombre}"`,
        visibilidad: actor,
        creadoPor: actor,
        accion: { label: 'Deshacer', tipo: 'deshacer' },
        entidad: { coleccion: 'empresas', id },
        datosRestauracion: { ...snap },
      }).catch((err) => console.error('Error creando notificación de eliminación de empresa:', err));
    }
  };

  const addCliente = async (cliente: Omit<Cliente, 'id' | 'createdAt'>) => {
    if (!canModifyEmpresas) return;
    await addItem('clientes', cliente);
    const empresaNombre = empresas.find(e => e.id === cliente.empresaId)?.nombre || 'la empresa';
    crearNotificacion({
      tipo: 'cliente_registro',
      mensaje: `Se registró un nuevo cliente para la Empresa "${empresaNombre}"`,
      visibilidad: 'todos',
      creadoPor: currentUser?.email?.toLowerCase(),
    }).catch((err) => console.error('Error creando notificación de registro de cliente:', err));
  };

  const updateCliente = async (id: string, data: Partial<Cliente>) => {
    if (!canModifyEmpresas) return;
    await updateItem('clientes', id, data);
  };

  const deleteCliente = async (id: string) => {
    if (!canModifyEmpresas) return;
    const snap = clientes.find(c => c.id === id);
    await deleteItem('clientes', id);
    if (snap && currentUser?.email) {
      const actor = currentUser.email.toLowerCase();
      crearNotificacion({
        tipo: 'cliente_eliminacion',
        mensaje: `Se eliminó correctamente el Cliente "${snap.nombre}"`,
        visibilidad: actor,
        creadoPor: actor,
        accion: { label: 'Deshacer', tipo: 'deshacer' },
        entidad: { coleccion: 'clientes', id },
        datosRestauracion: { ...snap },
      }).catch((err) => console.error('Error creando notificación de eliminación de cliente:', err));
    }
  };

  const getClientesByEmpresa = (empresaId: string) => {
    return clientes.filter(c => c.empresaId === empresaId);
  };

  const addProyecto = async (proyecto: Omit<Proyecto, 'id' | 'createdAt'>) => {
    if (!canModify) return;
    const ref = await addItem('proyectos', proyecto);
    const empresaNombre = empresas.find(e => e.id === proyecto.empresaId)?.nombre || 'la empresa';
    crearNotificacion({
      tipo: 'proyecto_registro',
      mensaje: `Se registró el Proyecto "${proyecto.nombre}" para la Empresa "${empresaNombre}"`,
      visibilidad: 'todos',
      creadoPor: currentUser?.email?.toLowerCase(),
      accion: { label: 'Ver Proyecto', tipo: 'ver', ruta: `/fullservice/proyectos/${ref.id}/seguimiento` },
      entidad: { coleccion: 'proyectos', id: ref.id },
    }).catch((err) => console.error('Error creando notificación de registro de proyecto:', err));
  };

  const updateProyecto = async (id: string, data: Partial<Proyecto>) => {
    if (!canModify) return;
    await setItem('proyectos', id, data);
  };

  const deleteProyecto = async (id: string) => {
    if (!canModify) return;
    const snap = proyectos.find(p => p.id === id);
    await deleteItem('proyectos', id);
    if (snap && currentUser?.email) {
      const actor = currentUser.email.toLowerCase();
      crearNotificacion({
        tipo: 'proyecto_eliminacion',
        mensaje: `Se eliminó correctamente el Proyecto "${snap.nombre}"`,
        visibilidad: actor,
        creadoPor: actor,
        accion: { label: 'Deshacer', tipo: 'deshacer' },
        entidad: { coleccion: 'proyectos', id },
        datosRestauracion: { ...snap },
      }).catch((err) => console.error('Error creando notificación de eliminación de proyecto:', err));
    }
  };

  const addFactura = async (factura: Omit<Factura, 'id' | 'createdAt'>) => {
    if (!canModify) return;
    await addItem('facturas', factura);
    crearNotificacion({
      tipo: 'factura_registro',
      mensaje: `Se registró una Nueva Factura con Número "${factura.numeroFactura}" para la Empresa "${factura.empresaNombre}"`,
      visibilidad: 'todos',
      creadoPor: currentUser?.email?.toLowerCase(),
      accion: { label: 'Ver Factura', tipo: 'ver', ruta: '/fullservice/facturacion' },
    }).catch((err) => console.error('Error creando notificación de registro de factura:', err));
  };

  const updateFactura = async (id: string, data: Partial<Factura>) => {
    if (!canModify) return;
    await updateItem('facturas', id, data);
  };

  const deleteFactura = async (id: string) => {
    if (!canModify) return;
    const snap = facturas.find(f => f.id === id);
    await deleteItem('facturas', id);
    if (snap && currentUser?.email) {
      const actor = currentUser.email.toLowerCase();
      crearNotificacion({
        tipo: 'factura_eliminacion',
        mensaje: `Se eliminó correctamente la factura "${snap.numeroFactura}"`,
        visibilidad: actor,
        creadoPor: actor,
        accion: { label: 'Deshacer', tipo: 'deshacer' },
        entidad: { coleccion: 'facturas', id },
        datosRestauracion: { ...snap },
      }).catch((err) => console.error('Error creando notificación de eliminación de factura:', err));
    }
  };

  const addRecaudo = async (recaudo: Omit<Recaudo, 'id' | 'createdAt'>) => {
    if (!canModify) return;
    await addItem('recaudos', recaudo);
  };

  const updateRecaudo = async (id: string, data: Partial<Recaudo>) => {
    if (!canModify) return;
    await updateItem('recaudos', id, data);
  };

  const deleteRecaudo = async (id: string) => {
    if (!canModify) return;
    await deleteItem('recaudos', id);
  };

  const addMeta = async (meta: Omit<Meta, 'id' | 'createdAt'>) => {
    if (!canModify) return;
    await addItem('metas', meta);
  };

  const updateMeta = async (id: string, data: Partial<Meta>) => {
    if (!canModify) return;
    await updateItem('metas', id, data);
  };

  const deleteMeta = async (id: string) => {
    if (!canModify) return;
    await deleteItem('metas', id);
  };

  const addProductoProyeccion = async (producto: Omit<ProductoProyeccion, 'id' | 'createdAt'>) => {
    if (!canModify) return;
    await addItem('proyecciones_productos', producto);
  };

  const updateProductoProyeccion = async (id: string, data: Partial<ProductoProyeccion>) => {
    if (!canModify) return;
    await setItem('proyecciones_productos', id, data);
  };

  const deleteProductoProyeccion = async (id: string) => {
    if (!canModify) return;
    await deleteItem('proyecciones_productos', id);
  };

  // Catalog operations
  const addCategoria = async (nombre: string) => { if (!canModify) return; await addItem('categorias', { nombre }); };
  const updateCategoria = async (id: string, nombre: string) => { if (!canModify) return; await updateItem('categorias', id, { nombre }); };
  const deleteCategoria = async (id: string) => { if (!canModify) return; await deleteItem('categorias', id); };

  const addSector = async (nombre: string) => { if (!canModifyEmpresas) return; await addItem('sectores', { nombre }); };
  const updateSector = async (id: string, nombre: string) => { if (!canModifyEmpresas) return; await updateItem('sectores', id, { nombre }); };
  const deleteSector = async (id: string) => { if (!canModifyEmpresas) return; await deleteItem('sectores', id); };

  const addCiudad = async (nombre: string) => { if (!canModifyEmpresas) return; await addItem('ciudades', { nombre }); };
  const updateCiudad = async (id: string, nombre: string) => { if (!canModifyEmpresas) return; await updateItem('ciudades', id, { nombre }); };
  const deleteCiudad = async (id: string) => { if (!canModifyEmpresas) return; await deleteItem('ciudades', id); };

  const addEstado = async (nombre: string) => { if (!canModify) return; await addItem('estados', { nombre }); };
  const updateEstado = async (id: string, nombre: string) => { if (!canModify) return; await updateItem('estados', id, { nombre }); };
  const deleteEstado = async (id: string) => { if (!canModify) return; await deleteItem('estados', id); };

  const addComercial = async (nombre: string) => { if (!canModify) return; await addItem('comerciales', { nombre }); };
  const updateComercial = async (id: string, nombre: string) => { if (!canModify) return; await updateItem('comerciales', id, { nombre }); };
  const deleteComercial = async (id: string) => { if (!canModify) return; await deleteItem('comerciales', id); };

  const addLinea = async (nombre: string) => { if (!canModify) return; await addItem('lineas', { nombre }); };
  const updateLinea = async (id: string, nombre: string) => { if (!canModify) return; await updateItem('lineas', id, { nombre }); };
  const deleteLinea = async (id: string) => { if (!canModify) return; await deleteItem('lineas', id); };

  const uploadFile = async (file: File, path: string): Promise<string> => {
    const storageRef = ref(storage, path);
    const snapshot = await uploadBytes(storageRef, file);
    return await getDownloadURL(snapshot.ref);
  };

  const deleteFile = async (url: string): Promise<void> => {
    await deleteObject(ref(storage, url));
  };

  // No crea ninguna cuenta de Firebase Auth: solo autoriza el correo en Firestore.
  // La cuenta se crea sola la primera vez que esa persona entra con Google/Microsoft
  // (login manual con contraseña fue eliminado del sistema).
  // Un Coordinador de Operaciones "puro" no puede tocar a ningún usuario con rol CEO — esto es
  // defensa en profundidad (UI); la barrera real está en firestore.rules.
  const assertCanEditTarget = (email: string) => {
    const target = allowedUsers.find(u => u.id === email.toLowerCase().trim());
    if (target && !canEditUser(currentUserRoles, target.roles)) {
      throw new Error('No autorizado: no puedes editar a un usuario con rol CEO.');
    }
  };

  const miCorreo = () => (currentUser?.email ?? '').toLowerCase();

  /**
   * Guarda la función de alguien en allowed_users_privado. `email` solo se envía si el documento todavía no existe (las reglas lo exigen al
   * crearlo): si ya existe y no lo traía (lo creó Orbit solo con el celular), enviarlo cuenta como un cambio de campo no permitido y el
   * servidor responde «Missing or insufficient permissions», aunque quien guarda sí pueda asignar funciones.
   */
  const guardarFuncionPrivada = (email: string, campos: object) => {
    const id = email.toLowerCase().trim();
    return setItem("allowed_users_privado", id, id in datosPrivados ? campos : { email: id, ...campos });
  };

  const addAllowedUser = async (email: string, nombre: string, permissions: { roles: RoleSlug[], isCotizador: boolean, funcionTechLeap?: FuncionTechLeap }) => {
    if (!canManageUsers) throw new Error('No autorizado: se requiere un rol de gestión de usuarios.');
    if (!canEditUser(currentUserRoles, permissions.roles)) {
      throw new Error('No autorizado: no puedes asignar el rol CEO.');
    }
    const normalized = email.toLowerCase().trim();
    const { funcionTechLeap, ...cuenta } = permissions;
    await setItem("allowed_users", normalized, { email: normalized, nombre: nombre.trim(), ...cuenta, createdAt: Timestamp.now(), asignadoPor: miCorreo() });
    // La función Tech Leap vive en allowed_users_privado (ver firestore.rules).
    if (funcionTechLeap !== undefined) {
      await guardarFuncionPrivada(normalized, { funcionTechLeap });
    }
  };

  const addAreaUser = async (area: AreaUsuariosId, email: string, nombre: string) => {
    if (!puedeAdministrarUsuariosDeArea(currentUserRoles, admins, area)) {
      throw new Error('No autorizado: solo un líder del área puede agregar personas a su «Usuarios».');
    }
    const normalized = email.toLowerCase().trim();
    // El documento se escribe con `merge`: sobre una cuenta que ya existe cambiaría sus datos. Se rechaza antes de escribir.
    if (cuentas.some((u) => u.id === normalized)) {
      throw new Error('Esa persona ya tiene acceso al CRM. Si necesita otro rol, pídele a un DEV, CEO o Coordinador de Operaciones que lo cambie.');
    }
    const definicion = AREAS_USUARIOS.find((a) => a.id === area)!;
    await setItem("allowed_users", normalized, {
      email: normalized, nombre: nombre.trim(), roles: [definicion.rol], isCotizador: false, createdAt: Timestamp.now(), asignadoPor: miCorreo(),
    });
  };

  const isEditingSelf = (email: string) => currentUser?.email?.toLowerCase() === email.toLowerCase().trim();

  const updateAllowedUser = async (email: string, data: Partial<{ nombre: string, roles: RoleSlug[], isCotizador: boolean }>) => {
    if (!canManageUsers) throw new Error('No autorizado: se requiere un rol de gestión de usuarios.');
    assertCanEditTarget(email);
    if (data.roles) {
      if (!canEditUser(currentUserRoles, data.roles)) {
        throw new Error('No autorizado: no puedes asignar el rol CEO.');
      }
      // Evita quedar bloqueado por accidente: si te quitas a ti mismo el único rol que te
      // deja gestionar usuarios, nadie desde tu sesión puede deshacerlo — debe hacerlo otro
      // administrador. Ver AUDITORIA: incidente real donde esto pasó sin aviso.
      if (isEditingSelf(email) && !canManageUsersFromRoles(data.roles)) {
        throw new Error('No puedes quitarte a ti mismo tu rol de gestión de usuarios. Pídele a otro DEV, CEO o Coordinador de Operaciones que lo haga.');
      }
    }
    await updateItem("allowed_users", email, data);
  };

  const setFuncionTechLeap = async (email: string, funcion: FuncionTechLeap | null) => {
    if (!puedeAdministrarUsuariosDeArea(currentUserRoles, admins, 'tech-leap')) {
      throw new Error('No autorizado: solo un líder de Tech Leap puede cambiar la función de alguien del área.');
    }
    // Nadie se cambia a sí mismo la función (las reglas lo cierran a los líderes); quien gestiona usuarios sí puede.
    if (isEditingSelf(email) && !canManageUsers) throw new Error('No puedes cambiar tu propia función. Pídeselo a otro líder.');
    assertCanEditTarget(email);
    // Se escribe con `merge` (el documento privado puede no existir todavía). Lo permiten firestore.rules a quien gestiona usuarios
    // o al líder de Tech Leap, solo para quien tiene el rol tech-leap.
    await guardarFuncionPrivada(email, { funcionTechLeap: funcion });
  };

  const setFuncionRedCampus = async (email: string, funcion: FuncionRedCampus | null) => {
    if (!puedeAdministrarUsuariosDeArea(currentUserRoles, admins, 'red-campus')) {
      throw new Error('No autorizado: solo un líder de Red Campus puede cambiar la función de alguien del área.');
    }
    // Nadie se cambia a sí mismo la función; quien gestiona usuarios sí puede (igual que en Tech Leap).
    if (isEditingSelf(email) && !canManageUsers) throw new Error('No puedes cambiar tu propia función. Pídeselo a otro líder.');
    assertCanEditTarget(email);
    await guardarFuncionPrivada(email, { funcionRedCampus: funcion });
  };

  const removeAllowedUser = async (email: string) => {
    if (!canManageUsers) throw new Error('No autorizado: se requiere un rol de gestión de usuarios.');
    if (isEditingSelf(email)) {
      throw new Error('No puedes revocar tu propio acceso. Pídele a otro DEV, CEO o Coordinador de Operaciones que lo haga.');
    }
    assertCanEditTarget(email);
    await deleteItem("allowed_users", email);
    // Sus datos privados (celular y función) también se borran: no deben quedar huérfanos.
    await deleteItem("allowed_users_privado", email.toLowerCase().trim());
  };

  return (
    <DataContext.Provider value={{
      estaCargada: (coleccion) => !!coleccionesCargadas[coleccion],
      empresas, empresasLoading, addEmpresa, updateEmpresa, deleteEmpresa,
      clientes, clientesLoading, addCliente, updateCliente, deleteCliente, getClientesByEmpresa,
      proyectos, addProyecto, updateProyecto, deleteProyecto,
      facturas, addFactura, updateFactura, deleteFactura,
      recaudos, addRecaudo, updateRecaudo, deleteRecaudo,
      metas, addMeta, updateMeta, deleteMeta,
      categorias, addCategoria, updateCategoria, deleteCategoria,
      sectores, addSector, updateSector, deleteSector,
      ciudades, addCiudad, updateCiudad, deleteCiudad,
      estados, addEstado, updateEstado, deleteEstado,
      comerciales, addComercial, updateComercial, deleteComercial,
      lineas, addLinea, updateLinea, deleteLinea,
      productosProyeccion, addProductoProyeccion, updateProductoProyeccion, deleteProductoProyeccion,
      uploadFile, deleteFile,
      allowedUsers, addAllowedUser, addAreaUser, updateAllowedUser, setFuncionTechLeap, setFuncionRedCampus, removeAllowedUser,
      canModify, canManageUsers
    }}>
      {children}
    </DataContext.Provider>
  );
}

export function useData() {
  const context = useContext(DataContext);
  if (context === undefined) {
    throw new Error('useData must be used within a DataProvider');
  }
  return context;
}

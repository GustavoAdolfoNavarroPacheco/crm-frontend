// Datos de navegación de la barra lateral: qué ítems existen, a qué ruta llevan y cómo se agrupan por rol/área.
// El componente (AppSidebar.tsx) decide cuáles mostrar según los permisos de la persona.

import { Building2, FolderKanban, Receipt, Wallet, BarChart3, Users, MessageSquare, LayoutDashboard, GraduationCap, CalendarDays, Contact, UserCog, Repeat, MessageCircle, LucideIcon, Handshake, Wrench, UserSearch, IdCard, UserCheck, ListChecks, BookOpen, Library, FileText } from 'lucide-react';
import { RoleSlug } from '@/lib/permissions';
import { CHATBOT_FULLSERVICE_HABILITADO } from '@/features/chatbot/habilitado';

export interface NavItem {
  key: string;
  title: string;
  url: string;
  icon: LucideIcon;
}

export const direccionItem: NavItem = { key: 'dashboard-direccion', title: 'Dirección', url: '/direccion', icon: LayoutDashboard };
export const empresasItem: NavItem = { key: 'empresas', title: 'Empresas', url: '/empresas', icon: Building2 };
export const clientesItem: NavItem = { key: 'clientes', title: 'Clientes', url: '/clientes', icon: Users };
// Orbit (features/orbit): el asistente de IA general. Un solo apartado para todas las áreas: cada persona consulta lo de las suyas.
export const orbitItem: NavItem = { key: 'orbit', title: 'Orbit | Chatbot', url: '/orbit', icon: MessageSquare };

// Guía: agregada arriba de Dashboard a propósito, para la ronda de demos a otras áreas — mismo
// criterio que hubuxGuiaItem más abajo.
const iaAcademyGuiaItem: NavItem = { key: 'guia-ia-academy', title: 'Guía', url: '/ia-academy/guia', icon: BookOpen };
const iaAcademyDashboardItem: NavItem = { key: 'dashboard-ia-academy', title: 'Dashboard', url: '/ia-academy', icon: LayoutDashboard };
const iaAcademyFormacionesItem: NavItem = { key: 'formaciones-ia-academy', title: 'Formaciones', url: '/ia-academy/formaciones', icon: GraduationCap };
const iaAcademyOportunidadesItem: NavItem = { key: 'oportunidades-ia-academy', title: 'Oportunidades', url: '/ia-academy/oportunidades', icon: Handshake };
const iaAcademyHerramientasItem: NavItem = { key: 'herramientas-ia', title: 'Herramientas IA', url: '/ia-academy/herramientas-ia', icon: Wrench };
const iaAcademyCalendarioItem: NavItem = { key: 'calendario-ia-academy', title: 'Calendario', url: '/ia-academy/calendario', icon: CalendarDays };
const iaAcademyEstudiantesItem: NavItem = { key: 'estudiantes-ia-academy', title: 'Estudiantes', url: '/ia-academy/estudiantes', icon: Contact };
const iaAcademySolicitudesItem: NavItem = { key: 'solicitudes-ia-academy', title: 'Solicitudes', url: '/ia-academy/solicitudes', icon: MessageCircle };
export const iaAcademyPermisosItem = { key: 'config-permisos', title: 'Permisos', url: '/ia-academy/permisos' };
const iaAcademyUsuariosItem: NavItem = { key: 'usuarios-ia-academy', title: 'Usuarios', url: '/ia-academy/usuarios', icon: UserCog };

// Tech Leap (Empleabilidad): ya tiene 2 páginas (Dashboard, Oportunidades), así que — igual
// que FullService e IA Academy — se muestra como desplegable "Tech Leap ▾" dentro de "Áreas"
// para quien supervisa (DEV/CEO/Coordinador de Operaciones). Esta es la 3ª vez que se duplica
// este mismo bloque de acordeón (ver el de FullService y el de IA Academy más abajo en el
// JSX) — con un patrón repetido 3 veces, lo correcto sería extraer un componente
// `AreaAccordionGroup` compartido; se deja duplicado por ahora para no tocar los dos bloques
// ya en producción en el mismo cambio que agrega Oportunidades, pero queda marcado como deuda
// técnica a resolver en un paso aparte, de bajo riesgo.
// Guía: agregada arriba de Dashboard a propósito, para la ronda de demos a otras áreas — mismo
// criterio que hubuxGuiaItem más abajo.
const techLeapGuiaItem: NavItem = { key: 'guia-tech-leap', title: 'Guía', url: '/tech-leap/guia', icon: BookOpen };
const techLeapDashboardItem: NavItem = { key: 'dashboard-tech-leap', title: 'Dashboard', url: '/tech-leap', icon: LayoutDashboard };
const techLeapOportunidadesItem: NavItem = { key: 'oportunidades-tech-leap', title: 'Oportunidades', url: '/tech-leap/oportunidades', icon: Handshake };
const techLeapVacantesItem: NavItem = { key: 'vacantes-tech-leap', title: 'Vacantes', url: '/tech-leap/vacantes', icon: UserSearch };
const techLeapCandidatosItem: NavItem = { key: 'candidatos-tech-leap', title: 'Candidatos', url: '/tech-leap/candidatos', icon: IdCard };
const techLeapVinculacionesItem: NavItem = { key: 'vinculaciones-tech-leap', title: 'Vinculaciones', url: '/tech-leap/vinculaciones', icon: UserCheck };
const techLeapReportesItem: NavItem = { key: 'reportes-tech-leap', title: 'Reportes', url: '/tech-leap/reportes', icon: BarChart3 };
const techLeapTareasItem: NavItem = { key: 'tareas-tech-leap', title: 'Tareas', url: '/tech-leap/tareas', icon: ListChecks };
const techLeapUsuariosItem: NavItem = { key: 'usuarios-tech-leap', title: 'Usuarios', url: '/tech-leap/usuarios', icon: UserCog };
const techLeapAdminItems: NavItem[] = [techLeapGuiaItem, techLeapDashboardItem, techLeapOportunidadesItem, techLeapVacantesItem, techLeapCandidatosItem, techLeapVinculacionesItem, techLeapTareasItem, techLeapReportesItem];
// Set completo para quien SUPERVISA el área (DEV/CEO/Coordinador de Operaciones) — a diferencia
// de techLeapAdminItems (la propia sección de área del rol 'tech-leap', sin Usuarios: ese
// apartado está restringido por correo y para el rol se resuelve aparte, dentro de
// Configuración — ver canSeeUsuariosTechLeap), un supervisor siempre ve Usuarios también, igual
// que iaAcademyAdminItems incluye iaAcademyUsuariosItem.
export const techLeapSupervisorItems: NavItem[] = [...techLeapAdminItems, techLeapUsuariosItem];

// Hubux (Comercial · espacios del ecosistema): 4ª duplicación del mismo bloque de acordeón (ver
// la nota de Tech Leap arriba) — Facturación, Reportes y Dashboard se van agregando a este mismo
// array en iteraciones siguientes, sin tocar de nuevo la estructura del acordeón.
// Guía: agregada arriba de Dashboard a propósito, para la ronda de demos a otras áreas — es lo
// primero que alguien nuevo en Hubux debería leer, no un apartado más a descubrir después.
const hubuxGuiaItem: NavItem = { key: 'guia-hubux', title: 'Guía', url: '/hubux/guia', icon: BookOpen };
const hubuxDashboardItem: NavItem = { key: 'dashboard-hubux', title: 'Dashboard', url: '/hubux', icon: LayoutDashboard };
const hubuxOportunidadesItem: NavItem = { key: 'oportunidades-hubux', title: 'Oportunidades', url: '/hubux/oportunidades', icon: Handshake };
const hubuxAgendamientoItem: NavItem = { key: 'agendamiento-hubux', title: 'Agendamiento', url: '/hubux/agendamiento', icon: CalendarDays };
// NO tiene relación con la Facturación de FullService (colección Firestore "facturas", bot de
// backend): esta es propia de Hubux, vista sobre hubux_oportunidades — ver FacturacionHubuxPage.tsx.
const hubuxFacturacionItem: NavItem = { key: 'facturacion-hubux', title: 'Facturación', url: '/hubux/facturacion', icon: Receipt };
const hubuxReportesItem: NavItem = { key: 'reportes-hubux', title: 'Reportes', url: '/hubux/reportes', icon: BarChart3 };
const hubuxAdminItems: NavItem[] = [hubuxGuiaItem, hubuxDashboardItem, hubuxOportunidadesItem, hubuxAgendamientoItem, hubuxFacturacionItem, hubuxReportesItem];
const hubuxUsuariosItem: NavItem = { key: 'usuarios-hubux', title: 'Usuarios', url: '/hubux/usuarios', icon: UserCog };
// Igual que techLeapSupervisorItems: quien supervisa ve también «Usuarios»; el propio rol lo resuelve aparte, dentro de Configuración.
export const hubuxSupervisorItems: NavItem[] = [...hubuxAdminItems, hubuxUsuariosItem];

// Red Campus (alianzas estratégicas): mismo bloque de acordeón que Hubux. La Guía va primero, como en las demás áreas.
const redCampusGuiaItem: NavItem = { key: 'guia-red-campus', title: 'Guía', url: '/red-campus/guia', icon: BookOpen };
const redCampusDashboardItem: NavItem = { key: 'dashboard-red-campus', title: 'Dashboard', url: '/red-campus', icon: LayoutDashboard };
const redCampusAliadosItem: NavItem = { key: 'aliados-red-campus', title: 'Aliados', url: '/red-campus/aliados', icon: Building2 };
const redCampusOportunidadesItem: NavItem = { key: 'oportunidades-red-campus', title: 'Oportunidades', url: '/red-campus/oportunidades', icon: Handshake };
const redCampusCompromisosItem: NavItem = { key: 'compromisos-red-campus', title: 'Compromisos', url: '/red-campus/compromisos', icon: ListChecks };
const redCampusProyectosItem: NavItem = { key: 'proyectos-red-campus', title: 'Proyectos y convenios', url: '/red-campus/proyectos', icon: FolderKanban };
const redCampusDocumentosItem: NavItem = { key: 'documentos-red-campus', title: 'Documentos', url: '/red-campus/documentos', icon: FileText };
const redCampusFinanzasItem: NavItem = { key: 'finanzas-red-campus', title: 'Finanzas', url: '/red-campus/finanzas', icon: Wallet };
const redCampusReasignacionItem: NavItem = { key: 'reasignacion-red-campus', title: 'Reasignación', url: '/red-campus/reasignacion', icon: Repeat };
const redCampusAdminItems: NavItem[] = [redCampusGuiaItem, redCampusDashboardItem, redCampusAliadosItem, redCampusOportunidadesItem, redCampusCompromisosItem, redCampusProyectosItem, redCampusDocumentosItem, redCampusFinanzasItem, redCampusReasignacionItem];
const redCampusUsuariosItem: NavItem = { key: 'usuarios-red-campus', title: 'Usuarios', url: '/red-campus/usuarios', icon: UserCog };
// Igual que Hubux: quien supervisa ve también «Usuarios»; el propio rol lo resuelve dentro de Configuración.
export const redCampusSupervisorItems: NavItem[] = [...redCampusAdminItems, redCampusUsuariosItem];

// Ítems del desplegable "IA Academy ▾" dentro de "Áreas", visible solo para quien supervisa el
// área sin ser ellos mismos el rol ia-academy (DEV/CEO/Coordinador de Operaciones) — mismo set
// que ve el propio rol ia-academy en su sección de área (más Usuarios, que para ellos siempre
// está incluido: no aplica la restricción por correo que sí aplica a los trainers del rol).
export const iaAcademyAdminItems = [
  iaAcademyGuiaItem,
  iaAcademyDashboardItem,
  iaAcademyFormacionesItem,
  iaAcademyCalendarioItem,
  iaAcademyEstudiantesItem,
  iaAcademySolicitudesItem,
  iaAcademyOportunidadesItem,
  iaAcademyHerramientasItem,
  iaAcademyPermisosItem,
  iaAcademyUsuariosItem,
];

// Ítems exclusivos de cada rol de área, mostrados bajo su propia sección en la barra lateral.
// FullService no está aquí porque sus ítems dependen de isCotizador (se calculan en el
// componente, ver fullServiceOwnItems) — solo los roles con un set 100% estático van acá.
export const areaSpecificItemsByRole: Partial<Record<RoleSlug, NavItem[]>> = {
  'ia-academy': [
    iaAcademyGuiaItem,
    iaAcademyDashboardItem,
    iaAcademyFormacionesItem,
    iaAcademyCalendarioItem,
    iaAcademyEstudiantesItem,
    iaAcademySolicitudesItem,
    iaAcademyOportunidadesItem,
      iaAcademyHerramientasItem,
  ],
  'tech-leap': techLeapAdminItems,
  hubux: hubuxAdminItems,
  'red-campus': redCampusAdminItems,
};

// Módulos propios del rol FullService (sin Clientes: ahora vive en "Apartados Generales",
// común a todos los roles). Se agrupan bajo "FullService ▾" dentro de "Áreas" para quienes
// supervisan (DEV/CEO/Coordinador de Operaciones), o aplanados bajo su propia sección
// "FullService" para el rol fullservice mismo.
/** Dashboards cuya ruta es la raíz de su área ("/fullservice", "/tech-leap", "/ia-academy"): su
 * NavLink lleva `end` para que React Router no los marque como página actual (aria-current) en
 * las demás rutas del área, que empiezan igual. */
export const RUTAS_RAIZ_DE_AREA = new Set(['/fullservice', '/tech-leap', '/ia-academy', '/hubux', '/red-campus']);

/** ChatBot de FullService. Solo forma parte del menú si el módulo está habilitado (ver features/chatbot/habilitado.ts). */
const chatbotFullServiceItem: NavItem = { key: 'chatbot', title: 'ChatBot', url: '/fullservice/chatbot', icon: MessageSquare };

export const fullServiceMainItems: NavItem[] = [
  { key: 'dashboard-fullservice', title: 'Dashboard', url: '/fullservice', icon: LayoutDashboard },
  { key: 'proyectos', title: 'Proyectos', url: '/fullservice/proyectos', icon: FolderKanban },
  { key: 'facturacion', title: 'Facturación', url: '/fullservice/facturacion', icon: Receipt },
  { key: 'cartera', title: 'Cartera', url: '/fullservice/cartera', icon: Wallet },
  { key: 'proyeccion', title: 'Proyección', url: '/fullservice/proyeccion', icon: BarChart3 },
  ...(CHATBOT_FULLSERVICE_HABILITADO ? [chatbotFullServiceItem] : []),
];

// Catálogos y metas propios de FullService: un único apartado con un switch arriba (Categorías,
// Comerciales, Líneas y Metas; ver CatalogosYMetasFullServicePage). Para quien supervisa (DEV/CEO/
// Coordinador de Operaciones) va al final del desplegable "FullService ▾". Para el propio rol
// fullservice (su vista, sin supervisión admin) vive dentro de "Configuración ▾" en vez de
// aplanado en su sección de área — ver filteredConfiguracionItems e isConfiguracionRoute en
// AppSidebar, y fullServiceOwnItems, que ya NO lo incluye.
export const fullServiceCatalogoItems: NavItem[] = [
  { key: 'config-catalogos', title: 'Catálogos y metas', url: '/fullservice/catalogos', icon: Library },
];

const metricasEmpresasItem = { key: 'metricas-empresas', title: 'Empresas', url: '/metricas/empresas' };

// Métrica de Empresas: la única que vive en "Métricas Generales", igual para todos los roles
// (incluidos DEV/CEO/Coordinador de Operaciones) — el resto de métricas de FullService
// (Proyectos, Facturación, Comercial) son propias de esa área, no generales.
export const metricasGeneralesItem: NavItem = { ...metricasEmpresasItem, icon: BarChart3 };

// Métricas exclusivas de FullService (todo menos Empresas). Para DEV/CEO/Coordinador de
// Operaciones se anidan, aplanadas con prefijo "Métricas ·", dentro del desplegable
// "FullService ▾" (dentro de "Áreas") — eso NO cambia. Para el propio rol fullservice van en
// su propio desplegable anidado "Métricas ▾" (ver fullServiceOwnMetricasItems), donde el
// prefijo sería redundante.
export const fullServiceMetricasItemsLabeled: NavItem[] = [
  { key: 'metricas-proyectos', title: 'Métricas · Proyectos', url: '/fullservice/metricas/proyectos', icon: BarChart3 },
  { key: 'metricas-cartera', title: 'Métricas · Facturación', url: '/fullservice/metricas/cartera', icon: BarChart3 },
  { key: 'metricas-comercial', title: 'Métricas · Comercial', url: '/fullservice/metricas/comercial', icon: BarChart3 },
];

export const fullServiceOwnMetricasItems: NavItem[] = [
  { key: 'metricas-proyectos', title: 'Proyectos', url: '/fullservice/metricas/proyectos', icon: BarChart3 },
  { key: 'metricas-cartera', title: 'Facturación', url: '/fullservice/metricas/cartera', icon: BarChart3 },
  { key: 'metricas-comercial', title: 'Comercial', url: '/fullservice/metricas/comercial', icon: BarChart3 },
];

/** «Usuarios» de FullService. Para quien supervisa va dentro de «FullService ▾»; el propio rol lo ve en Configuración. */
export const fullServiceUsuariosItem: NavItem = { key: 'usuarios-fullservice', title: 'Usuarios', url: '/fullservice/usuarios', icon: UserCog };

/** Rutas de los cuatro «Usuarios» de área: se tratan como parte de Configuración para quien no supervisa. */
export const USUARIOS_AREA_URLS = [iaAcademyUsuariosItem.url, techLeapUsuariosItem.url, fullServiceUsuariosItem.url, hubuxUsuariosItem.url, redCampusUsuariosItem.url];

export const FULL_SERVICE_METRICAS_URLS = fullServiceMetricasItemsLabeled.map((i) => i.url);
// Rutas de los catálogos de FullService, para reconocerlas como ruta de Configuración cuando
// corresponda (ver isConfiguracionRoute) sin importar cómo se filtren luego por rol.
export const FULL_SERVICE_CATALOGO_URLS = fullServiceCatalogoItems.map((i) => i.url);

export const configuracionItems = [
  { key: 'config-sectores', title: 'Sectores', url: '/configuracion/sectores' },
  // Categorías/Comerciales/Líneas/Metas: solo se filtran adentro para la vista propia de
  // fullservice (ver filteredConfiguracionItems) — para DEV/CEO/Coordinador de Operaciones se
  // excluyen aquí, porque ya están en el desplegable "FullService ▾" y no deben duplicarse.
  ...fullServiceCatalogoItems,
  iaAcademyPermisosItem,
  iaAcademyUsuariosItem,
  techLeapUsuariosItem,
  fullServiceUsuariosItem,
  hubuxUsuariosItem,
  redCampusUsuariosItem,
  { key: 'config-usuarios', title: 'Usuarios', url: '/configuracion/usuarios' },
];

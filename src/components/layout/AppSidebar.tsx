import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  Building2,
  FolderKanban,
  Receipt,
  Wallet,
  BarChart3,
  Settings,
  LogOut,
  Users,
  ChevronRight,
  MessageSquare,
  LayoutDashboard,
  GraduationCap,
  CalendarDays,
  Contact,
  UserCog,
  MessageCircle,
  LucideIcon,
  Handshake,
  Wrench,
  Briefcase,
  UserSearch,
  IdCard,
  UserCheck,
  ListChecks,
} from 'lucide-react';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from '@/components/ui/sidebar';
import { cn } from '@/lib/utils';
import { useAuth } from '@/contexts/AuthContext';
import { useData } from '@/contexts/DataContext';
import { useSmoothScroll } from '@/hooks/useSmoothScroll';
import { ROLE_LABELS, RoleSlug, isIaAcademyUsuariosAdmin, isTechLeapUsuariosAdmin } from '@/lib/permissions';

interface NavItem {
  key: string;
  title: string;
  url: string;
  icon: LucideIcon;
}

const empresasItem: NavItem = { key: 'empresas', title: 'Empresas', url: '/empresas', icon: Building2 };
const clientesItem: NavItem = { key: 'clientes', title: 'Clientes', url: '/clientes', icon: Users };

const iaAcademyDashboardItem: NavItem = { key: 'dashboard-ia-academy', title: 'Dashboard', url: '/ia-academy', icon: LayoutDashboard };
const iaAcademyFormacionesItem: NavItem = { key: 'formaciones-ia-academy', title: 'Formaciones', url: '/ia-academy/formaciones', icon: GraduationCap };
const iaAcademyOportunidadesItem: NavItem = { key: 'oportunidades-ia-academy', title: 'Oportunidades', url: '/ia-academy/oportunidades', icon: Handshake };
const iaAcademyHerramientasItem: NavItem = { key: 'herramientas-ia', title: 'Herramientas IA', url: '/ia-academy/herramientas-ia', icon: Wrench };
const iaAcademyCalendarioItem: NavItem = { key: 'calendario-ia-academy', title: 'Calendario', url: '/ia-academy/calendario', icon: CalendarDays };
const iaAcademyEstudiantesItem: NavItem = { key: 'estudiantes-ia-academy', title: 'Estudiantes', url: '/ia-academy/estudiantes', icon: Contact };
const iaAcademySolicitudesItem: NavItem = { key: 'solicitudes-ia-academy', title: 'Solicitudes', url: '/ia-academy/solicitudes', icon: MessageCircle };
const iaAcademyPermisosItem = { key: 'config-permisos', title: 'Permisos', url: '/ia-academy/permisos' };
const iaAcademyUsuariosItem: NavItem = { key: 'usuarios-ia-academy', title: 'Usuarios', url: '/ia-academy/usuarios', icon: UserCog };

// Tech Leap (Empleabilidad): ya tiene 2 páginas (Dashboard, Oportunidades), así que — igual
// que FullService e IA Academy — se muestra como desplegable "Tech Leap ▾" dentro de "Áreas"
// para quien supervisa (DEV/CEO/Coordinador de Operaciones). Esta es la 3ª vez que se duplica
// este mismo bloque de acordeón (ver el de FullService y el de IA Academy más abajo en el
// JSX) — con un patrón repetido 3 veces, lo correcto sería extraer un componente
// `AreaAccordionGroup` compartido; se deja duplicado por ahora para no tocar los dos bloques
// ya en producción en el mismo cambio que agrega Oportunidades, pero queda marcado como deuda
// técnica a resolver en un paso aparte, de bajo riesgo.
const techLeapDashboardItem: NavItem = { key: 'dashboard-tech-leap', title: 'Dashboard', url: '/tech-leap', icon: LayoutDashboard };
const techLeapOportunidadesItem: NavItem = { key: 'oportunidades-tech-leap', title: 'Oportunidades', url: '/tech-leap/oportunidades', icon: Handshake };
const techLeapVacantesItem: NavItem = { key: 'vacantes-tech-leap', title: 'Vacantes', url: '/tech-leap/vacantes', icon: UserSearch };
const techLeapCandidatosItem: NavItem = { key: 'candidatos-tech-leap', title: 'Candidatos', url: '/tech-leap/candidatos', icon: IdCard };
const techLeapVinculacionesItem: NavItem = { key: 'vinculaciones-tech-leap', title: 'Vinculaciones', url: '/tech-leap/vinculaciones', icon: UserCheck };
const techLeapReportesItem: NavItem = { key: 'reportes-tech-leap', title: 'Reportes', url: '/tech-leap/reportes', icon: BarChart3 };
const techLeapTareasItem: NavItem = { key: 'tareas-tech-leap', title: 'Tareas', url: '/tech-leap/tareas', icon: ListChecks };
const techLeapUsuariosItem: NavItem = { key: 'usuarios-tech-leap', title: 'Usuarios', url: '/tech-leap/usuarios', icon: UserCog };
const techLeapAdminItems: NavItem[] = [techLeapDashboardItem, techLeapOportunidadesItem, techLeapVacantesItem, techLeapCandidatosItem, techLeapVinculacionesItem, techLeapTareasItem, techLeapReportesItem];
// Set completo para quien SUPERVISA el área (DEV/CEO/Coordinador de Operaciones) — a diferencia
// de techLeapAdminItems (la propia sección de área del rol 'tech-leap', sin Usuarios: ese
// apartado está restringido por correo y para el rol se resuelve aparte, dentro de
// Configuración — ver canSeeUsuariosTechLeap), un supervisor siempre ve Usuarios también, igual
// que iaAcademyAdminItems incluye iaAcademyUsuariosItem.
const techLeapSupervisorItems: NavItem[] = [...techLeapAdminItems, techLeapUsuariosItem];

// Hubux (Comercial · espacios del ecosistema): 4ª duplicación del mismo bloque de acordeón (ver
// la nota de Tech Leap arriba) — Facturación, Reportes y Dashboard se van agregando a este mismo
// array en iteraciones siguientes, sin tocar de nuevo la estructura del acordeón.
const hubuxDashboardItem: NavItem = { key: 'dashboard-hubux', title: 'Dashboard', url: '/hubux/dashboard', icon: LayoutDashboard };
const hubuxOportunidadesItem: NavItem = { key: 'oportunidades-hubux', title: 'Oportunidades', url: '/hubux/oportunidades', icon: Handshake };
const hubuxAgendamientoItem: NavItem = { key: 'agendamiento-hubux', title: 'Agendamiento', url: '/hubux/agendamiento', icon: CalendarDays };
// NO tiene relación con la Facturación de FullService (colección Firestore "facturas", bot de
// backend): esta es propia de Hubux, vista sobre hubux_oportunidades — ver FacturacionHubuxPage.tsx.
const hubuxFacturacionItem: NavItem = { key: 'facturacion-hubux', title: 'Facturación', url: '/hubux/facturacion', icon: Receipt };
const hubuxReportesItem: NavItem = { key: 'reportes-hubux', title: 'Reportes', url: '/hubux/reportes', icon: BarChart3 };
const hubuxAdminItems: NavItem[] = [hubuxDashboardItem, hubuxOportunidadesItem, hubuxAgendamientoItem, hubuxFacturacionItem, hubuxReportesItem];
// Hubux todavía no tiene un apartado "Usuarios" propio (rol de una sola persona) — a diferencia
// de techLeapSupervisorItems, el set del supervisor es igual al del propio rol.
const hubuxSupervisorItems: NavItem[] = [...hubuxAdminItems];

// Ítems del desplegable "IA Academy ▾" dentro de "Áreas", visible solo para quien supervisa el
// área sin ser ellos mismos el rol ia-academy (DEV/CEO/Coordinador de Operaciones) — mismo set
// que ve el propio rol ia-academy en su sección de área (más Usuarios, que para ellos siempre
// está incluido: no aplica la restricción por correo que sí aplica a los trainers del rol).
const iaAcademyAdminItems = [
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
const areaSpecificItemsByRole: Partial<Record<RoleSlug, NavItem[]>> = {
  'ia-academy': [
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
};

// Módulos propios del rol FullService (sin Clientes: ahora vive en "Apartados Generales",
// común a todos los roles). Se agrupan bajo "FullService ▾" dentro de "Áreas" para quienes
// supervisan (DEV/CEO/Coordinador de Operaciones), o aplanados bajo su propia sección
// "FullService" para el rol fullservice mismo.
const fullServiceMainItems: NavItem[] = [
  { key: 'proyectos', title: 'Proyectos', url: '/fullservice/proyectos', icon: FolderKanban },
  { key: 'facturacion', title: 'Facturación', url: '/fullservice/facturacion', icon: Receipt },
  { key: 'cartera', title: 'Cartera', url: '/fullservice/cartera', icon: Wallet },
  { key: 'proyeccion', title: 'Proyección', url: '/fullservice/proyeccion', icon: BarChart3 },
  { key: 'chatbot', title: 'ChatBot', url: '/fullservice/chatbot', icon: MessageSquare },
];

const metricasEmpresasItem = { key: 'metricas-empresas', title: 'Empresas', url: '/metricas/empresas' };

// Métrica de Empresas: la única que vive en "Métricas Generales", igual para todos los roles
// (incluidos DEV/CEO/Coordinador de Operaciones) — el resto de métricas de FullService
// (Proyectos, Facturación, Comercial) son propias de esa área, no generales.
const metricasGeneralesItem: NavItem = { ...metricasEmpresasItem, icon: BarChart3 };

// Métricas exclusivas de FullService (todo menos Empresas). Para DEV/CEO/Coordinador de
// Operaciones se anidan, aplanadas con prefijo "Métricas ·", dentro del desplegable
// "FullService ▾" (dentro de "Áreas") — eso NO cambia. Para el propio rol fullservice van en
// su propio desplegable anidado "Métricas ▾" (ver fullServiceOwnMetricasItems), donde el
// prefijo sería redundante.
const fullServiceMetricasItemsLabeled: NavItem[] = [
  { key: 'metricas-proyectos', title: 'Métricas · Proyectos', url: '/fullservice/metricas/proyectos', icon: BarChart3 },
  { key: 'metricas-cartera', title: 'Métricas · Facturación', url: '/fullservice/metricas/cartera', icon: BarChart3 },
  { key: 'metricas-comercial', title: 'Métricas · Comercial', url: '/fullservice/metricas/comercial', icon: BarChart3 },
];

const fullServiceOwnMetricasItems: NavItem[] = [
  { key: 'metricas-proyectos', title: 'Proyectos', url: '/fullservice/metricas/proyectos', icon: BarChart3 },
  { key: 'metricas-cartera', title: 'Facturación', url: '/fullservice/metricas/cartera', icon: BarChart3 },
  { key: 'metricas-comercial', title: 'Comercial', url: '/fullservice/metricas/comercial', icon: BarChart3 },
];

const FULL_SERVICE_METRICAS_URLS = fullServiceMetricasItemsLabeled.map((i) => i.url);

const configuracionItems = [
  { key: 'config-categorias', title: 'Categorías y Sectores', url: '/configuracion/categorias' },
  { key: 'config-comerciales', title: 'Comerciales', url: '/configuracion/comerciales' },
  { key: 'config-lineas', title: 'Líneas', url: '/configuracion/lineas' },
  { key: 'config-metas', title: 'Metas', url: '/configuracion/metas' },
  iaAcademyPermisosItem,
  iaAcademyUsuariosItem,
  techLeapUsuariosItem,
  { key: 'config-usuarios', title: 'Usuarios', url: '/configuracion/usuarios' },
];

// Indicador que se desliza suavemente hacia el elemento activo, en vez de
// aparecer/desaparecer. Se mide con getBoundingClientRect() contra el
// contenedor relativo de la barra lateral completa, permitiendo que el indicador
// suba o baje fluidamente entre el menú principal y el acordeón de configuración.
function useSlidingIndicator(containerRef: React.RefObject<HTMLDivElement>, activeKey: string | null, deps: unknown[]) {
  const itemRefs = useRef<Record<string, HTMLElement | null>>({});
  const [style, setStyle] = useState({ top: 0, height: 0, opacity: 0, gutter: 0, clipTop: 0, clipBottom: 0, containerWidth: 0 });

  // Devuelve false cuando no pudo medir (target inexistente o con alto 0 en
  // ese instante, típico justo al cambiar de layout) para que el llamador
  // pueda reintentar en el siguiente frame en vez de dejar el indicador
  // quieto hasta el temporizador de respaldo de abajo.
  const measure = () => {
    const container = containerRef.current;
    const activeEl = activeKey ? itemRefs.current[activeKey] : null;
    if (!container || !activeEl) {
      setStyle((s) => (s.opacity === 0 ? s : { ...s, opacity: 0 }));
      return false;
    }
    const containerRect = container.getBoundingClientRect();
    const elRect = activeEl.getBoundingClientRect();
    if (elRect.height === 0) return false;

    const newTop = elRect.top - containerRect.top;
    const newHeight = elRect.height;
    // clientWidth (no getBoundingClientRect) porque interesa el content-box real
    // — el borde derecho del panel (1px) no cuenta como espacio disponible. Se
    // usa más abajo para que el cuadrado colapsado calce en paridad de píxel
    // (par/impar) con este ancho — ver comentario en useIndicatorGeometry.
    const newContainerWidth = container.clientWidth;
    // El indicador se posiciona sobre sidebarContainerRef (todo el panel), pero
    // SidebarContent y SidebarFooter tienen cada uno su propio overflow-y-auto
    // independiente: cuando a alguno le sale la barra de scroll nativa, esta le
    // resta ancho a su clientWidth sin que el contenedor del indicador se
    // entere, y el pill (que llegaba hasta un right fijo) terminaba
    // dibujándose debajo de la barra de scroll. Se mide cuánto ancho le resta
    // la barra de scroll al ancestro scrollable real del ítem activo para
    // descontárselo al indicador (0 si no hay barra visible, p. ej. con
    // scrollbars superpuestos de macOS).
    const scrollableAncestor = activeEl.closest<HTMLElement>('[data-sidebar="content"], [data-sidebar="footer"]');
    const newGutter = scrollableAncestor ? Math.max(0, scrollableAncestor.offsetWidth - scrollableAncestor.clientWidth) : 0;
    // El indicador vive FUERA de SidebarContent/SidebarFooter (en el wrapper que
    // envuelve a ambos), así que el overflow-y-auto de cada uno no lo recorta:
    // si el ítem activo queda desplazado por scroll más allá del propio borde
    // visible de su contenedor (p. ej. scrolleado hacia abajo dentro de
    // SidebarContent, o simplemente aún no revelado), su getBoundingClientRect
    // sigue devolviendo su posición "real" sin recortar, y el indicador se
    // dibuja ahí igual — sobreponiéndose visualmente a Configuración/Cerrar
    // Sesión en el footer (bug real, reportado por el usuario). Se recorta el
    // propio indicador (vía clip-path) a la intersección con el rect visible
    // del contenedor scrollable real, para que desaparezca/se corte igual que
    // el ítem al que representa en vez de invadir la sección de al lado.
    const ancestorRect = scrollableAncestor ? scrollableAncestor.getBoundingClientRect() : null;
    const newClipTop = ancestorRect ? Math.max(0, ancestorRect.top - elRect.top) : 0;
    const newClipBottom = ancestorRect ? Math.max(0, elRect.bottom - ancestorRect.bottom) : 0;
    setStyle((prev) => {
      if (
        Math.abs(prev.top - newTop) < 0.5 &&
        Math.abs(prev.height - newHeight) < 0.5 &&
        Math.abs(prev.gutter - newGutter) < 0.5 &&
        Math.abs(prev.clipTop - newClipTop) < 0.5 &&
        Math.abs(prev.clipBottom - newClipBottom) < 0.5 &&
        prev.containerWidth === newContainerWidth &&
        prev.opacity === 1
      ) {
        return prev;
      }
      return { top: newTop, height: newHeight, opacity: 1, gutter: newGutter, clipTop: newClipTop, clipBottom: newClipBottom, containerWidth: newContainerWidth };
    });
    return true;
  };

  useLayoutEffect(() => {
    // Si la medición inicial falla, reintenta en el siguiente frame (~16ms) en
    // vez de esperar el temporizador de respaldo de 320ms — evita la pausa
    // visible antes de que el indicador empiece a moverse.
    let raf: number | null = null;
    if (!measure()) {
      raf = requestAnimationFrame(() => {
        measure();
      });
    }
    // Medición de respaldo al finalizar la transición del panel (200ms), por si
    // el ajuste final queda unos px distinto de la medición inicial.
    const timer = setTimeout(measure, 320);
    return () => {
      if (raf !== null) cancelAnimationFrame(raf);
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeKey, ...deps]);

  useEffect(() => {
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeKey, ...deps]);

  return { itemRefs, style, measure };
}

// Envuelve useSlidingIndicator añadiendo el ajuste para el estado contraído:
// un cuadrado simétrico de 36px x 36px perfectamente centrado sobre el ícono.
function useIndicatorGeometry(
  containerRef: React.RefObject<HTMLDivElement>,
  activeKey: string | null,
  collapsed: boolean,
  deps: unknown[]
) {
  const { itemRefs, style, measure } = useSlidingIndicator(containerRef, activeKey, deps);
  const hasTarget = style.height > 0;
  // left:50%+translateX(-50%) centra el cuadrado matemáticamente, pero un
  // navegador solo puede pintar en píxeles enteros: si (ancho del contenedor -
  // ancho del cuadrado) es impar, el margen sobrante (p. ej. 19px) se reparte
  // en 9px de un lado y 10px del otro — nunca 9.5/9.5 — y el ícono se ve
  // descentrado por 1px pese a que el CSS sea perfecto. El panel colapsado
  // mide 55px de content-box (56px de --sidebar-width-icon menos el borde
  // derecho de 1px), un número impar, así que un cuadrado de 36px (par) nunca
  // calza exacto. Se ajusta a 35px (impar, misma paridad que 55) para que la
  // resta sea par y el reparto sea 10px/10px siempre — con el propio ancho
  // medido en vivo, no un valor fijo, así que se autoajusta si el layout del
  // panel cambia en el futuro.
  const collapsedSquare = style.containerWidth > 0 && style.containerWidth % 2 !== 0 ? 35 : 36;
  return {
    itemRefs,
    measure,
    top: collapsed && hasTarget ? style.top + (style.height - collapsedSquare) / 2 : style.top,
    height: collapsed ? (hasTarget ? collapsedSquare : 0) : style.height,
    width: collapsedSquare,
    opacity: style.opacity,
    // En modo expandido (pill de ancho completo) se le suma el ancho medido de
    // la barra de scroll real al inset base de 8px; en colapsado no se usa
    // (el cuadrado se centra por transform, no por insets left/right).
    right: 8 + style.gutter,
    // Igual que con el gutter: en modo colapsado nunca hay scroll (overflow-
    // hidden), así que no hace falta recortar el indicador.
    clipTop: collapsed ? 0 : style.clipTop,
    clipBottom: collapsed ? 0 : style.clipBottom,
  };
}

// El "pill" único que resalta el apartado activo en toda la barra lateral.
function SlidingIndicator({
  collapsed,
  top,
  height,
  width,
  right,
  opacity,
  clipTop,
  clipBottom,
}: {
  collapsed: boolean;
  top: number;
  height: number;
  width: number;
  right: number;
  opacity: number;
  clipTop: number;
  clipBottom: number;
}) {
  return (
    <div
      className={cn(
        // Mismo easing lineal que el propio panel del sidebar (transition-[width]
        // duration-200 ease-linear en Sidebar) para arrancar en simultáneo al
        // expandir/colapsar, pero más rápido (120ms) que los 200ms del panel — el
        // indicador debe sentirse ágil, no arrastrarse al mismo ritmo que el ancho.
        // "right" se pasa por style (no por clase) porque depende del ancho de
        // la barra de scroll medido en tiempo real — ver useIndicatorGeometry.
        //
        // Colapsado: antes se armaba con left-[10px] + right:10 fijos, esperando
        // que el panel midiera exactamente 56px (--sidebar-width-icon) para que
        // el ancho resultante (56-10-10=36) calzara con el alto fijo de 36 y
        // saliera un cuadrado perfecto. En la práctica el panel renderiza a
        // 55px (redondeo de sub-píxel), así que el "cuadrado" salía de 35x36 —
        // un ícono visiblemente descentrado. left:50% + translateX(-50%) centra
        // matemáticamente el cuadrado sobre el eje del contenedor sin importar
        // su ancho exacto en píxeles, eliminando por completo esa dependencia.
        'absolute bg-sidebar-primary transition-all duration-[120ms] ease-linear pointer-events-none z-0',
        collapsed ? 'left-1/2 -translate-x-1/2 rounded-lg' : 'left-2 rounded-md'
      )}
      // clipPath recorta el pill a la parte que cae dentro del contenedor
      // scrollable real (SidebarContent o SidebarFooter) del ítem activo, para
      // que no se dibuje por encima de la sección vecina cuando ese ítem está
      // desplazado por scroll más allá del borde visible de su contenedor.
      style={
        collapsed
          ? { top, height, width, opacity, clipPath: `inset(${clipTop}px 0px ${clipBottom}px 0px)` }
          : { top, height, right, opacity, clipPath: `inset(${clipTop}px 0px ${clipBottom}px 0px)` }
      }
    />
  );
}

// Un ítem plano de navegación (usado en "Apartados Generales", secciones de área y "Métricas
// Generales"). Toma el ref de medición del indicador y el estado activo por key.
function NavMenuItem({
  item,
  isActive,
  activeBg,
  itemRef,
}: {
  item: NavItem;
  isActive: boolean;
  activeBg: string;
  itemRef: (el: HTMLElement | null) => void;
}) {
  return (
    <SidebarMenuItem key={item.key}>
      <SidebarMenuButton
        asChild
        isActive={isActive}
        tooltip={item.title}
        className={cn('relative z-10 transition-colors duration-300 group-data-[collapsible=icon]:justify-center', activeBg)}
        ref={itemRef}
      >
        <NavLink to={item.url} aria-label={item.title} className="flex items-center justify-start group-data-[collapsible=icon]:justify-center w-full">
          <item.icon className={cn('h-5 w-5 shrink-0', !isActive && 'text-sidebar-primary')} />
          <span className="group-data-[collapsible=icon]:hidden">{item.title}</span>
        </NavLink>
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
}

export function AppSidebar() {
  const { state, setOpen, isMobile } = useSidebar();
  const { logout, currentUser, isCotizador, canModify, canManageUsers, hasRestrictedView, roles } = useAuth();
  const { allowedUsers } = useData();
  const collapsed = state === 'collapsed';
  const location = useLocation();

  const isActivePath = (path: string) => location.pathname === path || location.pathname.startsWith(path + '/');

  // Cuando la URL de un ítem es prefijo de la de otro en la MISMA lista (p. ej. el Dashboard
  // de Tech Leap en '/tech-leap' es prefijo de '/tech-leap/oportunidades'), un simple
  // `.find()` con isActivePath siempre encuentra primero el ítem que aparece antes en el
  // array — con '/tech-leap/oportunidades' activo, marcaba erróneamente "Dashboard" como
  // seleccionado en vez de "Oportunidades" (bug real, reportado por el usuario). Se ordena
  // por longitud de URL descendente antes de buscar, para que gane el match más específico,
  // sin importar el orden en que se declararon los ítems. Genérica (no atada a NavItem) para
  // poder reutilizarla también con listas como iaAcademyAdminItems, que mezclan NavItem con
  // ítems sin ícono (p. ej. iaAcademyPermisosItem).
  const mostSpecificMatch = <T extends { url: string }>(items: T[]) =>
    [...items].sort((a, b) => b.url.length - a.url.length).find((i) => isActivePath(i.url));

  // DEV, CEO y Coordinador de Operaciones "supervisan" todas las áreas desde desplegables
  // agrupados bajo "Áreas" (sin importar qué otros roles tengan además) — el resto de roles
  // con acceso (fullservice incluido) ve su propia área aplanada bajo su propia sección.
  const isAdminSupervisor = roles.some((r) => ['dev', 'ceo', 'coordinador-operaciones'].includes(r));
  const hasAnyAccess = canModify || hasRestrictedView;
  // Vista propia del rol fullservice (no supervisor): sus 3 métricas van en su propio
  // desplegable anidado "Métricas ▾" — para DEV/CEO/Coordinador de Operaciones no cambia nada.
  const isFullServiceOwnView = !isAdminSupervisor && roles.includes('fullservice');

  const isMetricasEmpresasRoute = location.pathname.startsWith('/metricas/empresas');
  // "/ia-academy/usuarios" (Usuarios de IA Academy) vive fuera de "/configuracion" mismo pero
  // se gestiona dentro del acordeón de Configuración para el rol ia-academy — se trata como
  // ruta de Configuración aquí; para los roles admin, isIaAcademyAdminRoute (más abajo,
  // que también matchea "/ia-academy/usuarios") se revisa primero y gana.
  const isConfiguracionRoute = location.pathname.startsWith('/configuracion') || location.pathname.startsWith('/ia-academy/usuarios');
  const isFullServiceMainRoute = fullServiceMainItems.some((i) => location.pathname.startsWith(i.url));
  const isFullServiceMetricsRoute = FULL_SERVICE_METRICAS_URLS.some((u) => location.pathname.startsWith(u));
  const isFullServiceAreaRoute = isFullServiceMainRoute || isFullServiceMetricsRoute;
  const isIaAcademyAdminRoute =
    isAdminSupervisor && iaAcademyAdminItems.some((i) => location.pathname.startsWith(i.url));
  const isTechLeapAdminRoute =
    isAdminSupervisor && techLeapSupervisorItems.some((i) => location.pathname.startsWith(i.url));
  const isHubuxAdminRoute =
    isAdminSupervisor && hubuxSupervisorItems.some((i) => location.pathname.startsWith(i.url));

  // Configuración no debe abrirse para /ia-academy/permisos en la vista admin: esa ruta
  // vive dentro del desplegable "IA Academy ▾" para DEV/CEO/Coordinador de Operaciones.
  const [configOpen, setConfigOpen] = useState(isConfiguracionRoute && !isIaAcademyAdminRoute);
  useEffect(() => {
    if (isConfiguracionRoute && !isIaAcademyAdminRoute) setConfigOpen(true);
  }, [isConfiguracionRoute, isIaAcademyAdminRoute]);

  const [fullServiceOpen, setFullServiceOpen] = useState(isAdminSupervisor && isFullServiceAreaRoute);
  useEffect(() => {
    if (isAdminSupervisor && isFullServiceAreaRoute) setFullServiceOpen(true);
  }, [isAdminSupervisor, isFullServiceAreaRoute]);

  const [iaAcademyOpen, setIaAcademyOpen] = useState(isIaAcademyAdminRoute);
  useEffect(() => {
    if (isIaAcademyAdminRoute) setIaAcademyOpen(true);
  }, [isIaAcademyAdminRoute]);

  const [techLeapOpen, setTechLeapOpen] = useState(isTechLeapAdminRoute);
  useEffect(() => {
    if (isTechLeapAdminRoute) setTechLeapOpen(true);
  }, [isTechLeapAdminRoute]);

  const [hubuxOpen, setHubuxOpen] = useState(isHubuxAdminRoute);
  useEffect(() => {
    if (isHubuxAdminRoute) setHubuxOpen(true);
  }, [isHubuxAdminRoute]);

  const [fullServiceMetricasOpen, setFullServiceMetricasOpen] = useState(isFullServiceOwnView && isFullServiceMetricsRoute);
  useEffect(() => {
    if (isFullServiceOwnView && isFullServiceMetricsRoute) setFullServiceMetricasOpen(true);
  }, [isFullServiceOwnView, isFullServiceMetricsRoute]);

  // Ítems del desplegable "IA Academy ▾" dentro de "Áreas": solo para DEV/CEO/Coordinador de
  // Operaciones — el propio rol ia-academy ya los ve aplanados en su sección de área.
  const filteredIaAcademyAdminItems = isAdminSupervisor ? iaAcademyAdminItems : [];

  // Ítems del desplegable "FullService ▾" dentro de "Áreas": los 5 módulos exclusivos + sus 3
  // métricas anidadas. Sin filtro de Cotizador — ese rol es exclusivo de fullservice, nunca de
  // un admin.
  const filteredFullServiceItems = isAdminSupervisor
    ? [...fullServiceMainItems, ...fullServiceMetricasItemsLabeled]
    : [];

  // Permisos (revisión de solicitudes de trainers) es exclusivo de IA Academy y de quienes
  // supervisan esa área (DEV, CEO, Coordinador de Operaciones) — ni el resto de acceso total
  // (FullService) ni los demás roles de solo-vista lo ven. Para los roles admin vive dentro
  // del desplegable "IA Academy ▾" (filteredIaAcademyAdminItems), no aquí — de ahí el
  // "&& !isAdminSupervisor" para no mostrarlo dos veces.
  const canSeePermisos = roles.includes('ia-academy') || roles.some((r) => ['dev', 'ceo', 'coordinador-operaciones'].includes(r));

  // Usuarios de IA Academy: mismo patrón que Permisos, pero además restringido por correo —
  // dentro del rol ia-academy solo los admins del área (por correo) lo ven, no los trainers.
  const canSeeUsuariosIaAcademy = roles.includes('ia-academy') && isIaAcademyUsuariosAdmin(currentUser?.email);
  // Usuarios de Tech Leap: mismo patrón — dentro del rol tech-leap, solo los admins del área
  // (por correo) ven este apartado; el resto del equipo no.
  const canSeeUsuariosTechLeap = roles.includes('tech-leap') && isTechLeapUsuariosAdmin(currentUser?.email);

  // "Usuarios" (config-usuarios) es visible para quien gestiona usuarios; el resto de los
  // sub-ítems de Configuración son exclusivos de acceso total (salvo Permisos y Usuarios de
  // IA Academy / Tech Leap, que tienen su propia regla arriba).
  const filteredConfiguracionItems = canModify
    ? configuracionItems.filter((i) => {
        if (i.key === 'config-usuarios') return canManageUsers;
        if (i.key === 'config-permisos') return canSeePermisos && !isAdminSupervisor;
        if (i.key === 'usuarios-ia-academy') return canSeeUsuariosIaAcademy && !isAdminSupervisor;
        if (i.key === 'usuarios-tech-leap') return canSeeUsuariosTechLeap && !isAdminSupervisor;
        return true;
      })
    : hasRestrictedView
      ? configuracionItems.filter(
          (i) => (i.key === 'config-permisos' && canSeePermisos)
            || (i.key === 'usuarios-ia-academy' && canSeeUsuariosIaAcademy)
            || (i.key === 'usuarios-tech-leap' && canSeeUsuariosTechLeap),
        )
      : [];

  // Ítems propios de FullService para su propia sección de área (rol fullservice, sin
  // supervisión admin): los módulos principales respetan la restricción de Cotizador (un
  // subconjunto del rol fullservice). Las métricas NO van aquí — se renderizan aparte, en su
  // propio desplegable anidado "Métricas ▾" (ver isFullServiceOwnView más abajo en el JSX).
  const fullServiceOwnItems: NavItem[] = fullServiceMainItems.filter(
    (i) => !isCotizador || ['proyectos', 'facturacion', 'proyeccion'].includes(i.key),
  );

  const dynamicAreaItemsByRole: Partial<Record<RoleSlug, NavItem[]>> = {
    ...areaSpecificItemsByRole,
    fullservice: fullServiceOwnItems,
  };

  // Sección de área para roles NO admin (fullservice incluido): "Apartados Generales"
  // (Empresas, Clientes) + la sección propia del área (vacía si el rol aún no tiene módulo
  // propio) + "Métricas Generales". Con múltiples roles de área a la vez, se combinan (p. ej.
  // "FullService · IA Academy") igual que ya pasaba entre roles de solo-vista.
  const areaRolesWithItems = !isAdminSupervisor ? roles.filter((r) => (dynamicAreaItemsByRole[r]?.length ?? 0) > 0) : [];
  const areaItems = areaRolesWithItems.flatMap((r) => dynamicAreaItemsByRole[r] ?? []);
  const areaLabel = areaRolesWithItems.map((r) => ROLE_LABELS[r]).join(' · ');
  const generalMatchItems = [
    empresasItem,
    clientesItem,
    ...areaItems,
    ...(isFullServiceOwnView ? fullServiceOwnMetricasItems : []),
    metricasGeneralesItem,
  ];

  const activeKey = useMemo(() => {
    // IA Academy admin (/ia-academy/permisos incluida) se revisa antes que Configuración:
    // para DEV/CEO/Coordinador de Operaciones esa ruta vive en el desplegable "IA Academy ▾",
    // no en el acordeón de Configuración del footer.
    if (isIaAcademyAdminRoute) {
      if (collapsed || !iaAcademyOpen) return 'ia-academy-admin';
      // mostSpecificMatch (no un simple .find): "/ia-academy" (Dashboard) es prefijo de
      // "/ia-academy/formaciones", etc., así que un .find() sin ordenar siempre encontraba
      // primero Dashboard (el primero del array) sin importar la subsección real activa —
      // mismo bug ya corregido para Tech Leap más abajo.
      const sub = mostSpecificMatch(filteredIaAcademyAdminItems);
      return sub ? sub.key : 'ia-academy-admin';
    }
    if (isTechLeapAdminRoute) {
      if (collapsed || !techLeapOpen) return 'tech-leap-admin';
      const sub = mostSpecificMatch(techLeapSupervisorItems);
      return sub ? sub.key : 'tech-leap-admin';
    }
    if (isHubuxAdminRoute) {
      if (collapsed || !hubuxOpen) return 'hubux-admin';
      const sub = mostSpecificMatch(hubuxSupervisorItems);
      return sub ? sub.key : 'hubux-admin';
    }
    // Configuración vive en el footer y es la misma para todos los roles — se
    // revisa primero, antes de la rama de roles de área, para que el indicador
    // también baje ahí (p. ej. a "Usuarios") igual que ya hace con DEV/CEO/etc.
    if (isConfiguracionRoute) {
      if (collapsed || !configOpen) return 'configuracion';
      const sub = filteredConfiguracionItems.find((c) =>
        isActivePath(c.url) || (c.key === 'config-categorias' && location.pathname === '/configuracion/sectores')
      );
      return sub ? sub.key : 'configuracion';
    }
    if (isAdminSupervisor) {
      if (isFullServiceAreaRoute) {
        if (collapsed || !fullServiceOpen) return 'fullservice';
        const sub = filteredFullServiceItems.find((i) => isActivePath(i.url));
        return sub ? sub.key : 'fullservice';
      }
      if (isMetricasEmpresasRoute) return metricasGeneralesItem.key;
      const gen = [empresasItem, clientesItem].find((i) => isActivePath(i.url));
      return gen ? gen.key : null;
    }
    if (hasAnyAccess) {
      // Vista propia de fullservice: sus métricas viven en su propio desplegable anidado.
      if (isFullServiceOwnView && isFullServiceMetricsRoute) {
        if (collapsed || !fullServiceMetricasOpen) return 'fullservice-metricas';
        const sub = fullServiceOwnMetricasItems.find((i) => isActivePath(i.url));
        return sub ? sub.key : 'fullservice-metricas';
      }
      const match = mostSpecificMatch(generalMatchItems);
      return match ? match.key : null;
    }
    return null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname, canModify, canManageUsers, hasRestrictedView, isAdminSupervisor, isFullServiceOwnView, collapsed, configOpen, fullServiceOpen, iaAcademyOpen, techLeapOpen, hubuxOpen, fullServiceMetricasOpen]);

  // Un solo contenedor para toda la barra lateral (Content + Footer).
  // Esto permite que el indicador viaje arriba y abajo fluidamente.
  const sidebarContainerRef = useRef<HTMLDivElement>(null);
  const { wrapperRef: sidebarContentRef } = useSmoothScroll<HTMLDivElement>();
  const { wrapperRef: sidebarFooterRef } = useSmoothScroll<HTMLDivElement>();
  const indicator = useIndicatorGeometry(sidebarContainerRef, activeKey, collapsed, [configOpen, fullServiceOpen, iaAcademyOpen, techLeapOpen, hubuxOpen, fullServiceMetricasOpen, collapsed]);

  // Siempre texto/ícono claro sobre el indicador activo
  const activeBg = 'data-[active=true]:bg-transparent data-[active=true]:text-sidebar-primary-foreground';

  // Expansión al pasar el mouse por encima
  const handleMouseEnter = () => { if (!isMobile) setOpen(true); };
  const handleMouseLeave = () => { if (!isMobile) setOpen(false); };

  const registerRef = (key: string) => (el: HTMLElement | null) => { indicator.itemRefs.current[key] = el; };

  return (
    <div onMouseEnter={handleMouseEnter} onMouseLeave={handleMouseLeave}>
      <Sidebar collapsible="icon" expandOnHover headerOffset="4rem" className="border-r border-sidebar-border">
        <div ref={sidebarContainerRef} className="relative flex flex-col h-full w-full overflow-hidden">
          <SlidingIndicator
            collapsed={collapsed}
            top={indicator.top}
            height={indicator.height}
            width={indicator.width}
            right={indicator.right}
            opacity={indicator.opacity}
            clipTop={indicator.clipTop}
            clipBottom={indicator.clipBottom}
          />
          <SidebarContent ref={sidebarContentRef} className="pt-4 flex-1">
            {!hasAnyAccess ? null : (
              // Contenedor propio (en vez del <SidebarContent> gap-2 de siempre) para poder
              // igualar, solo en modo colapsado, el espacio entre secciones al gap-1 (4px) que
              // ya usa cada SidebarMenu entre íconos — así todos quedan separados lo mismo.
              // Los SidebarGroup de abajo solo anulan el padding VERTICAL (py-0) al colapsar,
              // nunca el horizontal: si se anula con p-0 los íconos se desplazan respecto a
              // los del footer (que sí conservan su padding-left), rompiendo el eje vertical.
              <div className="flex flex-col gap-2 group-data-[collapsible=icon]:gap-1">
                {/* Apartados Generales: comunes a todos los roles. */}
                <SidebarGroup className="group-data-[collapsible=icon]:py-0">
                  <SidebarGroupLabel>Apartados Generales</SidebarGroupLabel>
                  <SidebarGroupContent>
                    <SidebarMenu>
                      {[empresasItem, clientesItem].map((item) => (
                        <NavMenuItem
                          key={item.key}
                          item={item}
                          isActive={activeKey === item.key}
                          activeBg={activeBg}
                          itemRef={registerRef(item.key)}
                        />
                      ))}
                    </SidebarMenu>
                  </SidebarGroupContent>
                </SidebarGroup>

                {isAdminSupervisor ? (
                  // Áreas: un desplegable por área, solo para quien la supervisa sin ser el
                  // rol mismo (DEV, CEO, Coordinador de Operaciones).
                  (filteredFullServiceItems.length > 0 || filteredIaAcademyAdminItems.length > 0 || techLeapSupervisorItems.length > 0 || hubuxSupervisorItems.length > 0) && (
                    <SidebarGroup className="group-data-[collapsible=icon]:py-0">
                      <SidebarGroupLabel>Áreas</SidebarGroupLabel>
                      <SidebarGroupContent>
                        <SidebarMenu>
                          {filteredFullServiceItems.length > 0 && (
                            <>
                              <SidebarMenuItem>
                                <SidebarMenuButton
                                  isActive={activeKey === 'fullservice'}
                                  tooltip="FullService"
                                  onClick={() => setFullServiceOpen((v) => !v)}
                                  className={cn('relative z-10 transition-colors duration-300 justify-between group-data-[collapsible=icon]:justify-center', activeBg)}
                                  ref={registerRef('fullservice')}
                                >
                                  <span className="flex items-center gap-2 group-data-[collapsible=icon]:justify-center">
                                    <FolderKanban className={cn('h-5 w-5 shrink-0', activeKey !== 'fullservice' && 'text-sidebar-primary')} />
                                    <span className="group-data-[collapsible=icon]:hidden">FullService</span>
                                  </span>
                                  {!collapsed && (
                                    <ChevronRight
                                      className={cn('h-4 w-4 opacity-60 transition-transform duration-200 ease-linear', activeKey !== 'fullservice' && 'text-sidebar-primary', fullServiceOpen && 'rotate-90')}
                                    />
                                  )}
                                </SidebarMenuButton>
                              </SidebarMenuItem>
                              <div
                                className={cn(
                                  'grid overflow-hidden transition-[grid-template-rows] duration-300 ease-[cubic-bezier(0.4,0,0.2,1)]',
                                  collapsed && 'hidden'
                                )}
                                style={{ gridTemplateRows: fullServiceOpen ? '1fr' : '0fr' }}
                                onTransitionEnd={(e) => {
                                  if (e.target === e.currentTarget) indicator.measure();
                                }}
                              >
                                <div className="overflow-hidden">
                                  {filteredFullServiceItems.map((item) => (
                                    <SidebarMenuItem key={item.key}>
                                      <SidebarMenuButton
                                        asChild
                                        size="sm"
                                        isActive={activeKey === item.key}
                                        className={cn('relative z-10 pl-8 transition-colors duration-300 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:pl-0', activeBg)}
                                        ref={registerRef(item.key)}
                                      >
                                        <NavLink to={item.url} className="flex items-center justify-start group-data-[collapsible=icon]:justify-center w-full">
                                          <span className="group-data-[collapsible=icon]:hidden">{item.title}</span>
                                        </NavLink>
                                      </SidebarMenuButton>
                                    </SidebarMenuItem>
                                  ))}
                                </div>
                              </div>
                            </>
                          )}

                          {filteredIaAcademyAdminItems.length > 0 && (
                            <>
                              <SidebarMenuItem>
                                <SidebarMenuButton
                                  isActive={activeKey === 'ia-academy-admin'}
                                  tooltip="IA Academy"
                                  onClick={() => setIaAcademyOpen((v) => !v)}
                                  className={cn('relative z-10 transition-colors duration-300 justify-between group-data-[collapsible=icon]:justify-center', activeBg)}
                                  ref={registerRef('ia-academy-admin')}
                                >
                                  <span className="flex items-center gap-2 group-data-[collapsible=icon]:justify-center">
                                    <GraduationCap className={cn('h-5 w-5 shrink-0', activeKey !== 'ia-academy-admin' && 'text-sidebar-primary')} />
                                    <span className="group-data-[collapsible=icon]:hidden">IA Academy</span>
                                  </span>
                                  {!collapsed && (
                                    <ChevronRight
                                      className={cn('h-4 w-4 opacity-60 transition-transform duration-200 ease-linear', activeKey !== 'ia-academy-admin' && 'text-sidebar-primary', iaAcademyOpen && 'rotate-90')}
                                    />
                                  )}
                                </SidebarMenuButton>
                              </SidebarMenuItem>
                              <div
                                className={cn(
                                  'grid overflow-hidden transition-[grid-template-rows] duration-300 ease-[cubic-bezier(0.4,0,0.2,1)]',
                                  collapsed && 'hidden'
                                )}
                                style={{ gridTemplateRows: iaAcademyOpen ? '1fr' : '0fr' }}
                                onTransitionEnd={(e) => {
                                  if (e.target === e.currentTarget) indicator.measure();
                                }}
                              >
                                <div className="overflow-hidden">
                                  {filteredIaAcademyAdminItems.map((item) => (
                                    <SidebarMenuItem key={item.key}>
                                      <SidebarMenuButton
                                        asChild
                                        size="sm"
                                        isActive={activeKey === item.key}
                                        className={cn('relative z-10 pl-8 transition-colors duration-300 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:pl-0', activeBg)}
                                        ref={registerRef(item.key)}
                                      >
                                        <NavLink to={item.url} className="flex items-center justify-start group-data-[collapsible=icon]:justify-center w-full">
                                          <span className="group-data-[collapsible=icon]:hidden">{item.title}</span>
                                        </NavLink>
                                      </SidebarMenuButton>
                                    </SidebarMenuItem>
                                  ))}
                                </div>
                              </div>
                            </>
                          )}

                          {techLeapSupervisorItems.length > 0 && (
                            <>
                              <SidebarMenuItem>
                                <SidebarMenuButton
                                  isActive={activeKey === 'tech-leap-admin'}
                                  tooltip="Tech Leap"
                                  onClick={() => setTechLeapOpen((v) => !v)}
                                  className={cn('relative z-10 transition-colors duration-300 justify-between group-data-[collapsible=icon]:justify-center', activeBg)}
                                  ref={registerRef('tech-leap-admin')}
                                >
                                  <span className="flex items-center gap-2 group-data-[collapsible=icon]:justify-center">
                                    <Briefcase className={cn('h-5 w-5 shrink-0', activeKey !== 'tech-leap-admin' && 'text-sidebar-primary')} />
                                    <span className="group-data-[collapsible=icon]:hidden">Tech Leap</span>
                                  </span>
                                  {!collapsed && (
                                    <ChevronRight
                                      className={cn('h-4 w-4 opacity-60 transition-transform duration-200 ease-linear', activeKey !== 'tech-leap-admin' && 'text-sidebar-primary', techLeapOpen && 'rotate-90')}
                                    />
                                  )}
                                </SidebarMenuButton>
                              </SidebarMenuItem>
                              <div
                                className={cn(
                                  'grid overflow-hidden transition-[grid-template-rows] duration-300 ease-[cubic-bezier(0.4,0,0.2,1)]',
                                  collapsed && 'hidden'
                                )}
                                style={{ gridTemplateRows: techLeapOpen ? '1fr' : '0fr' }}
                                onTransitionEnd={(e) => {
                                  if (e.target === e.currentTarget) indicator.measure();
                                }}
                              >
                                <div className="overflow-hidden">
                                  {techLeapSupervisorItems.map((item) => (
                                    <SidebarMenuItem key={item.key}>
                                      <SidebarMenuButton
                                        asChild
                                        size="sm"
                                        isActive={activeKey === item.key}
                                        className={cn('relative z-10 pl-8 transition-colors duration-300 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:pl-0', activeBg)}
                                        ref={registerRef(item.key)}
                                      >
                                        <NavLink to={item.url} className="flex items-center justify-start group-data-[collapsible=icon]:justify-center w-full">
                                          <span className="group-data-[collapsible=icon]:hidden">{item.title}</span>
                                        </NavLink>
                                      </SidebarMenuButton>
                                    </SidebarMenuItem>
                                  ))}
                                </div>
                              </div>
                            </>
                          )}

                          {hubuxSupervisorItems.length > 0 && (
                            <>
                              <SidebarMenuItem>
                                <SidebarMenuButton
                                  isActive={activeKey === 'hubux-admin'}
                                  tooltip="Hubux"
                                  onClick={() => setHubuxOpen((v) => !v)}
                                  className={cn('relative z-10 transition-colors duration-300 justify-between group-data-[collapsible=icon]:justify-center', activeBg)}
                                  ref={registerRef('hubux-admin')}
                                >
                                  <span className="flex items-center gap-2 group-data-[collapsible=icon]:justify-center">
                                    <Building2 className={cn('h-5 w-5 shrink-0', activeKey !== 'hubux-admin' && 'text-sidebar-primary')} />
                                    <span className="group-data-[collapsible=icon]:hidden">Hubux</span>
                                  </span>
                                  {!collapsed && (
                                    <ChevronRight
                                      className={cn('h-4 w-4 opacity-60 transition-transform duration-200 ease-linear', activeKey !== 'hubux-admin' && 'text-sidebar-primary', hubuxOpen && 'rotate-90')}
                                    />
                                  )}
                                </SidebarMenuButton>
                              </SidebarMenuItem>
                              <div
                                className={cn(
                                  'grid overflow-hidden transition-[grid-template-rows] duration-300 ease-[cubic-bezier(0.4,0,0.2,1)]',
                                  collapsed && 'hidden'
                                )}
                                style={{ gridTemplateRows: hubuxOpen ? '1fr' : '0fr' }}
                                onTransitionEnd={(e) => {
                                  if (e.target === e.currentTarget) indicator.measure();
                                }}
                              >
                                <div className="overflow-hidden">
                                  {hubuxSupervisorItems.map((item) => (
                                    <SidebarMenuItem key={item.key}>
                                      <SidebarMenuButton
                                        asChild
                                        size="sm"
                                        isActive={activeKey === item.key}
                                        className={cn('relative z-10 pl-8 transition-colors duration-300 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:pl-0', activeBg)}
                                        ref={registerRef(item.key)}
                                      >
                                        <NavLink to={item.url} className="flex items-center justify-start group-data-[collapsible=icon]:justify-center w-full">
                                          <span className="group-data-[collapsible=icon]:hidden">{item.title}</span>
                                        </NavLink>
                                      </SidebarMenuButton>
                                    </SidebarMenuItem>
                                  ))}
                                </div>
                              </div>
                            </>
                          )}
                        </SidebarMenu>
                      </SidebarGroupContent>
                    </SidebarGroup>
                  )
                ) : (
                  // Sección propia del área del rol (oculta si el rol todavía no tiene módulo propio).
                  (areaItems.length > 0 || isFullServiceOwnView) && (
                    <SidebarGroup className="group-data-[collapsible=icon]:py-0">
                      <SidebarGroupLabel>{areaLabel}</SidebarGroupLabel>
                      <SidebarGroupContent>
                        <SidebarMenu>
                          {areaItems.map((item) => (
                            <NavMenuItem
                              key={item.key}
                              item={item}
                              isActive={activeKey === item.key}
                              activeBg={activeBg}
                              itemRef={registerRef(item.key)}
                            />
                          ))}

                          {/* Métricas propias de FullService, en su propio desplegable — solo
                              en la vista del rol fullservice; DEV/CEO/Coordinador de
                              Operaciones las siguen viendo aplanadas dentro de "FullService ▾". */}
                          {isFullServiceOwnView && (
                            <>
                              <SidebarMenuItem>
                                <SidebarMenuButton
                                  isActive={activeKey === 'fullservice-metricas'}
                                  tooltip="Métricas"
                                  onClick={() => setFullServiceMetricasOpen((v) => !v)}
                                  className={cn('relative z-10 transition-colors duration-300 justify-between group-data-[collapsible=icon]:justify-center', activeBg)}
                                  ref={registerRef('fullservice-metricas')}
                                >
                                  <span className="flex items-center gap-2 group-data-[collapsible=icon]:justify-center">
                                    <BarChart3 className={cn('h-5 w-5 shrink-0', activeKey !== 'fullservice-metricas' && 'text-sidebar-primary')} />
                                    <span className="group-data-[collapsible=icon]:hidden">Métricas</span>
                                  </span>
                                  {!collapsed && (
                                    <ChevronRight
                                      className={cn('h-4 w-4 opacity-60 transition-transform duration-200 ease-linear', activeKey !== 'fullservice-metricas' && 'text-sidebar-primary', fullServiceMetricasOpen && 'rotate-90')}
                                    />
                                  )}
                                </SidebarMenuButton>
                              </SidebarMenuItem>
                              <div
                                className={cn(
                                  'grid overflow-hidden transition-[grid-template-rows] duration-300 ease-[cubic-bezier(0.4,0,0.2,1)]',
                                  collapsed && 'hidden'
                                )}
                                style={{ gridTemplateRows: fullServiceMetricasOpen ? '1fr' : '0fr' }}
                                onTransitionEnd={(e) => {
                                  if (e.target === e.currentTarget) indicator.measure();
                                }}
                              >
                                <div className="overflow-hidden">
                                  {fullServiceOwnMetricasItems.map((item) => (
                                    <SidebarMenuItem key={item.key}>
                                      <SidebarMenuButton
                                        asChild
                                        size="sm"
                                        isActive={activeKey === item.key}
                                        className={cn('relative z-10 pl-8 transition-colors duration-300 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:pl-0', activeBg)}
                                        ref={registerRef(item.key)}
                                      >
                                        <NavLink to={item.url} className="flex items-center justify-start group-data-[collapsible=icon]:justify-center w-full">
                                          <span className="group-data-[collapsible=icon]:hidden">{item.title}</span>
                                        </NavLink>
                                      </SidebarMenuButton>
                                    </SidebarMenuItem>
                                  ))}
                                </div>
                              </div>
                            </>
                          )}
                        </SidebarMenu>
                      </SidebarGroupContent>
                    </SidebarGroup>
                  )
                )}

                {/* Métricas Generales: la misma para todos los roles — solo Empresas. */}
                <SidebarGroup className="group-data-[collapsible=icon]:py-0">
                  <SidebarGroupLabel>Métricas Generales</SidebarGroupLabel>
                  <SidebarGroupContent>
                    <SidebarMenu>
                      <NavMenuItem
                        item={metricasGeneralesItem}
                        isActive={activeKey === metricasGeneralesItem.key}
                        activeBg={activeBg}
                        itemRef={registerRef(metricasGeneralesItem.key)}
                      />
                    </SidebarMenu>
                  </SidebarGroupContent>
                </SidebarGroup>
              </div>
            )}
          </SidebarContent>

          {/* min-h-0 + overflow-y-auto: con el acordeón de Configuración abierto el
              footer crece; en pantallas muy bajas se desplaza internamente en vez
              de desbordar el sidebar o cortar opciones. */}
          <SidebarFooter ref={sidebarFooterRef} className="border-t border-sidebar-border gap-2 min-h-0 overflow-y-auto overflow-x-hidden shrink-0">
            {currentUser && (() => {
              const email = currentUser.email || '';
              const miRegistro = allowedUsers.find((u) => u.id === email.toLowerCase());
              const nombre = miRegistro?.nombre || currentUser.displayName || email;
              const avatarUrl = miRegistro?.fotoUrl || currentUser.photoURL || null;

              return (
                <NavLink
                  to="/perfil"
                  title="Ver mi perfil"
                  className={({ isActive }) =>
                    cn(
                      'flex items-center gap-2 rounded-md px-2 py-1.5 transition-colors hover:bg-sidebar-accent',
                      collapsed && 'justify-center px-0',
                      isActive && 'bg-sidebar-accent',
                    )
                  }
                >
                  <div className="h-7 w-7 shrink-0 overflow-hidden rounded-full bg-sidebar-primary/15 text-sidebar-primary flex items-center justify-center text-xs font-bold uppercase">
                    {avatarUrl ? (
                      <img src={avatarUrl} alt={nombre} className="h-full w-full object-cover" />
                    ) : (
                      nombre.charAt(0) || 'U'
                    )}
                  </div>
                  {!collapsed && (
                    <div className="min-w-0 flex-1 text-left">
                      {/* text-foreground/text-muted-foreground (no text-sidebar-foreground):
                          el resto del sidebar usa azul celeste por defecto, pero este bloque de
                          perfil debe seguir el negro/blanco normal del tema (pedido explícito),
                          con el nombre en negrita. */}
                      <p className="text-xs font-bold text-foreground truncate" title={nombre}>
                        {nombre}
                      </p>
                      <p className="text-[11px] text-muted-foreground truncate" title={email}>
                        {email}
                      </p>
                    </div>
                  )}
                </NavLink>
              );
            })()}
            <SidebarMenu>
              {/* Configuración: acordeón abriendo hacia arriba */}
              {filteredConfiguracionItems.length > 0 && (
                <div className="relative flex flex-col gap-1">
                  <div
                    className={cn(
                      'grid overflow-hidden transition-[grid-template-rows] duration-300 ease-[cubic-bezier(0.4,0,0.2,1)]',
                      collapsed && 'hidden'
                    )}
                    style={{ gridTemplateRows: configOpen ? '1fr' : '0fr' }}
                    onTransitionEnd={(e) => {
                      if (e.target === e.currentTarget) {
                        indicator.measure();
                      }
                    }}
                  >
                    <div className="overflow-hidden">
                      {filteredConfiguracionItems.map((item) => (
                        <SidebarMenuItem key={item.key}>
                          <SidebarMenuButton
                            asChild
                            size="sm"
                            isActive={activeKey === item.key}
                            className={cn('relative z-10 pl-8 transition-colors duration-300 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:pl-0', activeBg)}
                            ref={registerRef(item.key)}
                          >
                            <NavLink to={item.url} className="flex items-center justify-start group-data-[collapsible=icon]:justify-center w-full">
                              <span className="group-data-[collapsible=icon]:hidden">{item.title}</span>
                            </NavLink>
                          </SidebarMenuButton>
                        </SidebarMenuItem>
                      ))}
                    </div>
                  </div>

                  <SidebarMenuItem>
                    <SidebarMenuButton
                      isActive={activeKey === 'configuracion'}
                      tooltip="Configuración"
                      onClick={() => setConfigOpen((v) => !v)}
                      className={cn('relative z-10 transition-colors duration-300 justify-between group-data-[collapsible=icon]:justify-center', activeBg)}
                      ref={registerRef('configuracion')}
                    >
                      <span className="flex items-center gap-2 group-data-[collapsible=icon]:justify-center">
                        <Settings className={cn('h-5 w-5 shrink-0', activeKey !== 'configuracion' && 'text-sidebar-primary')} />
                        <span className="group-data-[collapsible=icon]:hidden">Configuración</span>
                      </span>
                      {!collapsed && (
                        <ChevronRight
                          className={cn('h-4 w-4 opacity-60 transition-transform duration-200 ease-linear', activeKey !== 'configuracion' && 'text-sidebar-primary', configOpen && '-rotate-90')}
                        />
                      )}
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                </div>
              )}
              <SidebarMenuItem>
                <SidebarMenuButton
                  onClick={() => logout()}
                  tooltip="Cerrar Sesión"
                  className="text-destructive hover:text-destructive hover:bg-destructive/10 relative z-10"
                >
                  <LogOut className="h-5 w-5" />
                  <span>Cerrar Sesión</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarFooter>
        </div>
      </Sidebar>
    </div>
  );
}

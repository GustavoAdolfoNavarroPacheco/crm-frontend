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
  LucideIcon,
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
import { Separator } from '@/components/ui/separator';
import { cn } from '@/lib/utils';
import { useAuth } from '@/contexts/AuthContext';
import { ROLE_LABELS, RoleSlug, isIaAcademyUsuariosAdmin } from '@/lib/permissions';

interface NavItem {
  key: string;
  title: string;
  url: string;
  icon: LucideIcon;
}

const empresasItem: NavItem = { key: 'empresas', title: 'Empresas', url: '/empresas', icon: Building2 };
const clientesItem: NavItem = { key: 'clientes', title: 'Clientes', url: '/clientes', icon: Users };

const iaAcademyDashboardItem: NavItem = { key: 'dashboard-ia-academy', title: 'Dashboard', url: '/ia-academy', icon: LayoutDashboard };
const iaAcademyFormacionesItem: NavItem = { key: 'formaciones-ia-academy', title: 'Formaciones', url: '/formaciones', icon: GraduationCap };
const iaAcademyCalendarioItem: NavItem = { key: 'calendario-ia-academy', title: 'Calendario', url: '/calendario', icon: CalendarDays };
const iaAcademyEstudiantesItem: NavItem = { key: 'estudiantes-ia-academy', title: 'Estudiantes', url: '/estudiantes', icon: Contact };
const iaAcademyPermisosItem = { key: 'config-permisos', title: 'Permisos', url: '/configuracion/permisos' };
const iaAcademyUsuariosItem: NavItem = { key: 'usuarios-ia-academy', title: 'Usuarios', url: '/usuarios', icon: UserCog };

// Ítems del desplegable "IA Academy ▾" que ven DEV/CEO/Coordinador de Operaciones (quienes
// supervisan el área sin ser ellos mismos el rol ia-academy) — mismo set que ve el propio
// rol ia-academy (más Usuarios, que para ellos siempre está incluido: no aplica la
// restricción por correo que sí aplica a los trainers del propio rol ia-academy).
const iaAcademyAdminItems = [
  iaAcademyDashboardItem,
  iaAcademyFormacionesItem,
  iaAcademyCalendarioItem,
  iaAcademyEstudiantesItem,
  iaAcademyPermisosItem,
  iaAcademyUsuariosItem,
];

// Ítems exclusivos de cada rol de área, mostrados bajo su propia sección
// ("IA Academy", etc.) en la barra lateral de los roles de solo-vista. Hoy solo
// IA Academy tiene módulos propios; los demás roles de área quedan sin esta
// sección hasta que tengan uno.
const areaSpecificItemsByRole: Partial<Record<RoleSlug, NavItem[]>> = {
  'ia-academy': [iaAcademyDashboardItem, iaAcademyFormacionesItem, iaAcademyCalendarioItem, iaAcademyEstudiantesItem],
};

// Módulos exclusivos del rol FullService. Cuando un rol admin (Dev, CEO,
// Coordinador de Operaciones) los ve, quedan agrupados dentro del desplegable
// "FullService ▾"; cuando el propio rol fullservice los ve, se muestran planos
// (ver mainMenuItems más abajo).
const fullServiceMainItems: NavItem[] = [
  { key: 'proyectos', title: 'Proyectos', url: '/proyectos', icon: FolderKanban },
  { key: 'facturacion', title: 'Facturación', url: '/facturacion', icon: Receipt },
  { key: 'cartera', title: 'Cartera', url: '/cartera', icon: Wallet },
  { key: 'proyeccion', title: 'Proyección', url: '/proyeccion', icon: BarChart3 },
  clientesItem,
  { key: 'chatbot', title: 'ChatBot', url: '/chatbot', icon: MessageSquare },
];

const mainMenuItems = [empresasItem, ...fullServiceMainItems];

const metricasEmpresasItem = { key: 'metricas-empresas', title: 'Empresas', url: '/metricas/empresas' };

// Misma métrica de Empresas, pero con ícono propio: en la barra de los roles de
// área ya no vive anidada bajo el desplegable "Métricas" (que trae su propio
// ícono), sino como ítem de primer nivel bajo la sección "Métricas Generales".
const metricasGeneralesItem: NavItem = { ...metricasEmpresasItem, icon: BarChart3 };

// Orden histórico mostrado a quien ve las 4 métricas juntas (rol fullservice plano):
// Proyectos, Empresas, Facturación, Comercial.
const metricasItems = [
  { key: 'metricas-proyectos', title: 'Proyectos', url: '/metricas/proyectos' },
  metricasEmpresasItem,
  { key: 'metricas-cartera', title: 'Facturación', url: '/metricas/cartera' },
  { key: 'metricas-comercial', title: 'Comercial', url: '/metricas/comercial' },
];

// Métricas exclusivas de FullService: se anidan dentro del desplegable
// "FullService ▾" para roles admin (con el título prefijado "Métricas ·" para
// no confundirlas con los módulos principales de arriba, p. ej. "Facturación").
const fullServiceMetricasItemsLabeled = metricasItems
  .filter((i) => i.key !== 'metricas-empresas')
  .map((i) => ({ ...i, title: `Métricas · ${i.title}` }));

const configuracionItems = [
  { key: 'config-categorias', title: 'Categorías y Sectores', url: '/configuracion/categorias' },
  { key: 'config-comerciales', title: 'Comerciales', url: '/configuracion/comerciales' },
  { key: 'config-lineas', title: 'Líneas', url: '/configuracion/lineas' },
  { key: 'config-metas', title: 'Metas', url: '/configuracion/metas' },
  iaAcademyPermisosItem,
  iaAcademyUsuariosItem,
  { key: 'config-usuarios', title: 'Usuarios', url: '/configuracion/usuarios' },
];

// Indicador que se desliza suavemente hacia el elemento activo, en vez de
// aparecer/desaparecer. Se mide con getBoundingClientRect() contra el
// contenedor relativo de la barra lateral completa, permitiendo que el indicador
// suba o baje fluidamente entre el menú principal y el acordeón de configuración.
function useSlidingIndicator(containerRef: React.RefObject<HTMLDivElement>, activeKey: string | null, deps: unknown[]) {
  const itemRefs = useRef<Record<string, HTMLElement | null>>({});
  const [style, setStyle] = useState({ top: 0, height: 0, opacity: 0 });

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
    setStyle((prev) => {
      if (
        Math.abs(prev.top - newTop) < 0.5 &&
        Math.abs(prev.height - newHeight) < 0.5 &&
        prev.opacity === 1
      ) {
        return prev;
      }
      return { top: newTop, height: newHeight, opacity: 1 };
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
  return {
    itemRefs,
    measure,
    top: collapsed && hasTarget ? style.top + (style.height - 36) / 2 : style.top,
    height: collapsed ? (hasTarget ? 36 : 0) : style.height,
    opacity: style.opacity,
  };
}

// El "pill" único que resalta el apartado activo en toda la barra lateral.
function SlidingIndicator({
  collapsed,
  top,
  height,
  opacity,
}: {
  collapsed: boolean;
  top: number;
  height: number;
  opacity: number;
}) {
  return (
    <div
      className={cn(
        // Mismo easing lineal que el propio panel del sidebar (transition-[width]
        // duration-200 ease-linear en Sidebar) para arrancar en simultáneo al
        // expandir/colapsar, pero más rápido (120ms) que los 200ms del panel — el
        // indicador debe sentirse ágil, no arrastrarse al mismo ritmo que el ancho.
        'absolute bg-sidebar-primary transition-all duration-[120ms] ease-linear pointer-events-none z-0',
        collapsed ? 'left-[10px] right-[10px] rounded-lg' : 'left-2 right-2 rounded-md'
      )}
      style={{ top, height, opacity }}
    />
  );
}

export function AppSidebar() {
  const { state, setOpen, isMobile } = useSidebar();
  const { logout, currentUser, isCotizador, canModify, canManageUsers, hasRestrictedView, roles } = useAuth();
  const collapsed = state === 'collapsed';
  const location = useLocation();

  const isActivePath = (path: string) => location.pathname === path || location.pathname.startsWith(path + '/');

  // El rol fullservice sigue viendo su menú plano, igual que hoy. Los demás roles de
  // acceso total (dev, ceo, coordinador-operaciones) "supervisan" ese departamento
  // desde el desplegable "FullService ▾" en vez de verlo como ítems planos.
  const isFullServiceRole = roles.includes('fullservice');
  const isAdminGrouped = canModify && !isFullServiceRole;

  const isMetricasRouteRaw = location.pathname.startsWith('/metricas');
  const isMetricasEmpresasRoute = location.pathname.startsWith('/metricas/empresas');
  // "/usuarios" (Usuarios de IA Academy) vive fuera de "/configuracion" mismo pero se
  // gestiona dentro del acordeón de Configuración para el rol ia-academy — se trata como
  // ruta de Configuración aquí; para los roles admin, isIaAcademyAdminRoute (más abajo,
  // que también matchea "/usuarios") se revisa primero y gana.
  const isConfiguracionRoute = location.pathname.startsWith('/configuracion') || location.pathname.startsWith('/usuarios');
  const isFullServiceMainRoute = fullServiceMainItems.some((i) => location.pathname.startsWith(i.url));
  const isFullServiceMetricsRoute = isMetricasRouteRaw && !isMetricasEmpresasRoute;
  const isIaAcademyAdminRoute =
    isAdminGrouped && iaAcademyAdminItems.some((i) => location.pathname.startsWith(i.url));

  // Para roles admin, "Métricas" solo cubre /metricas/empresas: las otras 3 rutas de
  // métricas ahora viven dentro del desplegable FullService.
  const isMetricasRoute = isAdminGrouped ? isMetricasEmpresasRoute : isMetricasRouteRaw;
  const isFullServiceRoute = isAdminGrouped && (isFullServiceMainRoute || isFullServiceMetricsRoute);

  const [metricasOpen, setMetricasOpen] = useState(isMetricasRoute);
  useEffect(() => {
    if (isMetricasRoute) setMetricasOpen(true);
  }, [isMetricasRoute]);

  // Configuración no debe abrirse para /configuracion/permisos en la vista admin: esa ruta
  // vive dentro del desplegable "IA Academy ▾" para DEV/CEO/Coordinador de Operaciones.
  const [configOpen, setConfigOpen] = useState(isConfiguracionRoute && !isIaAcademyAdminRoute);
  useEffect(() => {
    if (isConfiguracionRoute && !isIaAcademyAdminRoute) setConfigOpen(true);
  }, [isConfiguracionRoute, isIaAcademyAdminRoute]);

  const [fullServiceOpen, setFullServiceOpen] = useState(isFullServiceRoute);
  useEffect(() => {
    if (isFullServiceRoute) setFullServiceOpen(true);
  }, [isFullServiceRoute]);

  const [iaAcademyOpen, setIaAcademyOpen] = useState(isIaAcademyAdminRoute);
  useEffect(() => {
    if (isIaAcademyAdminRoute) setIaAcademyOpen(true);
  }, [isIaAcademyAdminRoute]);

  // Con acceso total + rol fullservice: menú principal completo y plano (ajustado por
  // Cotizador), igual que siempre. Con acceso total y rol admin (sin fullservice): solo
  // Empresas arriba, Dashboard/Formaciones/Permisos de IA Academy viven en su propio
  // desplegable ("IA Academy ▾", debajo de "FullService ▾"). Con solo roles de solo-vista:
  // únicamente "Empresas". Sin ninguno de los tres: nada.
  const showIaAcademyDashboard = (canModify || roles.includes('ia-academy')) && !isAdminGrouped;

  const filteredMainMenu = [
    ...(showIaAcademyDashboard ? [iaAcademyDashboardItem, iaAcademyFormacionesItem, iaAcademyCalendarioItem, iaAcademyEstudiantesItem] : []),
    ...(isFullServiceRole && canModify
      ? mainMenuItems.filter((i) => !isCotizador || ['proyectos', 'facturacion', 'proyeccion'].includes(i.key))
      : canModify || hasRestrictedView
        ? [empresasItem]
        : []),
  ];

  // Ítems del desplegable "IA Academy ▾": solo para roles admin (DEV, CEO, Coordinador de
  // Operaciones) — el propio rol ia-academy ya los ve aplanados en su sección de área.
  const filteredIaAcademyAdminItems = isAdminGrouped ? iaAcademyAdminItems : [];

  const filteredMetricasItems = isFullServiceRole && canModify
    ? metricasItems
    : canModify || hasRestrictedView
      ? [metricasEmpresasItem]
      : [];

  // Ítems del desplegable "FullService ▾": los 6 módulos exclusivos + sus 3 métricas
  // anidadas (con título prefijado para distinguirlas de los módulos de arriba).
  const filteredFullServiceItems = isAdminGrouped
    ? [...fullServiceMainItems, ...fullServiceMetricasItemsLabeled]
    : [];

  // Permisos (revisión de solicitudes de trainers) es exclusivo de IA Academy y de quienes
  // supervisan esa área (DEV, CEO, Coordinador de Operaciones) — ni el resto de acceso total
  // (FullService) ni los demás roles de solo-vista lo ven. Para los roles admin vive dentro
  // del desplegable "IA Academy ▾" (filteredIaAcademyAdminItems), no aquí — de ahí el
  // "&& !isAdminGrouped" para no mostrarlo dos veces.
  const canSeePermisos = roles.includes('ia-academy') || roles.some((r) => ['dev', 'ceo', 'coordinador-operaciones'].includes(r));

  // Usuarios de IA Academy: mismo patrón que Permisos, pero además restringido por correo —
  // dentro del rol ia-academy solo los admins del área (por correo) lo ven, no los trainers.
  const canSeeUsuariosIaAcademy = roles.includes('ia-academy') && isIaAcademyUsuariosAdmin(currentUser?.email);

  // "Usuarios" (config-usuarios) es visible para quien gestiona usuarios; el resto de los
  // sub-ítems de Configuración son exclusivos de acceso total (salvo Permisos y Usuarios de
  // IA Academy, que tienen su propia regla arriba).
  const filteredConfiguracionItems = canModify
    ? configuracionItems.filter((i) => {
        if (i.key === 'config-usuarios') return canManageUsers;
        if (i.key === 'config-permisos') return canSeePermisos && !isAdminGrouped;
        if (i.key === 'usuarios-ia-academy') return canSeeUsuariosIaAcademy && !isAdminGrouped;
        return true;
      })
    : hasRestrictedView
      ? configuracionItems.filter(
          (i) => (i.key === 'config-permisos' && canSeePermisos) || (i.key === 'usuarios-ia-academy' && canSeeUsuariosIaAcademy),
        )
      : [];

  // Barra lateral de los roles de área (solo-vista): 3 secciones fijas —
  // Apartados Generales (Empresas, Clientes), la sección propia del área
  // (vacía si el rol aún no tiene módulo propio) y Métricas Generales.
  const areaRolesWithItems = roles.filter((r) => (areaSpecificItemsByRole[r]?.length ?? 0) > 0);
  const areaItems = areaRolesWithItems.flatMap((r) => areaSpecificItemsByRole[r] ?? []);
  const areaLabel = areaRolesWithItems.map((r) => ROLE_LABELS[r]).join(' · ');
  const restrictedFlatItems = [empresasItem, clientesItem, ...areaItems, metricasGeneralesItem];

  const activeKey = useMemo(() => {
    // IA Academy admin (/configuracion/permisos incluida) se revisa antes que Configuración:
    // para DEV/CEO/Coordinador de Operaciones esa ruta vive en el desplegable "IA Academy ▾",
    // no en el acordeón de Configuración del footer.
    if (isIaAcademyAdminRoute) {
      if (collapsed || !iaAcademyOpen) return 'ia-academy-admin';
      const sub = filteredIaAcademyAdminItems.find((i) => isActivePath(i.url));
      return sub ? sub.key : 'ia-academy-admin';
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
    if (hasRestrictedView) {
      const match = restrictedFlatItems.find((i) => isActivePath(i.url));
      return match ? match.key : null;
    }
    if (isFullServiceRoute) {
      if (collapsed || !fullServiceOpen) return 'fullservice';
      const sub = filteredFullServiceItems.find((i) => isActivePath(i.url));
      return sub ? sub.key : 'fullservice';
    }
    if (isMetricasRoute) {
      if (collapsed || !metricasOpen) return 'metricas';
      const sub = filteredMetricasItems.find((m) => isActivePath(m.url));
      return sub ? sub.key : 'metricas';
    }
    const main = filteredMainMenu.find((i) => isActivePath(i.url));
    return main ? main.key : null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname, isCotizador, canModify, canManageUsers, hasRestrictedView, isFullServiceRole, collapsed, metricasOpen, configOpen, fullServiceOpen, iaAcademyOpen]);

  // Un solo contenedor para toda la barra lateral (Content + Footer).
  // Esto permite que el indicador viaje arriba y abajo fluidamente.
  const sidebarContainerRef = useRef<HTMLDivElement>(null);
  const indicator = useIndicatorGeometry(sidebarContainerRef, activeKey, collapsed, [metricasOpen, configOpen, fullServiceOpen, iaAcademyOpen, collapsed]);

  // Siempre texto/ícono claro sobre el indicador activo
  const activeBg = 'data-[active=true]:bg-transparent data-[active=true]:text-sidebar-primary-foreground';

  // Expansión al pasar el mouse por encima
  const handleMouseEnter = () => { if (!isMobile) setOpen(true); };
  const handleMouseLeave = () => { if (!isMobile) setOpen(false); };

  return (
    <div onMouseEnter={handleMouseEnter} onMouseLeave={handleMouseLeave}>
      <Sidebar collapsible="icon" expandOnHover headerOffset="4rem" className="border-r border-sidebar-border">
        <div ref={sidebarContainerRef} className="relative flex flex-col h-full w-full overflow-hidden">
          <SlidingIndicator
            collapsed={collapsed}
            top={indicator.top}
            height={indicator.height}
            opacity={indicator.opacity}
          />
          <SidebarContent className="pt-4 flex-1">
            {hasRestrictedView ? (
              // Contenedor propio (en vez del <SidebarContent> gap-2 de siempre) para poder
              // igualar, solo en modo colapsado, el espacio entre secciones al gap-1 (4px) que
              // ya usa cada SidebarMenu entre íconos — así todos quedan separados lo mismo.
              // Los SidebarGroup de abajo solo anulan el padding VERTICAL (py-0) al colapsar,
              // nunca el horizontal: si se anula con p-0 los íconos se desplazan respecto a
              // los del footer (que sí conservan su padding-left), rompiendo el eje vertical.
              <div className="flex flex-col gap-2 group-data-[collapsible=icon]:gap-1">
                {/* Apartados Generales: comunes a todos los roles de área. */}
                <SidebarGroup className="group-data-[collapsible=icon]:py-0">
                  <SidebarGroupLabel>Apartados Generales</SidebarGroupLabel>
                  <SidebarGroupContent>
                    <SidebarMenu>
                      {[empresasItem, clientesItem].map((item) => (
                        <SidebarMenuItem key={item.key}>
                          <SidebarMenuButton
                            asChild
                            isActive={activeKey === item.key}
                            tooltip={item.title}
                            className={cn('relative z-10 transition-colors duration-300 group-data-[collapsible=icon]:justify-center', activeBg)}
                            ref={(el) => { indicator.itemRefs.current[item.key] = el; }}
                          >
                            <NavLink to={item.url} aria-label={item.title} className="flex items-center justify-start group-data-[collapsible=icon]:justify-center w-full">
                              <item.icon className="h-5 w-5 shrink-0" />
                              <span className="group-data-[collapsible=icon]:hidden">{item.title}</span>
                            </NavLink>
                          </SidebarMenuButton>
                        </SidebarMenuItem>
                      ))}
                    </SidebarMenu>
                  </SidebarGroupContent>
                </SidebarGroup>

                {/* Sección propia del área (oculta si el rol todavía no tiene módulo propio). */}
                {areaItems.length > 0 && (
                  <SidebarGroup className="group-data-[collapsible=icon]:py-0">
                    <SidebarGroupLabel>{areaLabel}</SidebarGroupLabel>
                    <SidebarGroupContent>
                      <SidebarMenu>
                        {areaItems.map((item) => (
                          <SidebarMenuItem key={item.key}>
                            <SidebarMenuButton
                              asChild
                              isActive={activeKey === item.key}
                              tooltip={item.title}
                              className={cn('relative z-10 transition-colors duration-300 group-data-[collapsible=icon]:justify-center', activeBg)}
                              ref={(el) => { indicator.itemRefs.current[item.key] = el; }}
                            >
                              <NavLink to={item.url} aria-label={item.title} className="flex items-center justify-start group-data-[collapsible=icon]:justify-center w-full">
                                <item.icon className="h-5 w-5 shrink-0" />
                                <span className="group-data-[collapsible=icon]:hidden">{item.title}</span>
                              </NavLink>
                            </SidebarMenuButton>
                          </SidebarMenuItem>
                        ))}
                      </SidebarMenu>
                    </SidebarGroupContent>
                  </SidebarGroup>
                )}

                {/* Métricas Generales: hoy solo Empresas: el resto de métricas son exclusivas de FullService. */}
                <SidebarGroup className="group-data-[collapsible=icon]:py-0">
                  <SidebarGroupLabel>Métricas Generales</SidebarGroupLabel>
                  <SidebarGroupContent>
                    <SidebarMenu>
                      <SidebarMenuItem key={metricasGeneralesItem.key}>
                        <SidebarMenuButton
                          asChild
                          isActive={activeKey === metricasGeneralesItem.key}
                          tooltip={metricasGeneralesItem.title}
                          className={cn('relative z-10 transition-colors duration-300 group-data-[collapsible=icon]:justify-center', activeBg)}
                          ref={(el) => { indicator.itemRefs.current[metricasGeneralesItem.key] = el; }}
                        >
                          <NavLink to={metricasGeneralesItem.url} aria-label={metricasGeneralesItem.title} className="flex items-center justify-start group-data-[collapsible=icon]:justify-center w-full">
                            <metricasGeneralesItem.icon className="h-5 w-5 shrink-0" />
                            <span className="group-data-[collapsible=icon]:hidden">{metricasGeneralesItem.title}</span>
                          </NavLink>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    </SidebarMenu>
                  </SidebarGroupContent>
                </SidebarGroup>
              </div>
            ) : (
            <SidebarGroup>
              <SidebarGroupContent>
                <SidebarMenu>
                  {filteredMainMenu.map((item) => (
                    <SidebarMenuItem key={item.key}>
                      <SidebarMenuButton
                        asChild
                        isActive={activeKey === item.key}
                        tooltip={item.title}
                        className={cn('relative z-10 transition-colors duration-300 group-data-[collapsible=icon]:justify-center', activeBg)}
                        ref={(el) => { indicator.itemRefs.current[item.key] = el; }}
                      >
                        <NavLink to={item.url} aria-label={item.title} className="flex items-center justify-start group-data-[collapsible=icon]:justify-center w-full">
                          <item.icon className="h-5 w-5 shrink-0" />
                          <span className="group-data-[collapsible=icon]:hidden">{item.title}</span>
                        </NavLink>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}

                  {/* Métricas: grupo expandible (oculto si no hay ningún sub-ítem visible) */}
                  {filteredMetricasItems.length > 0 && (
                  <SidebarMenuItem>
                    <SidebarMenuButton
                      isActive={activeKey === 'metricas'}
                      tooltip="Métricas"
                      onClick={() => setMetricasOpen((v) => !v)}
                      className={cn('relative z-10 transition-colors duration-300 justify-between group-data-[collapsible=icon]:justify-center', activeBg)}
                      ref={(el) => { indicator.itemRefs.current['metricas'] = el; }}
                    >
                      <span className="flex items-center gap-2 group-data-[collapsible=icon]:justify-center">
                        <BarChart3 className="h-5 w-5 shrink-0" />
                        <span className="group-data-[collapsible=icon]:hidden">Métricas</span>
                      </span>
                      {!collapsed && (
                        <ChevronRight
                          className={cn('h-4 w-4 opacity-60 transition-transform duration-200 ease-linear', metricasOpen && 'rotate-90')}
                        />
                      )}
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                  )}

                  {filteredMetricasItems.length > 0 && (
                  <div
                    className={cn(
                      'grid overflow-hidden transition-[grid-template-rows] duration-300 ease-[cubic-bezier(0.4,0,0.2,1)]',
                      collapsed && 'hidden'
                    )}
                    style={{ gridTemplateRows: metricasOpen ? '1fr' : '0fr' }}
                    onTransitionEnd={(e) => {
                      if (e.target === e.currentTarget) {
                        indicator.measure();
                      }
                    }}
                  >
                    <div className="overflow-hidden">
                      {filteredMetricasItems.map((item) => (
                        <SidebarMenuItem key={item.key}>
                          <SidebarMenuButton
                            asChild
                            size="sm"
                            isActive={activeKey === item.key}
                            className={cn('relative z-10 pl-8 transition-colors duration-300 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:pl-0', activeBg)}
                            ref={(el) => { indicator.itemRefs.current[item.key] = el; }}
                          >
                            <NavLink to={item.url} className="flex items-center justify-start group-data-[collapsible=icon]:justify-center w-full">
                              <span className="group-data-[collapsible=icon]:hidden">{item.title}</span>
                            </NavLink>
                          </SidebarMenuButton>
                        </SidebarMenuItem>
                      ))}
                    </div>
                  </div>
                  )}

                  {/* Separador antes del desplegable "FullService", solo para roles admin
                      (Dev, CEO, Coordinador de Operaciones) que no son ellos mismos FullService */}
                  {filteredFullServiceItems.length > 0 && (
                    <Separator className="my-2 group-data-[collapsible=icon]:mx-auto group-data-[collapsible=icon]:w-6" />
                  )}

                  {/* FullService: grupo expandible con los módulos y métricas exclusivos del rol FullService */}
                  {filteredFullServiceItems.length > 0 && (
                  <SidebarMenuItem>
                    <SidebarMenuButton
                      isActive={activeKey === 'fullservice'}
                      tooltip="FullService"
                      onClick={() => setFullServiceOpen((v) => !v)}
                      className={cn('relative z-10 transition-colors duration-300 justify-between group-data-[collapsible=icon]:justify-center', activeBg)}
                      ref={(el) => { indicator.itemRefs.current['fullservice'] = el; }}
                    >
                      <span className="flex items-center gap-2 group-data-[collapsible=icon]:justify-center">
                        <FolderKanban className="h-5 w-5 shrink-0" />
                        <span className="group-data-[collapsible=icon]:hidden">FullService</span>
                      </span>
                      {!collapsed && (
                        <ChevronRight
                          className={cn('h-4 w-4 opacity-60 transition-transform duration-200 ease-linear', fullServiceOpen && 'rotate-90')}
                        />
                      )}
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                  )}

                  {filteredFullServiceItems.length > 0 && (
                  <div
                    className={cn(
                      'grid overflow-hidden transition-[grid-template-rows] duration-300 ease-[cubic-bezier(0.4,0,0.2,1)]',
                      collapsed && 'hidden'
                    )}
                    style={{ gridTemplateRows: fullServiceOpen ? '1fr' : '0fr' }}
                    onTransitionEnd={(e) => {
                      if (e.target === e.currentTarget) {
                        indicator.measure();
                      }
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
                            ref={(el) => { indicator.itemRefs.current[item.key] = el; }}
                          >
                            <NavLink to={item.url} className="flex items-center justify-start group-data-[collapsible=icon]:justify-center w-full">
                              <span className="group-data-[collapsible=icon]:hidden">{item.title}</span>
                            </NavLink>
                          </SidebarMenuButton>
                        </SidebarMenuItem>
                      ))}
                    </div>
                  </div>
                  )}

                  {/* IA Academy: grupo expandible con Dashboard, Formaciones y Permisos, debajo de
                      "FullService ▾" — solo para DEV/CEO/Coordinador de Operaciones. */}
                  {filteredIaAcademyAdminItems.length > 0 && (
                  <SidebarMenuItem>
                    <SidebarMenuButton
                      isActive={activeKey === 'ia-academy-admin'}
                      tooltip="IA Academy"
                      onClick={() => setIaAcademyOpen((v) => !v)}
                      className={cn('relative z-10 transition-colors duration-300 justify-between group-data-[collapsible=icon]:justify-center', activeBg)}
                      ref={(el) => { indicator.itemRefs.current['ia-academy-admin'] = el; }}
                    >
                      <span className="flex items-center gap-2 group-data-[collapsible=icon]:justify-center">
                        <GraduationCap className="h-5 w-5 shrink-0" />
                        <span className="group-data-[collapsible=icon]:hidden">IA Academy</span>
                      </span>
                      {!collapsed && (
                        <ChevronRight
                          className={cn('h-4 w-4 opacity-60 transition-transform duration-200 ease-linear', iaAcademyOpen && 'rotate-90')}
                        />
                      )}
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                  )}

                  {filteredIaAcademyAdminItems.length > 0 && (
                  <div
                    className={cn(
                      'grid overflow-hidden transition-[grid-template-rows] duration-300 ease-[cubic-bezier(0.4,0,0.2,1)]',
                      collapsed && 'hidden'
                    )}
                    style={{ gridTemplateRows: iaAcademyOpen ? '1fr' : '0fr' }}
                    onTransitionEnd={(e) => {
                      if (e.target === e.currentTarget) {
                        indicator.measure();
                      }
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
                            ref={(el) => { indicator.itemRefs.current[item.key] = el; }}
                          >
                            <NavLink to={item.url} className="flex items-center justify-start group-data-[collapsible=icon]:justify-center w-full">
                              <span className="group-data-[collapsible=icon]:hidden">{item.title}</span>
                            </NavLink>
                          </SidebarMenuButton>
                        </SidebarMenuItem>
                      ))}
                    </div>
                  </div>
                  )}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
            )}
          </SidebarContent>

          {/* min-h-0 + overflow-y-auto: con el acordeón de Configuración abierto el
              footer crece; en pantallas muy bajas se desplaza internamente en vez
              de desbordar el sidebar o cortar opciones. */}
          <SidebarFooter className="border-t border-sidebar-border gap-2 min-h-0 overflow-y-auto overflow-x-hidden shrink-0">
            {currentUser && (
              <div className={cn('flex items-center gap-2 px-2 py-1.5', collapsed && 'justify-center px-0')}>
                <div className="h-7 w-7 shrink-0 rounded-full bg-sidebar-primary/15 text-sidebar-primary flex items-center justify-center text-xs font-bold uppercase">
                  {currentUser.email?.charAt(0) || 'U'}
                </div>
                {!collapsed && (
                  <p className="text-xs text-sidebar-foreground/80 truncate" title={currentUser.email || ''}>
                    {currentUser.email}
                  </p>
                )}
              </div>
            )}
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
                            ref={(el) => { indicator.itemRefs.current[item.key] = el; }}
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
                      ref={(el) => { indicator.itemRefs.current['configuracion'] = el; }}
                    >
                      <span className="flex items-center gap-2 group-data-[collapsible=icon]:justify-center">
                        <Settings className="h-5 w-5 shrink-0" />
                        <span className="group-data-[collapsible=icon]:hidden">Configuración</span>
                      </span>
                      {!collapsed && (
                        <ChevronRight
                          className={cn('h-4 w-4 opacity-60 transition-transform duration-200 ease-linear', configOpen && '-rotate-90')}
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

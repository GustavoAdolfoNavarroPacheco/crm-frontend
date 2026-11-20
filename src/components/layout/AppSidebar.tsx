import { useEffect, useMemo, useRef, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { Building2, FolderKanban, BarChart3, Settings, LogOut, ChevronRight, GraduationCap, Briefcase, Network } from 'lucide-react';
import { Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupContent, SidebarGroupLabel, SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebar } from '@/components/ui/sidebar';
import { cn } from '@/lib/utils';
import { useAuth } from '@/contexts/AuthContext';
import { useData } from '@/contexts/DataContext';
import { useSmoothScroll } from '@/hooks/useSmoothScroll';
import { AREAS_USUARIOS, ROLE_LABELS, RoleSlug, canAccessModule, hasFullAccess } from '@/lib/permissions';
import { NavItem, direccionItem, empresasItem, clientesItem, orbitItem, areaSpecificItemsByRole, fullServiceMetricasItemsLabeled, techLeapSupervisorItems, hubuxSupervisorItems, redCampusSupervisorItems, iaAcademyAdminItems, RUTAS_RAIZ_DE_AREA, fullServiceMainItems, fullServiceCatalogoItems, fullServiceUsuariosItem, USUARIOS_AREA_URLS, metricasGeneralesItem, fullServiceOwnMetricasItems, FULL_SERVICE_METRICAS_URLS, FULL_SERVICE_CATALOGO_URLS, configuracionItems } from './navegacionSidebar';
import { SlidingIndicator, NavMenuItem } from './IndicadorSidebar';
import { AcordeonArea } from './AcordeonAreaSidebar';
import { useIndicatorGeometry } from './useIndicadorSidebar';



export function AppSidebar() {
  const { state, setOpen, isMobile, setOpenMobile } = useSidebar();
  const { logout, currentUser, isCotizador, canModify, canManageUsers, hasRestrictedView, roles } = useAuth();
  const { allowedUsers } = useData();
  // En celular la barra va dentro de un panel (Sheet) y siempre se muestra completa: `state` (colapsada/expandida) solo describe
  // la barra de escritorio, que arranca colapsada. Sin esta salvedad, los desplegables y sus flechas quedaban ocultos en el panel.
  const collapsed = state === 'collapsed' && !isMobile;
  const location = useLocation();

  // En celular, al navegar a un apartado el panel se cierra para dejar ver la página.
  useEffect(() => {
    if (isMobile) setOpenMobile(false);
  }, [location.pathname, isMobile, setOpenMobile]);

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
  const isAdminSupervisor = hasFullAccess(roles);
  const hasAnyAccess = canModify || hasRestrictedView;
  // Apartados Generales: Orbit solo aparece para quien tiene acceso a alguna de las cuatro áreas.
  // Dirección va primero, y solo para quien supervisa las cinco áreas. No vive dentro de un
  // acordeón de área: es el corte transversal, no el dashboard de una sola.
  const apartadosGenerales: NavItem[] = [
    ...(isAdminSupervisor ? [direccionItem] : []),
    empresasItem,
    clientesItem,
    ...(canAccessModule(roles, 'orbit') ? [orbitItem] : []),
  ];
  // Vista propia del rol fullservice (no supervisor): sus 3 métricas van en su propio
  // desplegable anidado "Métricas ▾" — para DEV/CEO/Coordinador de Operaciones no cambia nada.
  const isFullServiceOwnView = !isAdminSupervisor && roles.includes('fullservice');

  const isMetricasEmpresasRoute = location.pathname.startsWith('/metricas/empresas');
  // "/ia-academy/usuarios" (Usuarios de IA Academy) vive fuera de "/configuracion" mismo pero
  // se gestiona dentro del acordeón de Configuración para el rol ia-academy — se trata como
  // ruta de Configuración aquí, igual que el «Usuarios» de las demás áreas y
  // "/fullservice/catalogos" (Catálogos y metas), pero SOLO para quien NO supervisa
  // (DEV/CEO/Coordinador de Operaciones): para esos roles todas esas rutas siguen siendo del
  // desplegable de su área en "Áreas" (ver fullServiceCatalogoItems y filteredFullServiceItems).
  // Contarlas como Configuración también para quien supervisa abría ese acordeón sin motivo, y en
  // "/fullservice/usuarios" —que no tiene un desplegable que la reclame antes— dejaba el
  // indicador en "Configuración" en vez de en «Usuarios» de FullService.
  const isConfiguracionRoute =
    location.pathname.startsWith('/configuracion') ||
    (!isAdminSupervisor && USUARIOS_AREA_URLS.some((u) => location.pathname.startsWith(u))) ||
    (!isAdminSupervisor && FULL_SERVICE_CATALOGO_URLS.some((u) => location.pathname.startsWith(u)));
  const isFullServiceMainRoute = fullServiceMainItems.some((i) => location.pathname.startsWith(i.url));
  const isFullServiceMetricsRoute = FULL_SERVICE_METRICAS_URLS.some((u) => location.pathname.startsWith(u));
  const isFullServiceAreaRoute = isFullServiceMainRoute || isFullServiceMetricsRoute;
  const isIaAcademyAdminRoute =
    isAdminSupervisor && iaAcademyAdminItems.some((i) => location.pathname.startsWith(i.url));
  const isTechLeapAdminRoute =
    isAdminSupervisor && techLeapSupervisorItems.some((i) => location.pathname.startsWith(i.url));
  const isHubuxAdminRoute =
    isAdminSupervisor && hubuxSupervisorItems.some((i) => location.pathname.startsWith(i.url));
  const isRedCampusAdminRoute =
    isAdminSupervisor && redCampusSupervisorItems.some((i) => location.pathname.startsWith(i.url));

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

  const [redCampusOpen, setRedCampusOpen] = useState(isRedCampusAdminRoute);
  useEffect(() => {
    if (isRedCampusAdminRoute) setRedCampusOpen(true);
  }, [isRedCampusAdminRoute]);

  const [fullServiceMetricasOpen, setFullServiceMetricasOpen] = useState(isFullServiceOwnView && isFullServiceMetricsRoute);
  useEffect(() => {
    if (isFullServiceOwnView && isFullServiceMetricsRoute) setFullServiceMetricasOpen(true);
  }, [isFullServiceOwnView, isFullServiceMetricsRoute]);

  // Ítems del desplegable "IA Academy ▾" dentro de "Áreas": solo para DEV/CEO/Coordinador de
  // Operaciones — el propio rol ia-academy ya los ve aplanados en su sección de área.
  const filteredIaAcademyAdminItems = isAdminSupervisor ? iaAcademyAdminItems : [];

  // Ítems del desplegable "FullService ▾" dentro de "Áreas": los módulos exclusivos, sus 3
  // métricas anidadas y sus catálogos (Categorías, Comerciales, Líneas, Metas). Sin filtro de
  // Cotizador — ese rol es exclusivo de fullservice, nunca de un admin.
  const filteredFullServiceItems = isAdminSupervisor
    ? [...fullServiceMainItems, ...fullServiceMetricasItemsLabeled, ...fullServiceCatalogoItems, fullServiceUsuariosItem]
    : [];

  // Permisos (revisión de solicitudes de trainers) es exclusivo de IA Academy y de quienes
  // supervisan esa área (DEV, CEO, Coordinador de Operaciones) — ni el resto de acceso total
  // (FullService) ni los demás roles de solo-vista lo ven. Para los roles admin vive dentro
  // del desplegable "IA Academy ▾" (filteredIaAcademyAdminItems), no aquí — de ahí el
  // "&& !isAdminSupervisor" para no mostrarlo dos veces.
  const canSeePermisos = roles.includes('ia-academy') || hasFullAccess(roles);

  // «Usuarios» de cada área: lo ve toda persona del área (los líderes además pueden agregar gente; el resto solo mira).
  const usuariosDeAreaVisibles = new Set<string>(AREAS_USUARIOS.filter((a) => roles.includes(a.rol)).map((a) => a.modulo));

  // "Usuarios" (config-usuarios) es visible para quien gestiona usuarios; el resto de los
  // sub-ítems de Configuración son exclusivos de acceso total (salvo Permisos y Usuarios de
  // IA Academy / Tech Leap, que tienen su propia regla arriba).
  const filteredConfiguracionItems = canModify
    ? configuracionItems.filter((i) => {
        if (i.key === 'config-usuarios') return canManageUsers;
        if (i.key === 'config-permisos') return canSeePermisos && !isAdminSupervisor;
        if (AREAS_USUARIOS.some((a) => a.modulo === i.key)) return usuariosDeAreaVisibles.has(i.key) && !isAdminSupervisor;
        // Categorías/Comerciales/Líneas/Metas: exclusivos de la vista propia de fullservice
        // (sin supervisión admin, y sin Cotizador — igual que ya excluía a Cotizador
        // fullServiceOwnItems). Para DEV/CEO/Coordinador de Operaciones ya están en
        // "FullService ▾" (filteredFullServiceItems), así que aquí se excluyen.
        if (fullServiceCatalogoItems.some((c) => c.key === i.key)) return !isAdminSupervisor && !isCotizador;
        return true;
      })
    : hasRestrictedView
      ? configuracionItems.filter(
          (i) => (i.key === 'config-permisos' && canSeePermisos)
            || usuariosDeAreaVisibles.has(i.key),
        )
      : [];

  // Ítems propios de FullService para su propia sección de área (rol fullservice, sin
  // supervisión admin): los módulos principales respetan la restricción de Cotizador (un
  // subconjunto del rol fullservice). Las métricas NO van aquí — se renderizan aparte, en su
  // propio desplegable anidado "Métricas ▾" (ver isFullServiceOwnView más abajo en el JSX). Los
  // catálogos (Categorías/Comerciales/Líneas/Metas) tampoco van aquí — se movieron dentro de
  // "Configuración ▾" (ver filteredConfiguracionItems).
  const fullServiceOwnItems: NavItem[] = fullServiceMainItems.filter(
    (i) => !isCotizador || ['dashboard-fullservice', 'proyectos', 'facturacion', 'proyeccion'].includes(i.key),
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
    ...apartadosGenerales,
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
    if (isRedCampusAdminRoute) {
      if (collapsed || !redCampusOpen) return 'red-campus-admin';
      const sub = mostSpecificMatch(redCampusSupervisorItems);
      return sub ? sub.key : 'red-campus-admin';
    }
    // Configuración vive en el footer y es la misma para todos los roles — se
    // revisa primero, antes de la rama de roles de área, para que el indicador
    // también baje ahí (p. ej. a "Usuarios") igual que ya hace con DEV/CEO/etc.
    if (isConfiguracionRoute) {
      if (collapsed || !configOpen) return 'configuracion';
      const sub = mostSpecificMatch(filteredConfiguracionItems);
      return sub ? sub.key : 'configuracion';
    }
    if (isAdminSupervisor) {
      if (isFullServiceAreaRoute) {
        if (collapsed || !fullServiceOpen) return 'fullservice';
        // mostSpecificMatch: el Dashboard ("/fullservice") es prefijo de todas las demás rutas
        // del área, y con un .find() simple ganaba siempre por ser el primero de la lista.
        const sub = mostSpecificMatch(filteredFullServiceItems);
        return sub ? sub.key : 'fullservice';
      }
      if (isMetricasEmpresasRoute) return metricasGeneralesItem.key;
      const gen = apartadosGenerales.find((i) => isActivePath(i.url));
      return gen ? gen.key : null;
    }
    if (hasAnyAccess) {
      // Vista propia de fullservice: sus métricas viven en su propio desplegable anidado.
      if (isFullServiceOwnView && isFullServiceMetricsRoute) {
        if (collapsed || !fullServiceMetricasOpen) return 'fullservice-metricas';
        const sub = mostSpecificMatch(fullServiceOwnMetricasItems);
        return sub ? sub.key : 'fullservice-metricas';
      }
      const match = mostSpecificMatch(generalMatchItems);
      return match ? match.key : null;
    }
    return null;
    // La lista enumera los valores primitivos de los que depende el resultado; los ítems y helpers que faltan se
    // recalculan en cada render a partir de esos mismos valores, así que añadirlos solo invalidaría el memo siempre.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname, canModify, canManageUsers, hasRestrictedView, isAdminSupervisor, isFullServiceOwnView, collapsed, configOpen, fullServiceOpen, iaAcademyOpen, techLeapOpen, hubuxOpen, redCampusOpen, fullServiceMetricasOpen]);

  // Un solo contenedor para toda la barra lateral (Content + Footer).
  // Esto permite que el indicador viaje arriba y abajo fluidamente.
  const sidebarContainerRef = useRef<HTMLDivElement>(null);
  // contentRef en el contenedor interno (no solo el wrapper): Lenis solo recalcula el alto
  // desplazable cuando cambia de tamaño el wrapper o el content, y el wrapper (flex-1) tiene
  // alto fijo — al desplegar los acordeones el contenido crecía sin que Lenis se enterara y
  // el límite de scroll quedaba viejo, sin dejar llegar a los últimos apartados.
  const { wrapperRef: sidebarContentRef, contentRef: sidebarContentInnerRef } = useSmoothScroll<HTMLDivElement, HTMLDivElement>();
  const { wrapperRef: sidebarFooterRef } = useSmoothScroll<HTMLDivElement>();
  const indicator = useIndicatorGeometry(sidebarContainerRef, activeKey, collapsed, [configOpen, fullServiceOpen, iaAcademyOpen, techLeapOpen, hubuxOpen, fullServiceMetricasOpen, collapsed]);

  // Siempre texto/ícono claro sobre el indicador activo
  // data-indicator-target / data-indicator-leaving: ver useSlidingIndicator. Con `!` porque
  // deben ganarle al hover de SidebarMenuButton y al color de ícono fijado por cada ítem.
  const activeBg = cn(
    'data-[active=true]:bg-transparent data-[active=true]:text-sidebar-primary-foreground',
    'data-[indicator-target=true]:bg-transparent! data-[indicator-target=true]:text-sidebar-primary-foreground! [&[data-indicator-target=true]_svg]:text-sidebar-primary-foreground!',
    'data-[indicator-leaving=true]:text-sidebar-foreground! [&[data-indicator-leaving=true]_svg]:text-sidebar-primary!',
  );

  // Expansión al pasar el mouse por encima
  const handleMouseEnter = () => { if (!isMobile) setOpen(true); };
  const handleMouseLeave = () => { if (!isMobile) setOpen(false); };

  const registerRef = (key: string) => (el: HTMLElement | null) => { indicator.itemRefs.current[key] = el; };

  // Estado de la barra que comparten todos los desplegables de área.
  const propsAcordeon = { activeKey, activeBg, collapsed, registerRef, onMedir: indicator.measure };

  return (
    <div onMouseEnter={handleMouseEnter} onMouseLeave={handleMouseLeave}>
      <Sidebar collapsible="icon" expandOnHover headerOffset="4rem" className="border-r border-sidebar-border">
        <div
          ref={sidebarContainerRef}
          className="relative flex flex-col h-full w-full overflow-hidden"
          onPointerDownCapture={indicator.onPointerDown}
          onClickCapture={indicator.onClick}
        >
          <SlidingIndicator
            collapsed={collapsed}
            x={indicator.x}
            y={indicator.y}
            width={indicator.width}
            height={indicator.height}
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
              <div ref={sidebarContentInnerRef} className="flex flex-col gap-2 group-data-[collapsible=icon]:gap-1">
                {/* Apartados Generales: comunes a todos los roles. */}
                <SidebarGroup className="group-data-[collapsible=icon]:py-0">
                  <SidebarGroupLabel>Apartados Generales</SidebarGroupLabel>
                  <SidebarGroupContent>
                    <SidebarMenu>
                      {apartadosGenerales.map((item) => (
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
                  (filteredFullServiceItems.length > 0 || filteredIaAcademyAdminItems.length > 0 || techLeapSupervisorItems.length > 0 || hubuxSupervisorItems.length > 0 || redCampusSupervisorItems.length > 0) && (
                    <SidebarGroup className="group-data-[collapsible=icon]:py-0">
                      <SidebarGroupLabel>Áreas</SidebarGroupLabel>
                      <SidebarGroupContent>
                        <SidebarMenu>
                          {filteredFullServiceItems.length > 0 && (
                            <AcordeonArea
                              claveActiva="fullservice" titulo="FullService" icono={FolderKanban}
                              abierto={fullServiceOpen} onAlternar={() => setFullServiceOpen((v) => !v)} items={filteredFullServiceItems}
                              {...propsAcordeon}
                            />
                          )}

                          {filteredIaAcademyAdminItems.length > 0 && (
                            <AcordeonArea
                              claveActiva="ia-academy-admin" titulo="IA Academy" icono={GraduationCap}
                              abierto={iaAcademyOpen} onAlternar={() => setIaAcademyOpen((v) => !v)} items={filteredIaAcademyAdminItems}
                              {...propsAcordeon}
                            />
                          )}

                          {techLeapSupervisorItems.length > 0 && (
                            <AcordeonArea
                              claveActiva="tech-leap-admin" titulo="Tech Leap" icono={Briefcase}
                              abierto={techLeapOpen} onAlternar={() => setTechLeapOpen((v) => !v)} items={techLeapSupervisorItems}
                              {...propsAcordeon}
                            />
                          )}

                          {hubuxSupervisorItems.length > 0 && (
                            <AcordeonArea
                              claveActiva="hubux-admin" titulo="Hubux" icono={Building2}
                              abierto={hubuxOpen} onAlternar={() => setHubuxOpen((v) => !v)} items={hubuxSupervisorItems}
                              {...propsAcordeon}
                            />
                          )}

                          {redCampusSupervisorItems.length > 0 && (
                            <AcordeonArea
                              claveActiva="red-campus-admin" titulo="Red Campus" icono={Network}
                              abierto={redCampusOpen} onAlternar={() => setRedCampusOpen((v) => !v)} items={redCampusSupervisorItems}
                              {...propsAcordeon}
                            />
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
                                  'grid overflow-hidden transition-[grid-template-rows] duration-300 [transition-timing-function:cubic-bezier(0.4,0,0.2,1)]',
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
                                        <NavLink to={item.url} end={RUTAS_RAIZ_DE_AREA.has(item.url)} className="flex items-center justify-start group-data-[collapsible=icon]:justify-center w-full">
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
                      'grid overflow-hidden transition-[grid-template-rows] duration-300 [transition-timing-function:cubic-bezier(0.4,0,0.2,1)]',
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
                            <NavLink to={item.url} end={RUTAS_RAIZ_DE_AREA.has(item.url)} className="flex items-center justify-start group-data-[collapsible=icon]:justify-center w-full">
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

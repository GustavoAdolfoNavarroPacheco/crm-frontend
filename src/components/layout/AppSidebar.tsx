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
} from 'lucide-react';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from '@/components/ui/sidebar';
import { cn } from '@/lib/utils';
import { useAuth } from '@/contexts/AuthContext';

const mainMenuItems = [
  { key: 'empresas', title: 'Empresas', url: '/empresas', icon: Building2 },
  { key: 'proyectos', title: 'Proyectos', url: '/proyectos', icon: FolderKanban },
  { key: 'facturacion', title: 'Facturación', url: '/facturacion', icon: Receipt },
  { key: 'cartera', title: 'Cartera', url: '/cartera', icon: Wallet },
  { key: 'proyeccion', title: 'Proyección', url: '/proyeccion', icon: BarChart3 },
  { key: 'clientes', title: 'Clientes', url: '/clientes', icon: Users },
  { key: 'chatbot', title: 'ChatBot', url: '/chatbot', icon: MessageSquare },
];

const metricasItems = [
  { key: 'metricas-proyectos', title: 'Proyectos', url: '/metricas/proyectos' },
  { key: 'metricas-empresas', title: 'Empresas', url: '/metricas/empresas' },
  { key: 'metricas-cartera', title: 'Facturación', url: '/metricas/cartera' },
  { key: 'metricas-comercial', title: 'Comercial', url: '/metricas/comercial' },
];

const configuracionItems = [
  { key: 'config-categorias', title: 'Categorías y Sectores', url: '/configuracion/categorias' },
  { key: 'config-comerciales', title: 'Comerciales', url: '/configuracion/comerciales' },
  { key: 'config-lineas', title: 'Líneas', url: '/configuracion/lineas' },
  { key: 'config-metas', title: 'Metas', url: '/configuracion/metas' },
  { key: 'config-usuarios', title: 'Usuarios', url: '/configuracion/usuarios' },
];

// Indicador que se desliza suavemente hacia el elemento activo, en vez de
// aparecer/desaparecer. Se mide con getBoundingClientRect() contra el
// contenedor relativo de la barra lateral completa, permitiendo que el indicador
// suba o baje fluidamente entre el menú principal y el acordeón de configuración.
function useSlidingIndicator(containerRef: React.RefObject<HTMLDivElement>, activeKey: string | null, deps: unknown[]) {
  const itemRefs = useRef<Record<string, HTMLElement | null>>({});
  const [style, setStyle] = useState({ top: 0, height: 0, opacity: 0 });

  const measure = () => {
    const container = containerRef.current;
    const activeEl = activeKey ? itemRefs.current[activeKey] : null;
    if (!container || !activeEl) {
      setStyle((s) => (s.opacity === 0 ? s : { ...s, opacity: 0 }));
      return;
    }
    const containerRect = container.getBoundingClientRect();
    const elRect = activeEl.getBoundingClientRect();
    if (elRect.height === 0) return;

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
  };

  useLayoutEffect(() => {
    measure();
    // Medición única al finalizar la transición de 200-300ms para asegurar ajuste perfecto
    const timer = setTimeout(measure, 320);
    return () => clearTimeout(timer);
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
        'absolute bg-sidebar-primary transition-all duration-200 ease-[cubic-bezier(0.2,0,0,1)] pointer-events-none z-0',
        collapsed ? 'left-[10px] right-[10px] rounded-lg' : 'left-2 right-2 rounded-md'
      )}
      style={{ top, height, opacity }}
    />
  );
}

export function AppSidebar() {
  const { state, setOpen, isMobile } = useSidebar();
  const { logout, currentUser, isCotizador, canModify, canManageUsers, hasRestrictedView } = useAuth();
  const collapsed = state === 'collapsed';
  const location = useLocation();

  const isActivePath = (path: string) => location.pathname === path || location.pathname.startsWith(path + '/');
  const isMetricasRoute = location.pathname.startsWith('/metricas');
  const isConfiguracionRoute = location.pathname.startsWith('/configuracion');

  const [metricasOpen, setMetricasOpen] = useState(isMetricasRoute);
  useEffect(() => {
    if (isMetricasRoute) setMetricasOpen(true);
  }, [isMetricasRoute]);

  const [configOpen, setConfigOpen] = useState(isConfiguracionRoute);
  useEffect(() => {
    if (isConfiguracionRoute) setConfigOpen(true);
  }, [isConfiguracionRoute]);

  // Con acceso total: menú principal completo (ajustado por Cotizador, sin cambios).
  // Con solo roles de solo-vista: únicamente "Empresas". Sin ninguno de los dos: nada.
  const filteredMainMenu = canModify
    ? mainMenuItems.filter((i) => !isCotizador || ['proyectos', 'facturacion', 'proyeccion'].includes(i.key))
    : hasRestrictedView
      ? mainMenuItems.filter((i) => i.key === 'empresas')
      : [];

  const filteredMetricasItems = canModify
    ? metricasItems
    : hasRestrictedView
      ? metricasItems.filter((i) => i.key === 'metricas-empresas')
      : [];

  // "Usuarios" es visible para quien gestiona usuarios o para un rol de solo-vista (lectura);
  // el resto de los sub-ítems de Configuración son exclusivos de acceso total.
  const filteredConfiguracionItems = canModify
    ? configuracionItems.filter((i) => i.key !== 'config-usuarios' || canManageUsers)
    : hasRestrictedView
      ? configuracionItems.filter((i) => i.key === 'config-usuarios')
      : [];

  const activeKey = useMemo(() => {
    if (isMetricasRoute) {
      if (collapsed || !metricasOpen) return 'metricas';
      const sub = filteredMetricasItems.find((m) => isActivePath(m.url));
      return sub ? sub.key : 'metricas';
    }
    if (isConfiguracionRoute) {
      if (collapsed || !configOpen) return 'configuracion';
      const sub = filteredConfiguracionItems.find((c) =>
        isActivePath(c.url) || (c.key === 'config-categorias' && location.pathname === '/configuracion/sectores')
      );
      return sub ? sub.key : 'configuracion';
    }
    const main = filteredMainMenu.find((i) => isActivePath(i.url));
    return main ? main.key : null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname, isCotizador, canModify, canManageUsers, hasRestrictedView, collapsed, metricasOpen, configOpen]);

  // Un solo contenedor para toda la barra lateral (Content + Footer).
  // Esto permite que el indicador viaje arriba y abajo fluidamente.
  const sidebarContainerRef = useRef<HTMLDivElement>(null);
  const indicator = useIndicatorGeometry(sidebarContainerRef, activeKey, collapsed, [metricasOpen, configOpen, collapsed]);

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
                          className={cn('h-4 w-4 opacity-60 transition-transform duration-300', metricasOpen && 'rotate-90')}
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
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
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
                          className={cn('h-4 w-4 opacity-60 transition-transform duration-300', configOpen && '-rotate-90')}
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

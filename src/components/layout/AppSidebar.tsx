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
  ClipboardList,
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
import { useData } from '@/contexts/DataContext';

const mainMenuItems = [
  { key: 'empresas', title: 'Empresas', url: '/empresas', icon: Building2 },
  { key: 'seguimiento', title: 'Seguimiento', url: '/seguimiento', icon: ClipboardList },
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
  { key: 'metricas-cartera', title: 'Cartera', url: '/metricas/cartera' },
  { key: 'metricas-comercial', title: 'Comercial', url: '/metricas/comercial' },
];

// Indicador que se desliza suavemente hacia el elemento activo, en vez de
// aparecer/desaparecer. Se mide con getBoundingClientRect() contra el
// contenedor relativo, así que funciona sin importar cuántos wrappers de
// SidebarGroup haya entre medio.
function useSlidingIndicator(containerRef: React.RefObject<HTMLDivElement>, activeKey: string | null, deps: unknown[]) {
  const itemRefs = useRef<Record<string, HTMLElement | null>>({});
  const [style, setStyle] = useState({ top: 0, height: 0, opacity: 0 });

  const measure = () => {
    const container = containerRef.current;
    const activeEl = activeKey ? itemRefs.current[activeKey] : null;
    if (!container || !activeEl) {
      setStyle((s) => ({ ...s, opacity: 0 }));
      return;
    }
    const containerRect = container.getBoundingClientRect();
    const elRect = activeEl.getBoundingClientRect();
    setStyle({ top: elRect.top - containerRect.top, height: elRect.height, opacity: 1 });
  };

  useLayoutEffect(() => {
    measure();
    const t1 = setTimeout(measure, 50);
    const t2 = setTimeout(measure, 250);
    const t3 = setTimeout(measure, 350);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `deps` es el array de dependencias del llamador; containerRef/measure son estables.
  }, [activeKey, ...deps]);

  useEffect(() => {
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeKey, ...deps]);

  return { itemRefs, style };
}

export function AppSidebar() {
  const { state, setOpen, isMobile } = useSidebar();
  const { logout, currentUser, isCotizador, isMarianaOrHector, isHector } = useAuth();
  const { environment } = useData();
  const collapsed = state === 'collapsed';
  const location = useLocation();

  const isActivePath = (path: string) => location.pathname === path || location.pathname.startsWith(path + '/');
  const isMetricasRoute = location.pathname.startsWith('/metricas');

  const [metricasOpen, setMetricasOpen] = useState(isMetricasRoute);
  useEffect(() => {
    if (isMetricasRoute) setMetricasOpen(true);
  }, [isMetricasRoute]);

  const filteredMainMenu = mainMenuItems
    .filter((i) => environment === 'local' || i.key !== 'chatbot')
    .filter((i) => !isCotizador || ['proyectos', 'facturacion', 'proyeccion'].includes(i.key));

  const activeKey = useMemo(() => {
    if (isMetricasRoute) {
      // Los sub-items de Métricas no tienen ícono propio: contraído (sin
      // hover) o con el desplegable cerrado, el indicador debe marcar el ícono/apartado
      // de "Métricas", y solo apuntar al sub-item específico cuando el sidebar está
      // expandido y ese desplegable está abierto.
      if (collapsed || !metricasOpen) return 'metricas';
      const sub = metricasItems.find((m) => isActivePath(m.url));
      return sub ? sub.key : 'metricas';
    }
    const main = filteredMainMenu.find((i) => isActivePath(i.url));
    return main ? main.key : null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname, environment, isCotizador, collapsed, metricasOpen]);

  const containerRef = useRef<HTMLDivElement>(null);
  const { itemRefs, style: indicatorStyle } = useSlidingIndicator(
    containerRef,
    activeKey,
    [metricasOpen, collapsed]
  );

  // Cuando está contraído (collapsed), calculamos un cuadrado simétrico de 36px x 36px perfectamente centrado.
  const indicatorTop = useMemo(() => {
    if (!collapsed) return indicatorStyle.top;
    return indicatorStyle.top + (indicatorStyle.height > 0 ? (indicatorStyle.height - 36) / 2 : 0);
  }, [collapsed, indicatorStyle.top, indicatorStyle.height]);

  const indicatorHeight = useMemo(() => {
    if (!collapsed) return indicatorStyle.height;
    return indicatorStyle.height > 0 ? 36 : 0;
  }, [collapsed, indicatorStyle.height]);

  // Siempre texto/ícono claro sobre el indicador activo (que siempre es
  // oscuro, --sidebar-primary), sin importar si está contraído o expandido.
  const activeBg = 'data-[active=true]:bg-transparent data-[active=true]:text-sidebar-primary-foreground';

  // Estado natural: contraído (solo íconos). Al pasar el mouse por encima se
  // expande; al salir, vuelve a contraerse. En móvil no aplica (no hay hover
  // real), ahí se sigue abriendo con el botón de la barra superior.
  const handleMouseEnter = () => { if (!isMobile) setOpen(true); };
  const handleMouseLeave = () => { if (!isMobile) setOpen(false); };

  return (
    <div onMouseEnter={handleMouseEnter} onMouseLeave={handleMouseLeave}>
    <Sidebar collapsible="icon" expandOnHover headerOffset="4rem" className="border-r border-sidebar-border">
      <SidebarContent className="pt-4">
        <SidebarGroup>
          <SidebarGroupContent>
            <div ref={containerRef} className="relative">
              <div
                className={cn(
                  'absolute bg-sidebar-primary transition-all duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] pointer-events-none',
                  collapsed ? 'left-[2px] right-[2px] rounded-lg' : 'left-1 right-1 rounded-md'
                )}
                style={{ top: indicatorTop, height: indicatorHeight, opacity: indicatorStyle.opacity }}
              />
              <SidebarMenu>
                {filteredMainMenu.map((item) => (
                  <SidebarMenuItem key={item.key}>
                    <SidebarMenuButton
                      asChild
                      isActive={activeKey === item.key}
                      tooltip={item.title}
                      className={cn('relative z-10 transition-colors duration-300 group-data-[collapsible=icon]:justify-center', activeBg)}
                      ref={(el) => { itemRefs.current[item.key] = el; }}
                    >
                      <NavLink to={item.url} className="flex items-center justify-start group-data-[collapsible=icon]:justify-center w-full">
                        <item.icon className="h-5 w-5 shrink-0" />
                        <span className="group-data-[collapsible=icon]:hidden">{item.title}</span>
                      </NavLink>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}

                {/* Métricas: grupo expandible, el indicador también se desliza hacia su sub-item activo */}
                <SidebarMenuItem>
                  <SidebarMenuButton
                    isActive={activeKey === 'metricas'}
                    tooltip="Métricas"
                    onClick={() => setMetricasOpen((v) => !v)}
                    className={cn('relative z-10 transition-colors duration-300 justify-between group-data-[collapsible=icon]:justify-center', activeBg)}
                    ref={(el) => { itemRefs.current['metricas'] = el; }}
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

                <div
                  className="grid transition-[grid-template-rows] duration-300 ease-[cubic-bezier(0.4,0,0.2,1)]"
                  style={{ gridTemplateRows: metricasOpen && !collapsed ? '1fr' : '0fr' }}
                >
                  <div className="overflow-hidden">
                    {metricasItems.map((item) => (
                      <SidebarMenuItem key={item.key}>
                        <SidebarMenuButton
                          asChild
                          size="sm"
                          isActive={activeKey === item.key}
                          className={cn('relative z-10 pl-8 transition-colors duration-300 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:pl-0', activeBg)}
                          ref={(el) => { itemRefs.current[item.key] = el; }}
                        >
                          <NavLink to={item.url} className="flex items-center justify-start group-data-[collapsible=icon]:justify-center w-full">
                            <span className="group-data-[collapsible=icon]:hidden">{item.title}</span>
                          </NavLink>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    ))}
                  </div>
                </div>
              </SidebarMenu>
            </div>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border gap-2">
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
          {!isMarianaOrHector && !isHector && (
            <SidebarMenuItem>
              <SidebarMenuButton asChild isActive={isActivePath('/configuracion')} tooltip="Configuración">
                <NavLink to="/configuracion">
                  <Settings className="h-5 w-5" />
                  <span>Configuración</span>
                </NavLink>
              </SidebarMenuButton>
            </SidebarMenuItem>
          )}
          <SidebarMenuItem>
            <SidebarMenuButton
              onClick={() => logout()}
              tooltip="Cerrar Sesión"
              className="text-destructive hover:text-destructive hover:bg-destructive/10"
            >
              <LogOut className="h-5 w-5" />
              <span>Cerrar Sesión</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
    </div>
  );
}

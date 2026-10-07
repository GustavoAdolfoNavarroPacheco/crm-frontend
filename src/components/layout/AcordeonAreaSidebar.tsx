import { NavLink } from 'react-router-dom';
import { ChevronRight, type LucideIcon } from 'lucide-react';
import { SidebarMenuButton, SidebarMenuItem } from '@/components/ui/sidebar';
import { cn } from '@/lib/utils';
import { RUTAS_RAIZ_DE_AREA, type NavItem } from './navegacionSidebar';

export interface AcordeonAreaProps {
  /** Clave con la que el indicador deslizante reconoce a este desplegable (p. ej. 'fullservice'). */
  claveActiva: string;
  titulo: string;
  icono: LucideIcon;
  abierto: boolean;
  onAlternar: () => void;
  items: Pick<NavItem, 'key' | 'title' | 'url'>[];
  // Estado compartido de la barra lateral (lo calcula AppSidebar y es el mismo para todos los desplegables).
  activeKey: string | null;
  activeBg: string;
  collapsed: boolean;
  registerRef: (key: string) => (el: HTMLElement | null) => void;
  /** Re-mide el indicador cuando termina de animarse el despliegue. */
  onMedir: () => void;
}

/**
 * Desplegable de un área dentro de «Áreas» (FullService, IA Academy, Tech Leap, Hubux): el botón con su chevron y, debajo,
 * la lista de sus apartados que se abre y se cierra animando el alto. Antes estaba copiado cuatro veces dentro de AppSidebar.
 */
export function AcordeonArea({ claveActiva, titulo, icono: Icono, abierto, onAlternar, items, activeKey, activeBg, collapsed, registerRef, onMedir }: AcordeonAreaProps) {
  return (
    <>
      <SidebarMenuItem>
        <SidebarMenuButton
          isActive={activeKey === claveActiva}
          tooltip={titulo}
          onClick={onAlternar}
          className={cn('relative z-10 transition-colors duration-300 justify-between group-data-[collapsible=icon]:justify-center', activeBg)}
          ref={registerRef(claveActiva)}
        >
          <span className="flex items-center gap-2 group-data-[collapsible=icon]:justify-center">
            <Icono className={cn('h-5 w-5 shrink-0', activeKey !== claveActiva && 'text-sidebar-primary')} />
            <span className="group-data-[collapsible=icon]:hidden">{titulo}</span>
          </span>
          {!collapsed && (
            <ChevronRight
              className={cn('h-4 w-4 opacity-60 transition-transform duration-200 ease-linear', activeKey !== claveActiva && 'text-sidebar-primary', abierto && 'rotate-90')}
            />
          )}
        </SidebarMenuButton>
      </SidebarMenuItem>
      <div
        className={cn(
          'grid overflow-hidden transition-[grid-template-rows] duration-300 [transition-timing-function:cubic-bezier(0.4,0,0.2,1)]',
          collapsed && 'hidden'
        )}
        style={{ gridTemplateRows: abierto ? '1fr' : '0fr' }}
        onTransitionEnd={(e) => {
          if (e.target === e.currentTarget) onMedir();
        }}
      >
        <div className="overflow-hidden">
          {items.map((item) => (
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
  );
}

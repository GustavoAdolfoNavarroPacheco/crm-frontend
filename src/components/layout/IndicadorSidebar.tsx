// Indicador deslizante de la barra lateral (el «pill» que resalta el apartado activo) y el ítem de menú que lo acompaña.

import { NavLink } from 'react-router-dom';
import { SidebarMenuButton, SidebarMenuItem } from '@/components/ui/sidebar';
import { cn } from '@/lib/utils';
import { NavItem, RUTAS_RAIZ_DE_AREA } from './navegacionSidebar';

// El "pill" único que resalta el apartado activo en toda la barra lateral.
export function SlidingIndicator({
  collapsed,
  x,
  y,
  width,
  height,
  opacity,
  clipTop,
  clipBottom,
}: {
  collapsed: boolean;
  x: number;
  y: number;
  width: string;
  height: number;
  opacity: number;
  clipTop: number;
  clipBottom: number;
}) {
  return (
    <div
      data-sidebar-indicator
      className={cn(
        // La posición va por `transform` (compositor): el desplazamiento entre ítems no se
        // congela aunque el hilo principal esté ocupado montando la página nueva. Curva
        // ease-out: arranca rápido (respuesta inmediata al clic) y se asienta suave.
        // clip-path queda fuera de la transición a propósito: debe seguir al scroll al instante.
        'absolute left-0 top-0 bg-sidebar-primary pointer-events-none z-0 will-change-transform',
        'transition-[transform,width,height,opacity,border-radius] duration-300 [transition-timing-function:cubic-bezier(0.22,1,0.36,1)]',
        'motion-reduce:transition-none',
        collapsed ? 'rounded-lg' : 'rounded-md'
      )}
      // clipPath recorta el pill a la parte que cae dentro del contenedor
      // scrollable real (SidebarContent o SidebarFooter) del ítem activo, para
      // que no se dibuje por encima de la sección vecina cuando ese ítem está
      // desplazado por scroll más allá del borde visible de su contenedor.
      style={{
        transform: `translate3d(${x}px, ${y}px, 0)`,
        width,
        height,
        opacity,
        clipPath: `inset(${clipTop}px 0px ${clipBottom}px 0px)`,
      }}
    />
  );
}

// Un ítem plano de navegación (usado en "Apartados Generales", secciones de área y "Métricas
// Generales"). Toma el ref de medición del indicador y el estado activo por key.
export function NavMenuItem({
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
        <NavLink to={item.url} end={RUTAS_RAIZ_DE_AREA.has(item.url)} aria-label={item.title} className="flex items-center justify-start group-data-[collapsible=icon]:justify-center w-full">
          <item.icon className={cn('h-5 w-5 shrink-0', !isActive && 'text-sidebar-primary')} />
          <span className="group-data-[collapsible=icon]:hidden">{item.title}</span>
        </NavLink>
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
}

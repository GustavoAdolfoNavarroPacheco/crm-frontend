import { NavLink, useLocation } from 'react-router-dom';
import { SidebarTrigger } from '@/components/ui/sidebar';
import { ThemeToggle } from '@/components/layout/ThemeToggle';
import { NotificationBell } from '@/components/layout/NotificationBell';
import { getSectionTitle } from '@/lib/pageTitles';

// Barra superior: fija, ancho completo, sin animaciones. El logo vive aquí,
// estático, sin verse afectado por la expansión del sidebar (que empieza
// justo debajo de esta barra).
//
// Botón "Documentación" eliminado momentáneamente de esta barra (se reincorporará más
// adelante); la ruta /documentacion sigue intacta en App.tsx, solo se quitó el acceso visual
// desde aquí.
export function TopNavbar() {
  const { pathname } = useLocation();
  const sectionTitle = getSectionTitle(pathname);

  return (
    <header className="z-40 w-full shrink-0 border-b border-border/60 bg-card shadow-sm">
      <div className="w-full px-4 md:px-6 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          {/* En móvil no hay hover, así que aquí se abre el sidebar por botón */}
          <SidebarTrigger className="h-8 w-8 md:hidden" />
          <NavLink
            to="/"
            className="flex items-center shrink-0 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-opacity hover:opacity-90"
            title="Campuslands"
            aria-label="Campuslands"
          >
            <img
              src="/campuslands-icon-vertical.svg"
              alt="Campuslands"
              className="h-8 w-auto object-contain sm:h-9 md:h-10"
            />
          </NavLink>

          {sectionTitle && (
            <>
              <span className="h-7 w-px shrink-0 bg-border" aria-hidden="true" />
              <span className="truncate font-sans text-lg font-bold text-primary sm:text-xl md:text-2xl">
                {sectionTitle}
              </span>
            </>
          )}
        </div>

        {/* Esquina superior derecha: Selector de Tema (Modo Oscuro / Claro) */}
        <div className="flex items-center gap-3">
          <NotificationBell />

          {/* Reemplazo completo de 'Modo Escritura' por el componente selector de tema */}
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}

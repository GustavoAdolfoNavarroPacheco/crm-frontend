import { BookOpen } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { SidebarTrigger } from '@/components/ui/sidebar';
import { ThemeToggle } from '@/components/layout/ThemeToggle';
import { NotificationBell } from '@/components/layout/NotificationBell';

// Barra superior: fija, ancho completo, sin animaciones. El logo vive aquí,
// estático, sin verse afectado por la expansión del sidebar (que empieza
// justo debajo de esta barra).
export function TopNavbar() {
  return (
    <header className="z-40 w-full shrink-0 border-b border-border/60 bg-card shadow-sm">
      <div className="w-full px-4 md:px-6 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          {/* En móvil no hay hover, así que aquí se abre el sidebar por botón */}
          <SidebarTrigger className="h-8 w-8 md:hidden" />
          <NavLink
            to="/"
            className="flex items-center shrink-0 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-opacity hover:opacity-90"
            title="Campuslands"
            aria-label="Campuslands"
          >
            <img
              src="/campuslands-logo-horizontal.png"
              alt="Campuslands"
              className="h-9 sm:h-11 md:h-12 w-auto max-w-[200px] sm:max-w-[240px] md:max-w-[260px] object-contain"
            />
          </NavLink>
        </div>

        {/* Esquina superior derecha: Botón Documentación + Selector de Tema (Modo Oscuro / Claro) */}
        <div className="flex items-center gap-3">
          <NavLink
            to="/documentacion"
            className={({ isActive }) =>
              cn(
                'flex items-center gap-1.5 px-3 py-1.5 rounded-md border text-xs font-semibold transition-all duration-200 shadow-2xs',
                isActive
                  ? 'bg-primary text-primary-foreground border-primary'
                  : 'bg-background hover:bg-muted border-border/80 text-foreground hover:border-border'
              )
            }
            title="Ver Guía de Funcionamiento y Documentación del Sistema"
            aria-label="Documentación"
          >
            <BookOpen className="h-4 w-4 shrink-0" />
            <span className="hidden sm:inline">Documentación</span>
          </NavLink>

          <NotificationBell />

          {/* Reemplazo completo de 'Modo Escritura' por el componente selector de tema */}
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}

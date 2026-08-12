import { FolderKanban, BookOpen } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { useData } from '@/contexts/DataContext';
import { SidebarTrigger } from '@/components/ui/sidebar';
import { EnvironmentSwitch } from '@/components/layout/EnvironmentSwitch';

// Barra superior: fija, ancho completo, sin animaciones. El logo vive aquí,
// estático, sin verse afectado por la expansión del sidebar (que empieza
// justo debajo de esta barra).
export function TopNavbar() {
  const { environment, setEnvironment, canModify } = useData();

  return (
    <header className="z-40 w-full shrink-0 border-b border-border/60 bg-card shadow-sm">
      <div className="w-full px-4 md:px-6 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          {/* En móvil no hay hover, así que aquí se abre el sidebar por botón */}
          <SidebarTrigger className="h-8 w-8 md:hidden" />
          <div className="flex items-center gap-2 font-bold text-lg text-foreground shrink-0">
            <FolderKanban className="h-5 w-5 text-primary" />
            <span>Seguimiento</span>
          </div>
        </div>

        {/* Esquina superior derecha: Botón Documentación + Local/Internacional + Modo Escritura/Sólo Lectura */}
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
          >
            {/* Sin color propio: hereda el color de texto del NavLink, que ya
                cambia correctamente entre activo/inactivo. Antes tenía
                "text-primary" fijo, que sobre el fondo activo (bg-primary)
                lo volvía invisible (mismo color de fondo y de ícono). */}
            <BookOpen className="h-4 w-4 shrink-0" />
            <span className="hidden sm:inline">Documentación</span>
          </NavLink>

          <EnvironmentSwitch value={environment} onChange={setEnvironment} />

          <div
            className={cn(
              'hidden sm:flex items-center gap-1.5 px-2 py-1 rounded-md border text-[9px] uppercase font-bold tracking-tight transition-colors duration-300',
              canModify
                ? 'bg-secondary border-border text-foreground'
                : 'bg-muted border-border text-muted-foreground'
            )}
          >
            {canModify ? 'Modo Escritura' : 'Sólo Lectura'}
          </div>
        </div>
      </div>
    </header>
  );
}


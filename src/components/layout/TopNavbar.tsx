import { NavLink, useLocation } from 'react-router-dom';
import { SidebarTrigger } from '@/components/ui/sidebar';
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
    <header className="z-40 w-full shrink-0 border-b border-border/60 bg-card shadow-xs">
      <div className="w-full px-4 md:px-6 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          {/* En móvil no hay hover, así que aquí se abre el sidebar por botón */}
          <SidebarTrigger className="h-8 w-8 md:hidden" />
          {/* Logo con reveal de wordmark al hover: el ícono (casco) queda fijo y a su derecha
              se "abre" un cajón (width 0 → ancho del texto, con overflow-hidden) que deja ver
              progresivamente, de izquierda a derecha, el wordmark "campuslands" — el mismo
              SVG del lockup horizontal oficial (campuslands-logo-horizontal.svg) pero recortado
              solo al texto (campuslands-wordmark.svg) y desplazado con translateX para que el
              punto donde arranca la "c" quede justo en el borde izquierdo del cajón. Solo
              `width` anima (necesario para que el título de al lado se recorra), pero al ser un
              elemento tan chico y aislado el reflow es inapreciable — el mismo patrón que un
              sidebar que expande sus labels al hover. */}
          <NavLink
            to="/"
            className="group flex items-center shrink-0 rounded-md focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
            title="Campuslands"
            aria-label="Campuslands"
          >
            <img
              src="/campuslands-icon-vertical.svg"
              alt=""
              className="logo-marca h-7 w-auto shrink-0 object-contain mr-0 transition-[margin] duration-500 ease-out group-hover:mr-2 sm:h-8"
            />
            <span
              className="block h-11 w-0 overflow-hidden transition-[width] duration-500 ease-out will-change-[width] group-hover:w-[81px] sm:h-12 sm:group-hover:w-[88px]"
            >
              <img
                src="/campuslands-wordmark.svg"
                alt="Campuslands"
                className="logo-marca h-11 w-auto max-w-none sm:h-12"
                style={{ transform: 'translateX(-42.73%)' }}
              />
            </span>
          </NavLink>

          {sectionTitle && (
            <>
              <span className="h-7 w-px shrink-0 bg-border" aria-hidden="true" />
              <span className="blanco-cobalto truncate font-sans text-lg font-bold text-primary sm:text-xl md:text-2xl">
                {sectionTitle}
              </span>
            </>
          )}
        </div>

        {/* El selector de tema se movió al pie del sidebar (ThemeAppearancePicker, debajo de
            "Perfil") como una vista previa seleccionable, no un botón que alterna en un solo
            click — ver AppSidebar.tsx. ThemeToggle sigue existiendo tal cual para las páginas
            públicas sin sidebar (login, encuesta, asistencia, registro). */}
        <div className="flex items-center gap-3">
          <NotificationBell />
        </div>
      </div>
    </header>
  );
}

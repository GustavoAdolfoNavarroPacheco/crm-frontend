import { ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { TopNavbar } from '@/components/layout/TopNavbar';
import { AppSidebar } from '@/components/layout/AppSidebar';
import { SidebarProvider } from '@/components/ui/sidebar';
import { cn } from '@/lib/utils';

interface MainLayoutProps {
  children: ReactNode;
}

export function MainLayout({ children }: MainLayoutProps) {
  const location = useLocation();
  const pathname = location.pathname;
  const isMetricas = pathname.startsWith('/metricas');
  // La tabla de Proyección Anual gestiona su propio scroll interno (encabezado y
  // fila de totales "sticky"); necesita el mismo contenedor de altura acotada que
  // Métricas para que ese scroll ocurra dentro de la tabla y no en este ancestro.
  // Los formularios de Nueva/Editar Formación y de Nuevo Estudiante ya no manejan
  // scroll interno: el contenido fluye naturalmente y es la página completa la que
  // hace scroll, así que ya no requieren el contenedor de altura acotada.
  const needsBoundedHeight = isMetricas || pathname.startsWith('/proyeccion') || pathname.startsWith('/ia-academy') || pathname.startsWith('/calendario') || pathname.startsWith('/chatbot');

  const getThemeClass = (path: string) => {
    if (path.startsWith('/proyectos')) return 'theme-royal';
    if (path.startsWith('/facturacion')) return 'theme-midnight';
    if (path.startsWith('/chatbot')) return 'theme-emerald';
    if (path.startsWith('/cartera')) return 'theme-obsidian';
    if (path.startsWith('/metricas')) return 'theme-ocean';
    if (path.startsWith('/configuracion')) return 'theme-slate';
    if (path.startsWith('/empresas')) return 'theme-forest';
    if (path.startsWith('/clientes')) return 'theme-indigo';
    if (path.startsWith('/proyeccion')) return 'theme-wine';
    if (path.startsWith('/documentacion')) return 'theme-ocean';
    if (path.startsWith('/ia-academy')) return 'theme-forest';
    if (path.startsWith('/formaciones')) return 'theme-forest';
    if (path.startsWith('/calendario')) return 'theme-forest';
    if (path.startsWith('/estudiantes')) return 'theme-forest';
    if (path.startsWith('/tech-leap')) return 'theme-amber';
    return '';
  };

  return (
    <SidebarProvider defaultOpen={false}>
      <div className={cn('h-screen flex flex-col w-full bg-surface-accent overflow-hidden', getThemeClass(pathname))}>
        {/* Barra superior: fija, ancho completo, sin animación. El sidebar
            (con su propia animación de hover) empieza justo debajo. */}
        <TopNavbar />
        <div className="flex-1 flex overflow-hidden min-h-0">
          <AppSidebar />
          <main className="flex-1 flex flex-col overflow-hidden min-w-0">
            <div className="flex-1 overflow-y-auto [scrollbar-gutter:stable]">
              <div className={cn('w-full p-2 md:p-4 min-h-full', needsBoundedHeight && 'lg:h-full lg:flex lg:flex-col')}>
                {children}
              </div>
            </div>
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}

import { ReactNode, useLayoutEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { TopNavbar } from '@/components/layout/TopNavbar';
import { AppSidebar } from '@/components/layout/AppSidebar';
import { SidebarProvider } from '@/components/ui/sidebar';
import { cn } from '@/lib/utils';
import { useSmoothScroll } from '@/hooks/useSmoothScroll';
import { useScrollReveal } from '@/hooks/useScrollReveal';

interface MainLayoutProps {
  children: ReactNode;
}

export function MainLayout({ children }: MainLayoutProps) {
  const location = useLocation();
  const pathname = location.pathname;
  const { wrapperRef, contentRef } = useSmoothScroll<HTMLDivElement, HTMLDivElement>();
  // Animación de aparición al hacer scroll, común a todos los apartados (ver useScrollReveal).
  useScrollReveal(contentRef);

  // Publica en el contenedor de scroll el ancho VISIBLE del área de contenido (sin el padding)
  // y su margen izquierdo: --main-content-width / --main-content-left. Con tablas más anchas
  // que la pantalla la página entera se desplaza en horizontal; la barra de acciones
  // (StickyToolbar) y la paginación de ExcelTable usan estas variables para quedarse fijas y
  // del ancho de la vista en vez de irse con el scroll horizontal.
  useLayoutEffect(() => {
    const wrapper = wrapperRef.current;
    const content = contentRef.current;
    if (!wrapper || !content) return;
    let ancho = -1;
    let izquierda = -1;
    const publicar = () => {
      const cs = getComputedStyle(content);
      const pl = parseFloat(cs.paddingLeft) || 0;
      const pr = parseFloat(cs.paddingRight) || 0;
      const nuevoAncho = content.clientWidth - pl - pr;
      if (nuevoAncho === ancho && pl === izquierda) return;
      ancho = nuevoAncho;
      izquierda = pl;
      wrapper.style.setProperty('--main-content-width', `${nuevoAncho}px`);
      wrapper.style.setProperty('--main-content-left', `${pl}px`);
    };
    publicar();
    const observer = new ResizeObserver(publicar);
    observer.observe(content);
    return () => observer.disconnect();
  }, [wrapperRef, contentRef]);
  // Nota de prefijos: FullService e IA Academy viven bajo /fullservice/... e /ia-academy/...
  // (ver CLAUDE.md §7.1) — /metricas/empresas es la única ruta de "métricas" que NO lleva
  // prefijo de área (es general), por eso isMetricas revisa ambas formas.
  const isMetricas = pathname.startsWith('/metricas') || pathname.startsWith('/fullservice/metricas');
  // La tabla de Proyección Anual gestiona su propio scroll interno (encabezado y
  // fila de totales "sticky"); necesita el mismo contenedor de altura acotada que
  // Métricas para que ese scroll ocurra dentro de la tabla y no en este ancestro.
  // Los formularios de Nueva/Editar Formación siguen sin manejar scroll interno: el
  // contenido fluye naturalmente y es la página completa la que hace scroll — por eso el
  // chequeo de IA Academy es específico a Dashboard ('/ia-academy' exacto), Calendario y
  // Nuevo/Editar Estudiante, no un `startsWith('/ia-academy')` genérico que capturaría
  // también Formaciones. Nuevo/Editar Estudiante sí se agregaron a la lista: a diferencia de
  // Formaciones, este formulario cabe siempre en un solo alto de viewport, así que se le
  // pidió centrarlo verticalmente (mismo espacio arriba y abajo) en vez de dejarlo pegado
  // arriba con espacio suelto abajo. Editar reusa el mismo formulario que Nuevo (mismos
  // campos, mismo alto), por eso comparte el mismo tratamiento.
  // '/tech-leap/reportes' salió de esta lista: el rediseño de Reportes (KPIs más angostos,
  // gráficas más altas para mostrar las 9 etapas completas, tabla paginada) ya no está pensado
  // para caber en un solo alto de viewport — ahora fluye y hace scroll como el resto de
  // páginas de Tech Leap (Oportunidades, Vacantes), así que forzar lg:h-full aquí ya no aplica
  // y solo dejaría un contenedor más alto de lo que su contenido necesita.
  // '/tech-leap/tareas' sí necesita el contenedor de altura acotada: el tablero Kanban limita
  // las tarjetas visibles por columna a las que caben en la página (botón "Mostrar todo" para
  // el resto, ver TareasTechLeapPage) — sin `lg:h-full` las columnas no tendrían contra qué
  // "llenar" y el corte de tarjetas visibles perdería sentido.
  const esDetalleSesion = /^\/ia-academy\/formaciones\/[^/]+\/sesiones\/[^/]+$/.test(pathname);
  // «Usuarios» (de cada área y el general de Configuración): la tabla cuenta las filas que caben en el alto que le toca
  // (ver useFilasQueCaben) y no se desplaza.
  const esUsuariosDeArea = /^\/(fullservice|ia-academy|tech-leap|hubux|configuracion)\/usuarios$/.test(pathname);
  const needsBoundedHeight =
    isMetricas ||
    pathname.startsWith('/fullservice/proyeccion') ||
    pathname === '/ia-academy' ||
    pathname === '/ia-academy/formaciones' ||
    esDetalleSesion ||
    pathname === '/ia-academy/permisos' ||
    pathname.startsWith('/ia-academy/calendario') ||
    pathname === '/ia-academy/estudiantes/nuevo' ||
    /^\/ia-academy\/estudiantes\/[^/]+\/editar$/.test(pathname) ||
    pathname.startsWith('/fullservice/chatbot') ||
    pathname === '/tech-leap/tareas' ||
    pathname === '/tech-leap/chatbot' ||
    // Orbit de FullService, IA Academy y Hubux: la conversación y sus ajustes ocupan exactamente la ventana.
    /^\/(fullservice|ia-academy|hubux)\/asistente$/.test(pathname) ||
    esUsuariosDeArea;

  // Páginas que ocupan EXACTAMENTE la ventana, sin scroll de página (sus tarjetas se adaptan al alto que les toca). `min-h-full`
  // por sí solo deja que el contenido empuje el alto; `lg:h-full` lo fija. Si el contenido no cabe ni en su alto mínimo, el
  // contenedor de scroll sigue permitiendo desplazarse.
  const needsFixedHeight =
    pathname === '/ia-academy' || pathname === '/ia-academy/formaciones' || pathname === '/ia-academy/permisos' || esDetalleSesion || esUsuariosDeArea;

  const getThemeClass = (path: string) => {
    if (path.startsWith('/fullservice/proyectos')) return 'theme-royal';
    if (path.startsWith('/fullservice/facturacion')) return 'theme-midnight';
    if (path.startsWith('/fullservice/chatbot')) return 'theme-emerald';
    if (path.startsWith('/fullservice/cartera')) return 'theme-obsidian';
    if (isMetricas) return 'theme-ocean';
    if (path.startsWith('/configuracion')) return 'theme-slate';
    if (path.startsWith('/empresas')) return 'theme-forest';
    if (path.startsWith('/clientes')) return 'theme-indigo';
    if (path.startsWith('/fullservice/proyeccion')) return 'theme-wine';
    if (path.startsWith('/documentacion')) return 'theme-ocean';
    // Un solo chequeo cubre TODAS las páginas propias de IA Academy (Dashboard, Formaciones,
    // Calendario, Estudiantes, Solicitudes, Oportunidades, Herramientas IA, Usuarios) gracias
    // al prefijo /ia-academy/... — antes había un chequeo repetido por cada subruta.
    if (path.startsWith('/ia-academy')) return 'theme-forest';
    if (path.startsWith('/tech-leap')) return 'theme-amber';
    if (path.startsWith('/hubux')) return 'theme-hubux';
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
          <main className="relative flex-1 flex flex-col overflow-hidden min-w-0">
            {/* `isolate`: páginas individuales usan z-index altos y variados para sus propios
                encabezados/columnas sticky y barras flotantes (tablas con z-20/z-30, docks
                `fixed` como el de Reportes Tech Leap con z-40, toasts puntuales con z-50...). Sin
                esto, cualquiera de esos z-index —incluso los de elementos `fixed`, que igual
                quedan anidados en el árbol de stacking de su ancestro DOM— podía terminar por
                encima de elementos del layout que deben quedar debajo.
                `isolation: isolate` contiene TODO ese desorden de z-index como una sola unidad,
                sin tener que perseguir cada valor nuevo que aparezca en cada página. */}
            <div ref={wrapperRef} data-main-scroll className="flex-1 overflow-y-auto scrollbar-gutter-stable isolate">
              {/* needsBoundedHeight usa min-h-full (ya en la clase base, para todos los
                  tamaños) en vez de un h-full fijo aquí: un alto fijo nunca crece más allá de
                  su valor aunque un hijo lo necesite (ver Tareas/Kanban, que sí puede
                  desbordar al expandir "Mostrar todo"), y ese desborde nunca sería detectado
                  por el ResizeObserver de Lenis (useSmoothScroll) porque el propio elemento
                  nunca cambia de tamaño — el scroll se quedaría con límites desactualizados.
                  min-height sigue llenando la página cuando el contenido es más chico (mismo
                  resultado que h-full para Métricas/Proyección/Calendario/Chatbot, que nunca
                  exceden ese alto), pero además permite crecer y dispara el ResizeObserver
                  correctamente cuando sí excede. */}
              <div ref={contentRef} className={cn('w-full p-2 md:p-4 min-h-full', needsBoundedHeight && 'lg:flex lg:flex-col', needsFixedHeight && 'lg:h-full')}>
                {children}
              </div>
            </div>
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}

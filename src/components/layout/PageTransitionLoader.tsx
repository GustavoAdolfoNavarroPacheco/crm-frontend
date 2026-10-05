import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { cn } from '@/lib/utils';

/** Cuánto se mantiene visible el loader como mínimo: aunque la navegación sea instantánea
 * (las páginas se cargan por demanda, pero tras la primera visita quedan en caché), esta duración
 * mínima es lo que hace que la transición se sienta intencional en vez de un parpadeo. */
const MIN_VISIBLE_MS = 550;

/** Los tres puntos que rebotan: los usa el overlay de transición y el `fallback` mientras llega
 * el fragmento de una página que se carga por demanda (`Suspense` en App.tsx), para que ambos
 * se vean como un solo indicador. */
export function PuntosCarga() {
  return (
    <div className="flex items-center gap-3" role="status" aria-label="Cargando">
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="h-3.5 w-3.5 rounded-full bg-primary animate-page-loader-bounce motion-reduce:animate-none motion-reduce:opacity-80"
          style={{
            animationDelay: `${i * 150}ms`,
            boxShadow: '0 0 14px 1px hsl(var(--primary) / 0.4)',
          }}
        />
      ))}
    </div>
  );
}

/** Overlay de transición que se muestra automáticamente cada vez que cambia la ruta (pathname),
 * escalado únicamente al área de contenido de MainLayout (nunca cubre la barra lateral ni la
 * superior, que no están "recargando"). Puramente cosmético: `pointer-events-none` para no
 * bloquear nunca la interacción real.
 *
 * z-10, NO z-50: el sidebar (`components/ui/sidebar.tsx`) es `position: fixed` con z-30 (y su
 * franja de hover a z-40) para poder expandirse sobre el contenido sin empujarlo — con
 * `defaultOpen={false}` (ver MainLayout) ese es su estado normal. Como ese fixed se superpone
 * visualmente sobre parte de `<main>`, un z-index más alto aquí quedaba POR ENCIMA del sidebar
 * y el blur/dim se le montaba encima (se veía "difuminado"). z-10 lo deja por debajo de todo lo
 * fijo del layout (sidebar, su overlay móvil) y sigue por encima del contenido normal de la página. */
export function PageTransitionLoader() {
  const { pathname } = useLocation();
  const [visible, setVisible] = useState(false);
  const previousPathRef = useRef(pathname);
  const hideTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    if (previousPathRef.current === pathname) return;
    previousPathRef.current = pathname;

    setVisible(true);
    if (hideTimeoutRef.current) window.clearTimeout(hideTimeoutRef.current);
    hideTimeoutRef.current = window.setTimeout(() => setVisible(false), MIN_VISIBLE_MS);

    return () => {
      if (hideTimeoutRef.current) window.clearTimeout(hideTimeoutRef.current);
    };
  }, [pathname]);

  return (
    <div
      aria-hidden="true"
      className={cn(
        'pointer-events-none absolute inset-0 z-10 flex items-center justify-center',
        'bg-background/70 backdrop-blur-sm',
        'transition-opacity duration-200 ease-out motion-reduce:transition-none',
        visible ? 'opacity-100' : 'opacity-0',
      )}
    >
      <PuntosCarga />
    </div>
  );
}

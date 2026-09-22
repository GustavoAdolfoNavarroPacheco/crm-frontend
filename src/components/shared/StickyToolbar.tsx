import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** Variable CSS (en el contenedor de scroll de MainLayout) con el alto de la barra fija. */
export const TABLE_STICKY_TOP_VAR = '--table-sticky-top';

interface StickyToolbarProps {
  children: ReactNode;
  className?: string;
}

/**
 * Barra de filtros/acciones de una página que queda fija arriba al hacer scroll, para poder
 * buscar, filtrar o crear sin volver al inicio. Publica su alto en `--table-sticky-top` sobre
 * el contenedor de scroll de MainLayout (`[data-main-scroll]`): el encabezado de ExcelTable lo
 * usa como `top`, así queda pegado justo DEBAJO de esta barra en vez de al borde superior.
 *
 * Debe ser hijo directo del contenedor raíz de la página (el que también envuelve la tabla):
 * un elemento sticky solo se mantiene fijo mientras su padre sigue en pantalla. Ese contenedor
 * lleva `min-w-fit` para ensancharse con tablas más anchas que la vista: así la barra tiene
 * espacio para quedarse fija también en horizontal (`left` = margen del contenido, ancho =
 * ancho visible, ambos publicados por MainLayout) y los botones no se van con ese scroll.
 *
 * `-mt-2 pt-2` / `-mb-3 pb-3`: el padding le da aire a la barra cuando está fija (y fondo que
 * tapa las filas que pasan por debajo), y el margen negativo lo compensa para que en reposo
 * la página quede exactamente igual que antes. El box-shadow + clip-path extienden el fondo
 * hacia los lados (solo en horizontal): cubren las franjas del padding del layout, por donde
 * si no asomarían las filas por encima del encabezado al desplazarse en horizontal.
 */
export function StickyToolbar({ children, className }: StickyToolbarProps) {
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    const scroller = el?.closest<HTMLElement>('[data-main-scroll]');
    if (!el || !scroller) return;
    const publicar = () => scroller.style.setProperty(TABLE_STICKY_TOP_VAR, `${el.offsetHeight}px`);
    publicar();
    const observer = new ResizeObserver(publicar);
    observer.observe(el);
    return () => {
      observer.disconnect();
      scroller.style.removeProperty(TABLE_STICKY_TOP_VAR);
    };
  }, []);

  return (
    <div
      ref={ref}
      className={cn(
        'sticky top-0 z-20 -mt-2 -mb-3 shrink-0 bg-surface-accent pb-3 pt-2',
        'left-[var(--main-content-left,0px)] w-[var(--main-content-width,auto)]',
        '[box-shadow:0_0_0_100vmax_hsl(var(--surface-accent))] [clip-path:inset(0_-100vmax)]',
        className,
      )}
    >
      {children}
    </div>
  );
}

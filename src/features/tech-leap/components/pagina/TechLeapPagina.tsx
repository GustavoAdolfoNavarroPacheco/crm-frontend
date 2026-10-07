import type { ReactNode } from 'react';
import { StickyToolbar } from '@/components/shared/StickyToolbar';
import { EsqueletoKpis, EsqueletoTabla } from '@/components/shared/esqueleto/Esqueletos';
import { cn } from '@/lib/utils';

interface TechLeapPaginaProps {
  /** Franja de 4 cifras (KpiGrid) sobre la barra de herramientas. Todas las listas de Tech Leap la llevan. */
  resumen?: ReactNode;
  /** Izquierda de la barra: conmutador de vista, buscador, filtros. */
  filtros?: ReactNode;
  /** Derecha de la barra: acciones (exportar, importar, crear). La acción principal va al final. */
  acciones?: ReactNode;
  /**
   * `lista`: la tabla llena el alto restante (Vacantes, Candidatos, Vinculaciones).
   * `libre`: el contenido define su alto (Oportunidades).
   * `acotada`: página con alto acotado por MainLayout y un tablero que lo llena (Tareas).
   */
  variante?: 'lista' | 'libre' | 'acotada';
  /** Diálogos y otros elementos que no ocupan lugar en la maquetación. */
  extras?: ReactNode;
  /**
   * Mientras llegan los datos: las cifras y el contenido se sustituyen por un esqueleto (en lugar de mostrar
   * ceros y una lista vacía). La barra de herramientas sigue visible, porque no depende de los datos.
   */
  cargando?: boolean;
  /** Esqueleto del contenido cuando `cargando` (por defecto, una tabla; p. ej. un tablero para Tareas). */
  esqueletoContenido?: ReactNode;
  children: ReactNode;
}

const RAIZ: Record<NonNullable<TechLeapPaginaProps['variante']>, string> = {
  lista: 'flex h-full min-w-fit flex-col gap-4',
  libre: 'flex min-w-fit flex-col gap-4',
  // lg:flex-1 y no lg:h-full: MainLayout solo da min-height a su contenedor, así que un alto en %
  // no se resuelve; flex-1 sí llena el sobrante y deja crecer más allá si el tablero se expande.
  acotada: 'flex min-w-fit flex-col gap-4 lg:min-h-0 lg:flex-1',
};

/**
 * Plantilla ÚNICA de las páginas de lista de Tech Leap: [cifras] → [barra de herramientas fija] →
 * contenido. El título lo pone la barra superior (TopNavbar), no la página. Así Vacantes,
 * Candidatos, Vinculaciones, Oportunidades y Tareas comparten orden, espaciado, alto de controles
 * y comportamiento del scroll; cambiar uno de esos detalles es cambiar este archivo, no cinco.
 */
export function TechLeapPagina({ resumen, filtros, acciones, variante = 'lista', extras, cargando = false, esqueletoContenido, children }: TechLeapPaginaProps) {
  const hayBarra = !!filtros || !!acciones;
  const cifras = cargando ? <EsqueletoKpis cantidad={4} /> : resumen;
  const contenido = cargando ? (esqueletoContenido ?? <EsqueletoTabla filas={10} columnas={6} />) : children;
  return (
    <div className={cn(RAIZ[variante])}>
      {/* Con una tabla más ancha que la vista la página se desplaza en horizontal; las cifras se quedan
          fijas y del ancho visible (variables que publica MainLayout) en vez de cortarse. */}
      {cifras && (
        <div className="sticky left-(--main-content-left,0px) w-[min(100%,var(--main-content-width,100%))]">{cifras}</div>
      )}
      {hayBarra && (
        <StickyToolbar>
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-3 gap-y-2">
            <div className="flex min-w-0 flex-wrap items-center gap-2">{filtros}</div>
            {acciones && <div className="flex flex-wrap items-center gap-2">{acciones}</div>}
          </div>
        </StickyToolbar>
      )}
      {variante === 'lista' ? <div className={cn('min-h-0 flex-1', !cargando && 'animate-in fade-in-0 duration-500')}>{contenido}</div> : contenido}
      {extras}
    </div>
  );
}

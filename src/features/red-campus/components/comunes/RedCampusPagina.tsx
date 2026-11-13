import type { ReactNode } from 'react';
import { StickyToolbar } from '@/components/shared/StickyToolbar';
import { EsqueletoKpis, EsqueletoTabla } from '@/components/shared/esqueleto/Esqueletos';

interface RedCampusPaginaProps {
  /** Franja de hasta 4 cifras (KpiGrid) sobre la barra de herramientas. */
  resumen?: ReactNode;
  /** Izquierda de la barra: filtro rápido y «Filtros». */
  filtros?: ReactNode;
  /** Derecha de la barra: acciones; la principal va al final. */
  acciones?: ReactNode;
  /** Mientras llegan los datos: cifras y contenido se reemplazan por esqueletos (no ceros ni listas vacías). */
  cargando?: boolean;
  esqueletoContenido?: ReactNode;
  /** Un aviso (p. ej. «solo lectura») entre la barra y el contenido. */
  aviso?: ReactNode;
  /** Diálogos y otros elementos que no ocupan lugar en la maquetación. */
  extras?: ReactNode;
  /** El contenido (un tablero) es más ancho que la vista: la página se ensancha con él para que la barra fija siga fija. */
  anchoLibre?: boolean;
  children: ReactNode;
}

/**
 * Plantilla ÚNICA de las pantallas de lista de Red Campus: [cifras] → [barra fija: filtros a la izquierda, acciones a la derecha] →
 * aviso → contenido. Mismo orden, mismos espacios (gap-4) y mismo alto de controles en todas; el título lo pone la barra superior.
 */
export function RedCampusPagina({ resumen, filtros, acciones, cargando = false, esqueletoContenido, aviso, extras, anchoLibre = false, children }: RedCampusPaginaProps) {
  const hayBarra = !!filtros || !!acciones;
  return (
    <div className={anchoLibre ? 'flex min-w-fit flex-col gap-4' : 'flex flex-col gap-4'}>
      {cargando ? <EsqueletoKpis cantidad={4} /> : resumen}
      {hayBarra && (
        <StickyToolbar>
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
            <div className="flex min-w-0 flex-wrap items-center gap-2">{filtros}</div>
            {acciones && <div className="flex flex-wrap items-center gap-2">{acciones}</div>}
          </div>
        </StickyToolbar>
      )}
      {aviso}
      {cargando ? (esqueletoContenido ?? <EsqueletoTabla filas={6} columnas={4} />) : <div className="animate-in fade-in-0 duration-500 motion-reduce:animate-none">{children}</div>}
      {extras}
    </div>
  );
}

/**
 * Un grupo de filas en una sola tarjeta con separadores. El título solo se pone cuando hay más de un grupo a la vista (si no, repite el filtro);
 * no lleva contador: la cifra vive en el filtro rápido, una sola vez.
 */
export function GrupoFilas({ titulo, tono, children }: { titulo?: string; tono?: 'alerta' | 'neutro'; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      {titulo && <h3 className={`text-sm font-semibold ${tono === 'alerta' ? 'text-rose-700 dark:text-rose-400' : 'text-foreground'}`}>{titulo}</h3>}
      <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card shadow-xs">{children}</ul>
    </section>
  );
}

import { Plus, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface AccionRapida {
  id: string;
  etiqueta: string;
  icon: LucideIcon;
  onClick: () => void;
}

/** Las acciones reparten todo el ancho: 2 → mitad y mitad, 3 → tercios; 4 o más, de a 4. */
const COLUMNAS_ESCRITORIO: Record<number, string> = { 1: 'lg:grid-cols-1', 2: 'lg:grid-cols-2', 3: 'lg:grid-cols-3' };

/**
 * "Acciones rápidas" de los Dashboards: tarjetas del mismo tamaño que crean un registro sin
 * salir del inicio. Una fila en escritorio (tantas columnas como acciones), 2 por fila en móvil.
 */
export function AccionesRapidas({ acciones }: { acciones: AccionRapida[] }) {
  return (
    <section aria-labelledby="acciones-rapidas-titulo">
      <h2 id="acciones-rapidas-titulo" className="mb-2 text-sm font-semibold text-foreground">Acciones rápidas</h2>
      <div className={cn('grid grid-cols-2 gap-3', COLUMNAS_ESCRITORIO[acciones.length] ?? 'lg:grid-cols-4')}>
        {acciones.map(({ id, etiqueta, icon: Icon, onClick }) => (
          <button
            key={id}
            type="button"
            onClick={onClick}
            // Tres columnas (ícono · título · "+"): el título a la izquierda, junto al ícono, y
            // centrado en vertical. En móvil: ícono arriba y título centrado debajo.
            // Al pasar el cursor todo el botón se vuelve azul. El color cambia sin animación a
            // propósito: animar el fondo cruza colores al cambiar de tema claro/oscuro.
            className="group flex min-w-0 flex-col items-center gap-2 rounded-xl border border-border bg-card p-3 shadow-xs transition-[transform,box-shadow,border-color] duration-200 hover:-translate-y-px hover:border-primary hover:bg-primary hover:shadow-md focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring motion-reduce:hover:translate-y-0 sm:grid sm:grid-cols-[2rem_minmax(0,1fr)_2rem] sm:items-center sm:gap-3 sm:px-3 sm:py-2"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary group-hover:bg-primary-foreground/20 group-hover:text-primary-foreground sm:h-8 sm:w-8">
              <Icon className="h-5 w-5 sm:h-4 sm:w-4" aria-hidden="true" />
            </span>
            <span className="min-w-0 truncate text-center text-sm font-semibold text-foreground group-hover:text-primary-foreground sm:text-left">{etiqueta}</span>
            <Plus className="hidden h-4 w-4 justify-self-center text-muted-foreground group-hover:text-primary-foreground sm:block" aria-hidden="true" />
          </button>
        ))}
      </div>
    </section>
  );
}

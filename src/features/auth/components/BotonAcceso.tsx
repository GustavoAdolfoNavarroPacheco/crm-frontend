import type { ReactNode } from 'react';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

/** Clases del ícono de un proveedor: crece y se inclina un poco cuando el cursor está sobre el botón (`group`). */
export const ICONO_PROVEEDOR = 'h-4 w-4 shrink-0 transition-transform duration-300 ease-out group-hover:scale-110 group-hover:-rotate-6 motion-reduce:transition-none motion-reduce:group-hover:rotate-0 motion-reduce:group-hover:scale-100';

interface BotonAccesoProps {
  /** Ícono del proveedor (con `ICONO_PROVEEDOR` o animación propia dentro del `group`). */
  icono: ReactNode;
  etiqueta: string;
  /** Texto mientras se espera la ventana del proveedor. */
  etiquetaCargando: string;
  /** Este es el proveedor en curso: muestra el spinner y el texto de espera. */
  cargando: boolean;
  /** Ya hay un acceso en curso (de este u otro proveedor): no se puede volver a pulsar. */
  deshabilitado: boolean;
  onClick: () => void;
  /** Retraso (ms) de la entrada, para que los botones aparezcan uno tras otro. */
  retrasoEntrada?: number;
}

/**
 * Botón de acceso con un proveedor (Google, Microsoft) y sus animaciones:
 *  · Entrada: sube y aparece, uno tras otro (`retrasoEntrada`).
 *  · Sin bordes: la forma la dan las sombras (una sombra suave y un filo de luz arriba en reposo).
 *  · Cursor encima: se eleva, la sombra toma el azul de marca, cruza un destello y el ícono se mueve.
 *  · Al presionar: se hunde (sombra interior).
 *  · En curso: el ícono se cambia por un spinner y el texto dice que está conectando; el otro botón queda apagado.
 * Con «reducir movimiento» en el sistema no hay desplazamientos, destello ni entrada: solo el cambio de color.
 */
export function BotonAcceso({ icono, etiqueta, etiquetaCargando, cargando, deshabilitado, onClick, retrasoEntrada = 0 }: BotonAccesoProps) {
  return (
    <div
      className="animate-in fade-in-0 slide-in-from-bottom-3 fill-mode-backwards duration-500 motion-reduce:animate-none"
      style={{ animationDelay: `${retrasoEntrada}ms` }}
    >
      <Button
        type="button"
        variant="secondary"
        onClick={onClick}
        disabled={deshabilitado}
        aria-busy={cargando}
        className={cn(
          // Sin borde (la variante `secondary` no lo trae): la superficie, un paso más clara que la tarjeta, y las sombras definen el botón.
          // Las sombras van como `shadow-[…]` (no `sombra-*`) para que el anillo de foco del teclado, que también es una sombra, se siga sumando.
          'group relative h-12 w-full gap-2.5 overflow-hidden text-sm font-medium text-foreground',
          'shadow-[0_1px_2px_hsl(var(--sombra)/0.5),0_6px_14px_-6px_hsl(var(--sombra)/0.6),inset_0_1px_0_hsl(var(--foreground)/0.07)]',
          // Cambios suaves de posición, escala, sombra y color (el botón base solo anima el color).
          'transition-[translate,scale,box-shadow,background-color,color] duration-300 ease-out',
          // Cursor encima: elevación y resplandor del azul de marca (en la sombra, no en un borde).
          'hover:enabled:-translate-y-0.5 hover:enabled:bg-accent hover:enabled:shadow-[0_2px_4px_hsl(var(--sombra)/0.45),0_14px_28px_-10px_hsl(var(--marca)/0.6),inset_0_1px_0_hsl(var(--foreground)/0.1)]',
          // Al presionar: se hunde.
          'active:enabled:translate-y-0 active:enabled:scale-[0.985] active:enabled:shadow-[inset_0_2px_6px_hsl(var(--sombra)/0.55)]',
          // Destello: una franja inclinada que cruza el botón (keyframes `destello-acceso` en index.css).
          "after:pointer-events-none after:absolute after:inset-y-0 after:-left-2/5 after:w-2/5 after:bg-gradient-to-r after:from-transparent after:via-foreground/15 after:to-transparent after:opacity-0 after:content-['']",
          'hover:enabled:after:animate-destello-acceso',
          // Sin movimiento si la persona lo pidió.
          'motion-reduce:transition-colors motion-reduce:hover:enabled:translate-y-0 motion-reduce:active:enabled:scale-100 motion-reduce:hover:enabled:after:animate-none',
          // El botón en curso se queda a plena opacidad (con su spinner); solo el otro se apaga.
          cargando && 'disabled:opacity-100',
        )}
      >
        {/* El spinner sigue girando con «reducir movimiento»: es la señal de que algo está pasando, no un adorno. */}
        {cargando ? <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" /> : icono}
        <span>{cargando ? etiquetaCargando : etiqueta}</span>
      </Button>
    </div>
  );
}

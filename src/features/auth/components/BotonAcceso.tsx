import type { ReactNode } from 'react';
import { ArrowRight, Loader2 } from 'lucide-react';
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
 * Botón de acceso con un proveedor (Google, Microsoft) y sus animaciones. Rectángulo de esquinas redondeadas, sin borde ni sombras, en azul
 * marino con degradado (tokens `--acceso-boton*`: va dentro del panel `.acceso-claro`). Por dentro: ícono, separador fino, texto y flecha.
 *  · Entrada: sube y aparece, uno tras otro (`retrasoEntrada`).
 *  · Cursor encima: se eleva y se aclara, la flecha avanza, cruza un destello y el ícono se mueve.
 *  · Al presionar: se encoge un poco.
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
          // Sin borde ni sombras: el azul marino en degradado de izquierda a derecha. El texto usa el token de la raíz (claro sobre marino).
          // El anillo de foco del teclado (`focus-visible:ring-2` del botón base) sí se conserva.
          'group relative h-auto min-h-12 w-full justify-start gap-0 overflow-hidden rounded-xl py-2 bg-gradient-to-r from-[hsl(var(--acceso-boton))] to-[hsl(var(--acceso-boton-claro))] px-4 text-sm font-semibold text-foreground',
          // Cambios suaves de posición, escala y brillo (el botón base solo anima el color).
          'transition-[translate,scale,filter] duration-300 ease-out',
          // Cursor encima: elevación y un poco más de brillo.
          'hover:enabled:-translate-y-0.5 hover:enabled:brightness-110',
          // Al presionar: se encoge un poco.
          'active:enabled:translate-y-0 active:enabled:scale-[0.985]',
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
        <span className="flex w-8 shrink-0 items-center justify-center">
          {cargando ? <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" /> : icono}
        </span>
        <span aria-hidden="true" className="mx-3 h-6 w-px shrink-0 bg-foreground/25" />
        {/* `min-w-0` y `whitespace-normal`: en pantallas estrechas el texto baja de línea en vez de empujar la flecha fuera del botón. */}
        <span className="min-w-0 flex-1 whitespace-normal text-left leading-tight">{cargando ? etiquetaCargando : etiqueta}</span>
        <ArrowRight
          className="h-4 w-4 shrink-0 transition-transform duration-300 ease-out group-hover:translate-x-1 motion-reduce:transition-none motion-reduce:group-hover:translate-x-0"
          aria-hidden="true"
        />
      </Button>
    </div>
  );
}

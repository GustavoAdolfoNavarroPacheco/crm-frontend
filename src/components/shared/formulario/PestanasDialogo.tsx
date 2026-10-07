import { useRef } from 'react';
import { useHorizontalSlidingIndicator } from '@/hooks/useHorizontalSlidingIndicator';
import { cn } from '@/lib/utils';

export interface PestanaDialogo<T extends string> {
  clave: T;
  etiqueta: string;
  /** Número o porcentaje pequeño junto al nombre (p. ej. cuántas notas tiene la bitácora). */
  contador?: string | number;
  /** Por defecto visible. */
  visible?: boolean;
}

interface PestanasDialogoProps<T extends string> {
  pestanas: PestanaDialogo<T>[];
  activa: NoInfer<T>;
  onCambiar: (clave: NoInfer<T>) => void;
  /** Nombre accesible de la lista de pestañas. */
  etiqueta: string;
  /** Ajusta el contenedor (por defecto lleva una línea que lo separa del título). */
  className?: string;
}

/**
 * Barra de pestañas del encabezado de un diálogo (Oportunidad, Candidato…): texto con una línea azul
 * que se desliza a la pestaña activa y contadores como números simples. Va dentro del
 * `DialogHeader`, pegada a su borde inferior (el encabezado debe tener `pb-0`).
 */
export function PestanasDialogo<T extends string>({ pestanas, activa, onCambiar, etiqueta, className }: PestanasDialogoProps<T>) {
  const contenedor = useRef<HTMLDivElement>(null);
  const indicador = useHorizontalSlidingIndicator(contenedor, activa);

  return (
    <div className={cn('-mx-6 mt-4 overflow-x-auto border-t border-border px-6 pt-1.5 scrollbar-hide', className)}>
      <div ref={contenedor} role="tablist" aria-label={etiqueta} className="relative flex min-w-max gap-1 pb-2">
        <span
          aria-hidden="true"
          className="absolute bottom-2 top-0 transition-[left,width,opacity] duration-300 [transition-timing-function:cubic-bezier(0.4,0,0.2,1)] motion-reduce:transition-none"
          style={{ left: indicador.style.left, width: indicador.style.width, opacity: indicador.style.opacity }}
        >
          <span className="absolute inset-x-2 -bottom-2 h-0.5 rounded-full bg-primary" />
        </span>
        {pestanas.filter((p) => p.visible !== false).map((p) => {
          const esActiva = activa === p.clave;
          return (
            <button
              key={p.clave}
              ref={(el) => indicador.registerItem(p.clave, el)}
              type="button"
              role="tab"
              aria-selected={esActiva}
              onClick={() => onCambiar(p.clave)}
              className={cn(
                'relative z-10 flex h-8 items-center gap-1.5 whitespace-nowrap rounded-md px-3 text-sm transition-colors focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-primary/40',
                esActiva ? 'font-medium text-foreground' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {p.etiqueta}
              {p.contador !== undefined && (
                <span className={cn('text-xs tabular-nums', esActiva ? 'text-primary' : 'text-muted-foreground/80')}>{p.contador}</span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

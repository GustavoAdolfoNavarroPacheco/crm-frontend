import { forwardRef, useRef, type ComponentType, type ReactNode } from 'react';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useHorizontalSlidingIndicator } from '@/hooks/useHorizontalSlidingIndicator';
import { cn } from '@/lib/utils';

// Los controles de filtrado viven en components/shared/filtros (los comparten todos los apartados); aquí se
// reexportan con los nombres que ya usan las páginas de Tech Leap.
export {
  CONTROL_BARRA,
  BuscadorFiltro as BuscadorTechLeap,
  SelectorFiltro as FiltroTechLeap,
  FiltrosDesplegable as FiltrosDesplegableTechLeap,
  CampoFiltro as CampoFiltroTechLeap,
} from '@/components/shared/filtros/ControlesFiltro';

interface ConmutadorProps<T extends string> {
  valor: T;
  onChange: (valor: NoInfer<T>) => void;
  opciones: { clave: NoInfer<T>; etiqueta: string; icono: ComponentType<{ className?: string }> }[];
}

/** Interruptor segmentado (Tablero / Lista) con indicador deslizante; el mismo en todas las páginas. */
export function ConmutadorVistaTechLeap<T extends string>({ valor, onChange, opciones }: ConmutadorProps<T>) {
  const contenedor = useRef<HTMLDivElement>(null);
  const indicador = useHorizontalSlidingIndicator(contenedor, valor);
  return (
    <div ref={contenedor} role="tablist" className="relative grid h-10 shrink-0 auto-cols-fr grid-flow-col items-center gap-1 rounded-lg border border-border bg-card p-1 shadow-xs">
      <span
        aria-hidden="true"
        className="absolute bottom-1 top-1 rounded-md bg-primary transition-[left,width] duration-300 ease-out"
        style={{ left: indicador.style.left, width: indicador.style.width, opacity: indicador.style.opacity }}
      />
      {opciones.map(({ clave, etiqueta, icono: Icono }) => (
        <button
          key={clave}
          type="button"
          role="tab"
          aria-selected={valor === clave}
          ref={(el) => indicador.registerItem(clave, el)}
          onClick={() => onChange(clave)}
          className={cn(
            'relative z-10 flex h-full min-w-[96px] items-center justify-center gap-1.5 rounded-md px-3 text-sm font-medium outline-hidden transition-colors focus-visible:ring-2 focus-visible:ring-ring',
            valor === clave ? 'text-primary-foreground' : 'text-muted-foreground hover:text-foreground',
          )}
        >
          <Icono className="h-4 w-4" />
          {etiqueta}
        </button>
      ))}
    </div>
  );
}

interface BotonIconoProps extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  icono: ComponentType<{ className?: string }>;
  /** Nombre accesible del botón (y texto del tooltip si no se da otro). */
  etiqueta: string;
  /** Texto del tooltip cuando conviene explicar algo más, p. ej. por qué está deshabilitado. */
  ayuda?: string;
  /** Reemplaza el ícono mientras algo está en curso (p. ej. un spinner). */
  cargando?: ReactNode;
}

/** Botón cuadrado (1×1) de solo ícono para la barra de herramientas: blanco, con halo azul al pasar el cursor. */
export const BotonIconoTechLeap = forwardRef<HTMLButtonElement, BotonIconoProps>(function BotonIconoTechLeap({ icono: Icono, etiqueta, ayuda, cargando, className, ...props }, ref) {
  return (
    <Tooltip>
      {/* El tooltip va en un span: un botón deshabilitado no recibe el cursor, y así igual explica por qué. */}
      <TooltipTrigger asChild>
        <span className="inline-flex shrink-0">
          <button
            ref={ref}
            type="button"
            aria-label={etiqueta}
            className={cn(
              'flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-border bg-card text-muted-foreground shadow-xs outline-hidden transition-all duration-200',
              'hover:border-primary/30 hover:text-primary hover:shadow-[0_0_0_3px_hsl(var(--primary)/0.10)] active:scale-95',
              'focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 motion-reduce:transition-none',
              className,
            )}
            {...props}
          >
            {cargando ?? <Icono className="h-4 w-4" />}
          </button>
        </span>
      </TooltipTrigger>
      <TooltipContent>{ayuda ?? etiqueta}</TooltipContent>
    </Tooltip>
  );
});

import { forwardRef, useRef, type ComponentType, type ReactNode } from 'react';
import { Search, SlidersHorizontal } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useHorizontalSlidingIndicator } from '@/hooks/useHorizontalSlidingIndicator';
import { cn } from '@/lib/utils';
import { TEXT_LIMITS } from '@/lib/validation';

/** Alto y tamaño de texto únicos de los controles de la barra de herramientas de Tech Leap. */
export const CONTROL_BARRA = 'h-10 text-sm';

interface BuscadorProps {
  valor: string;
  onChange: (valor: string) => void;
  placeholder: string;
  /** Ancho en pantallas anchas; en móvil siempre ocupa todo. */
  ancho?: 'normal' | 'amplio' | 'completo';
}

export function BuscadorTechLeap({ valor, onChange, placeholder, ancho = 'normal' }: BuscadorProps) {
  return (
    <div className={cn('relative w-full', ancho === 'amplio' && 'sm:w-[360px]', ancho === 'normal' && 'sm:w-[300px]')}>
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
      <Input
        type="search"
        aria-label={placeholder}
        value={valor}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        maxLength={TEXT_LIMITS.busqueda}
        className={cn(CONTROL_BARRA, 'bg-card pl-9')}
      />
    </div>
  );
}

interface FiltroProps<T extends string> {
  valor: T;
  onChange: (valor: NoInfer<T>) => void;
  /** Texto de la opción que quita el filtro, p. ej. «Todos los estados». */
  todos: string;
  valorTodos: NoInfer<T>;
  opciones: { value: NoInfer<T>; label: string }[];
  etiqueta: string;
  ancho?: string;
}

export function FiltroTechLeap<T extends string>({ valor, onChange, todos, valorTodos, opciones, etiqueta, ancho = 'w-[220px]' }: FiltroProps<T>) {
  return (
    <Select value={valor} onValueChange={(v) => onChange(v as T)}>
      <SelectTrigger aria-label={etiqueta} className={cn(CONTROL_BARRA, 'bg-card', ancho)}>
        <SelectValue placeholder={etiqueta} />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={valorTodos}>{todos}</SelectItem>
        {opciones.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
      </SelectContent>
    </Select>
  );
}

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
    <div ref={contenedor} role="tablist" className="relative grid h-10 shrink-0 auto-cols-fr grid-flow-col items-center gap-1 rounded-lg border border-border bg-card p-1 shadow-sm">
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
            'relative z-10 flex h-full min-w-[96px] items-center justify-center gap-1.5 rounded-md px-3 text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring',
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

interface FiltrosDesplegableProps {
  /** Cuántos filtros están aplicando algo ahora (se muestra en la insignia). */
  activos: number;
  onLimpiar: () => void;
  children: ReactNode;
}

/** Botón «Filtros» que reúne la búsqueda y los desplegables en un panel, para dejar la barra limpia. */
export function FiltrosDesplegableTechLeap({ activos, onLimpiar, children }: FiltrosDesplegableProps) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          className={cn(
            CONTROL_BARRA,
            'inline-flex shrink-0 items-center gap-2 rounded-md border bg-card px-3 font-medium text-foreground shadow-sm outline-none transition-all duration-200',
            'hover:border-primary/30 hover:text-primary hover:shadow-[0_0_0_3px_hsl(var(--primary)/0.10)] active:scale-[0.97]',
            'focus-visible:ring-2 focus-visible:ring-ring data-[state=open]:border-primary/30 data-[state=open]:text-primary data-[state=open]:shadow-[0_0_0_3px_hsl(var(--primary)/0.10)] motion-reduce:transition-none',
            activos > 0 ? 'border-primary/40' : 'border-border',
          )}
        >
          <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
          Filtros
          {activos > 0 && (
            <span aria-label={`${activos} ${activos === 1 ? 'filtro activo' : 'filtros activos'}`} className="flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-xs font-medium text-primary-foreground">
              {activos}
            </span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[320px] max-w-[calc(100vw-2rem)] p-4">
        <div className="mb-3 flex items-center justify-between">
          <p className="text-sm font-medium text-foreground">Filtros</p>
          {activos > 0 && (
            <button type="button" onClick={onLimpiar} className="rounded text-xs text-muted-foreground outline-none transition-colors hover:text-primary focus-visible:ring-2 focus-visible:ring-ring">
              Quitar filtros
            </button>
          )}
        </div>
        <div className="flex flex-col gap-3">{children}</div>
      </PopoverContent>
    </Popover>
  );
}

/** Campo con etiqueta dentro del panel de filtros. */
export function CampoFiltroTechLeap({ etiqueta, children }: { etiqueta: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-xs text-muted-foreground">{etiqueta}</span>
      {children}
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
              'flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-border bg-card text-muted-foreground shadow-sm outline-none transition-all duration-200',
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

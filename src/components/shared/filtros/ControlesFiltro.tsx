import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { Search, SlidersHorizontal } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { TEXT_LIMITS } from '@/lib/validation';

/**
 * Controles de filtrado ÚNICOS de la aplicación: un solo botón «Filtros» que abre un panel con la búsqueda y los
 * desplegables, con insignia de cuántos filtros están activos y «Quitar filtros». Lo usan Tech Leap, IA Academy,
 * Hubux y Configuración; cambiar el aspecto de un botón de filtros es cambiar este archivo.
 */

/** Alto y tamaño de texto únicos de los controles de la barra de herramientas. */
export const CONTROL_BARRA = 'h-10 text-sm';

interface BuscadorSelectorFiltroProps {
  valor: string;
  onChange: (valor: string) => void;
  placeholder: string;
  /** Ancho en pantallas anchas; en móvil siempre ocupa todo. */
  ancho?: 'compacto' | 'normal' | 'amplio' | 'completo';
}

export function BuscadorFiltro({ valor, onChange, placeholder, ancho = 'normal' }: BuscadorSelectorFiltroProps) {
  return (
    <div className={cn('relative w-full', ancho === 'compacto' && 'min-[480px]:w-[220px]', ancho === 'amplio' && 'sm:w-[360px]', ancho === 'normal' && 'sm:w-[300px]')}>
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

interface SelectorFiltroProps<T extends string> {
  valor: T;
  onChange: (valor: NoInfer<T>) => void;
  /** Texto de la opción que quita el filtro, p. ej. «Todos los estados». */
  todos: string;
  valorTodos: NoInfer<T>;
  opciones: { value: NoInfer<T>; label: string }[];
  etiqueta: string;
  ancho?: string;
}

export function SelectorFiltro<T extends string>({ valor, onChange, todos, valorTodos, opciones, etiqueta, ancho = 'w-[220px]' }: SelectorFiltroProps<T>) {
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

/** Botón «Filtros» (icono + insignia con los filtros activos): el mismo en todas las páginas. */
export const BotonFiltros = forwardRef<HTMLButtonElement, { activos: number } & ButtonHTMLAttributes<HTMLButtonElement>>(function BotonFiltros({ activos, className, ...props }, ref) {
  return (
    <button
      ref={ref}
      type="button"
      className={cn(
        CONTROL_BARRA,
        'inline-flex shrink-0 items-center gap-2 rounded-md border bg-card px-3 font-medium text-foreground shadow-xs outline-hidden transition-all duration-200',
        'hover:border-primary/30 hover:text-primary hover:shadow-[0_0_0_3px_hsl(var(--primary)/0.10)] active:scale-[0.97]',
        'focus-visible:ring-2 focus-visible:ring-ring data-[state=open]:border-primary/30 data-[state=open]:text-primary data-[state=open]:shadow-[0_0_0_3px_hsl(var(--primary)/0.10)] motion-reduce:transition-none',
        activos > 0 ? 'border-primary/40' : 'border-border',
        className,
      )}
      {...props}
    >
      <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
      Filtros
      {activos > 0 && (
        <span aria-label={`${activos} ${activos === 1 ? 'filtro activo' : 'filtros activos'}`} className="flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-xs font-medium text-primary-foreground">
          {activos}
        </span>
      )}
    </button>
  );
});

interface FiltrosDesplegableProps {
  /** Cuántos filtros están aplicando algo ahora (se muestra en la insignia). */
  activos: number;
  onLimpiar: () => void;
  children: ReactNode;
  /** Clases extra para el botón (p. ej. ocupar el ancho de una celda en móvil). */
  className?: string;
}

/** Botón «Filtros» que reúne la búsqueda y los desplegables en un panel, para dejar la barra limpia. */
export function FiltrosDesplegable({ activos, onLimpiar, children, className }: FiltrosDesplegableProps) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <BotonFiltros activos={activos} className={className} />
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[320px] max-w-[calc(100vw-2rem)] p-4">
        <div className="mb-3 flex items-center justify-between">
          <p className="text-sm font-medium text-foreground">Filtros</p>
          {activos > 0 && (
            <button type="button" onClick={onLimpiar} className="rounded text-xs text-muted-foreground outline-hidden transition-colors hover:text-primary focus-visible:ring-2 focus-visible:ring-ring">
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
export function CampoFiltro({ etiqueta, children }: { etiqueta: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-xs text-muted-foreground">{etiqueta}</span>
      {children}
    </div>
  );
}


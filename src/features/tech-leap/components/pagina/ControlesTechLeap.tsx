import { useRef, type ComponentType } from 'react';
import { Search } from 'lucide-react';
import { Input } from '@/components/ui/input';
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
  ancho?: 'normal' | 'amplio';
}

export function BuscadorTechLeap({ valor, onChange, placeholder, ancho = 'normal' }: BuscadorProps) {
  return (
    <div className={cn('relative w-full', ancho === 'amplio' ? 'sm:w-[360px]' : 'sm:w-[300px]')}>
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
    <div ref={contenedor} role="tablist" className="relative flex h-10 shrink-0 items-center gap-1 rounded-lg border border-border bg-card p-1 shadow-sm">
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
            'relative z-10 flex h-full items-center gap-1.5 rounded-md px-3 text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring',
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

import { useMemo, useState } from 'react';
import { Check, ChevronsUpDown, MapPin, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { getCiudadById, searchCiudades } from '@/data/colombiaDivipola';
import { cn } from '@/lib/utils';
import { TEXT_LIMITS } from '@/lib/validation';
import { CONTROL } from './estilos';

interface SelectorCiudadProps {
  id: string;
  /** Código DANE del municipio, o vacío. */
  valor: string;
  onChange: (ciudadId: string) => void;
  disabled?: boolean;
}

/** Buscador de municipios de Colombia (catálogo DANE); guarda el código DANE. */
export function SelectorCiudad({ id, valor, onChange, disabled }: SelectorCiudadProps) {
  const [abierto, setAbierto] = useState(false);
  const [busqueda, setBusqueda] = useState('');
  const seleccionada = valor ? getCiudadById(valor) : undefined;
  const resultados = useMemo(() => searchCiudades(busqueda, undefined, 12), [busqueda]);

  return (
    <Popover open={abierto} onOpenChange={(o) => { setAbierto(o); if (!o) setBusqueda(''); }}>
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={abierto}
          disabled={disabled}
          className={cn(CONTROL, 'w-full min-w-0 justify-between px-3 font-normal hover:bg-background', !seleccionada && 'text-muted-foreground')}
        >
          <span className="flex min-w-0 items-center gap-2">
            <MapPin className="h-4 w-4 shrink-0 text-muted-foreground" />
            <span className="truncate">{seleccionada ? `${seleccionada.nombre} · ${seleccionada.departamentoNombre}` : 'Buscar ciudad…'}</span>
          </span>
          <span className="ml-2 flex shrink-0 items-center gap-1">
            {seleccionada && !disabled && (
              <span
                role="button"
                tabIndex={0}
                aria-label="Quitar ciudad"
                onClick={(e) => { e.stopPropagation(); onChange(''); }}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); onChange(''); } }}
                className="flex h-5 w-5 items-center justify-center rounded text-muted-foreground hover:bg-foreground/10 hover:text-foreground"
              >
                <X className="h-3.5 w-3.5" />
              </span>
            )}
            <ChevronsUpDown className="h-4 w-4 opacity-50" />
          </span>
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[var(--radix-popover-trigger-width)] min-w-[280px] p-0" align="start">
        <Command shouldFilter={false}>
          <CommandInput value={busqueda} onValueChange={setBusqueda} placeholder="Escribe el nombre del municipio…" maxLength={TEXT_LIMITS.busqueda} className="text-sm" />
          <CommandList>
            <CommandEmpty className="py-6 text-center text-sm text-muted-foreground">
              {busqueda.trim() ? 'No se encontró ese municipio.' : 'Escribe para buscar.'}
            </CommandEmpty>
            <CommandGroup>
              {resultados.map((c) => (
                <CommandItem key={c.id} value={c.id} onSelect={() => { onChange(c.id); setAbierto(false); setBusqueda(''); }} className="gap-2">
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-sm">{c.nombre}</span>
                    <span className="truncate text-xs text-muted-foreground">{c.departamentoNombre}</span>
                  </span>
                  <Check className={cn('h-4 w-4 shrink-0 text-primary', valor === c.id ? 'opacity-100' : 'opacity-0')} />
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

import { useMemo, useState } from 'react';
import { Check, ChevronsUpDown, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { normalizeSearchText } from '@/data/colombiaDivipola';
import { cn } from '@/lib/utils';
import { TEXT_LIMITS } from '@/lib/validation';
import { CONTROL } from './estilos';

export interface OpcionCatalogo {
  id: string;
  nombre: string;
  /** Categoría bajo la que se agrupa en la lista. */
  grupo?: string;
}

interface SelectorMultipleCatalogoProps {
  id: string;
  opciones: OpcionCatalogo[];
  valor: string[];
  onChange: (ids: string[]) => void;
  /** Texto del botón cuando no hay nada elegido. */
  placeholder: string;
  buscarPlaceholder?: string;
  disabled?: boolean;
  /** Ids que no se pueden elegir (p. ej. ya están en otra lista). */
  deshabilitadas?: string[];
}

/**
 * Selector de varias opciones de un catálogo fijo, con búsqueda (sin tildes) y agrupado por categoría.
 * Lo elegido se ve como etiquetas debajo del botón, cada una con su «×».
 */
export function SelectorMultipleCatalogo({ id, opciones, valor, onChange, placeholder, buscarPlaceholder = 'Buscar…', disabled, deshabilitadas = [] }: SelectorMultipleCatalogoProps) {
  const [abierto, setAbierto] = useState(false);
  const seleccion = useMemo(() => new Set(valor), [valor]);
  const porId = useMemo(() => new Map(opciones.map((o) => [o.id, o])), [opciones]);

  const grupos = useMemo(() => {
    const mapa = new Map<string, OpcionCatalogo[]>();
    opciones.forEach((o) => {
      const clave = o.grupo ?? '';
      mapa.set(clave, [...(mapa.get(clave) ?? []), o]);
    });
    return [...mapa.entries()];
  }, [opciones]);

  const alternar = (opcionId: string) => {
    onChange(seleccion.has(opcionId) ? valor.filter((v) => v !== opcionId) : [...valor, opcionId]);
  };

  return (
    <div className="flex flex-col gap-2">
      <Popover open={abierto} onOpenChange={setAbierto}>
        <PopoverTrigger asChild>
          <Button
            id={id}
            type="button"
            variant="outline"
            role="combobox"
            aria-expanded={abierto}
            disabled={disabled}
            className={cn(CONTROL, 'w-full min-w-0 justify-between px-3 font-normal hover:bg-background', valor.length === 0 && 'text-muted-foreground')}
          >
            <span className="truncate">{valor.length === 0 ? placeholder : `${valor.length} ${valor.length === 1 ? 'seleccionada' : 'seleccionadas'}`}</span>
            <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-[var(--radix-popover-trigger-width)] min-w-[300px] p-0" align="start">
          <Command filter={(value, busqueda) => (normalizeSearchText(value).includes(normalizeSearchText(busqueda)) ? 1 : 0)}>
            <CommandInput placeholder={buscarPlaceholder} maxLength={TEXT_LIMITS.busqueda} className="text-sm" />
            <CommandList className="max-h-72">
              <CommandEmpty className="py-6 text-center text-sm text-muted-foreground">No hay coincidencias.</CommandEmpty>
              {grupos.map(([grupo, items]) => (
                <CommandGroup key={grupo} heading={grupo || undefined}>
                  {items.map((o) => (
                    <CommandItem
                      key={o.id}
                      value={`${o.nombre} ${grupo}`}
                      disabled={deshabilitadas.includes(o.id) && !seleccion.has(o.id)}
                      onSelect={() => alternar(o.id)}
                      className="gap-2"
                    >
                      <span className={cn('flex h-4 w-4 shrink-0 items-center justify-center rounded border', seleccion.has(o.id) ? 'border-primary bg-primary text-primary-foreground' : 'border-border')}>
                        {seleccion.has(o.id) && <Check className="h-3 w-3" strokeWidth={3} />}
                      </span>
                      <span className="truncate text-sm">{o.nombre}</span>
                    </CommandItem>
                  ))}
                </CommandGroup>
              ))}
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>

      {valor.length > 0 && (
        <ul className="flex flex-wrap gap-1.5" aria-label="Seleccionadas">
          {valor.map((v) => (
            <li key={v} className="inline-flex h-6 items-center gap-1 rounded-md border border-border bg-muted/40 pl-2 pr-1 text-xs text-foreground">
              {porId.get(v)?.nombre ?? v}
              {!disabled && (
                <button
                  type="button"
                  onClick={() => alternar(v)}
                  aria-label={`Quitar ${porId.get(v)?.nombre ?? v}`}
                  className="flex h-4 w-4 items-center justify-center rounded text-muted-foreground outline-none transition-colors hover:bg-foreground/10 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

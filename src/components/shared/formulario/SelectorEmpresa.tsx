import { useState } from 'react';
import { Building2, Check, ChevronsUpDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { useData } from '@/contexts/DataContext';
import { TEXT_LIMITS } from '@/lib/validation';
import { cn } from '@/lib/utils';
import { CONTROL } from './estilos';

interface SelectorEmpresaProps {
  id: string;
  valor: string;
  onChange: (empresaId: string) => void;
  invalido?: boolean;
  disabled?: boolean;
  /** Nombre a mostrar si el id guardado ya no está en la lista (p. ej. empresa eliminada). */
  nombreRespaldo?: string;
}

/**
 * Buscador de empresas del directorio general (por nombre o NIT), con ícono y NIT en cada
 * opción. Un solo componente para todos los formularios que eligen una empresa.
 */
export function SelectorEmpresa({ id, valor, onChange, invalido, disabled, nombreRespaldo }: SelectorEmpresaProps) {
  const { empresas } = useData();
  const [abierto, setAbierto] = useState(false);
  const seleccionada = empresas.find((e) => e.id === valor);
  const etiqueta = seleccionada?.nombre ?? nombreRespaldo;

  return (
    <Popover open={abierto} onOpenChange={setAbierto}>
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={abierto}
          aria-invalid={invalido}
          disabled={disabled}
          className={cn(CONTROL, 'w-full min-w-0 justify-between px-3 font-normal hover:bg-background', !etiqueta && 'text-muted-foreground')}
        >
          <span className="flex min-w-0 items-center gap-2">
            <Building2 className="h-4 w-4 shrink-0 text-muted-foreground" />
            <span className="truncate">{etiqueta ?? 'Buscar empresa…'}</span>
          </span>
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[var(--radix-popover-trigger-width)] min-w-[280px] p-0" align="start">
        <Command>
          <CommandInput placeholder="Buscar por nombre o NIT…" maxLength={TEXT_LIMITS.busqueda} className="text-sm" />
          <CommandList>
            <CommandEmpty className="py-6 text-center text-sm text-muted-foreground">No se encontraron empresas.</CommandEmpty>
            <CommandGroup>
              {[...empresas].sort((a, b) => a.nombre.localeCompare(b.nombre)).map((emp) => (
                <CommandItem
                  key={emp.id}
                  value={`${emp.nombre} ${emp.nit}`}
                  onSelect={() => {
                    onChange(emp.id);
                    setAbierto(false);
                  }}
                  className="gap-2.5 py-2"
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
                    <Building2 className="h-4 w-4" />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-sm font-medium">{emp.nombre}</span>
                    <span className="truncate text-xs text-muted-foreground">NIT {emp.nit}</span>
                  </span>
                  <Check className={cn('h-4 w-4 shrink-0 text-primary', valor === emp.id ? 'opacity-100' : 'opacity-0')} />
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

import { useMemo, useState } from 'react';
import { Building2, Check, ChevronsUpDown, User } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandSeparator } from '@/components/ui/command';
import { useData } from '@/contexts/DataContext';
import { TEXT_LIMITS } from '@/lib/validation';
import { cn } from '@/lib/utils';
import { CONTROL } from './estilos';

/** Empresa (NIT) o persona natural (CC) del directorio, con la empresa a la que pertenece. */
export interface Tercero {
  tipo: 'empresa' | 'cliente';
  id: string;
  empresaId: string;
  nombre: string;
  doc: string;
}

interface SelectorTerceroProps {
  id: string;
  empresaId: string;
  /** Vacío cuando lo elegido es una empresa. */
  clienteId: string;
  onChange: (tercero: Tercero) => void;
  invalido?: boolean;
  disabled?: boolean;
}

/**
 * Buscador "Empresa o Cliente" (facturas, proyectos): empresas y personas naturales en dos
 * grupos, con su documento, en un solo campo. Mismo aspecto que SelectorEmpresa.
 */
export function SelectorTercero({ id, empresaId, clienteId, onChange, invalido, disabled }: SelectorTerceroProps) {
  const { empresas, clientes } = useData();
  const [abierto, setAbierto] = useState(false);

  const listaEmpresas = useMemo<Tercero[]>(
    () => [...empresas].sort((a, b) => a.nombre.localeCompare(b.nombre)).map((e) => ({ tipo: 'empresa', id: e.id, empresaId: e.id, nombre: e.nombre, doc: e.nit })),
    [empresas],
  );
  const listaClientes = useMemo<Tercero[]>(
    () => [...clientes].sort((a, b) => a.nombre.localeCompare(b.nombre)).map((c) => ({ tipo: 'cliente', id: c.id, empresaId: c.empresaId, nombre: c.nombre, doc: c.cedula })),
    [clientes],
  );

  const etiqueta = clienteId
    ? clientes.find((c) => c.id === clienteId)?.nombre
    : empresaId
      ? empresas.find((e) => e.id === empresaId)?.nombre
      : undefined;
  const esCliente = !!clienteId;

  const elegir = (t: Tercero) => {
    onChange(t);
    setAbierto(false);
  };

  const opcion = (t: Tercero) => {
    const seleccionado = t.tipo === 'cliente' ? clienteId === t.id : !clienteId && empresaId === t.id;
    const Icono = t.tipo === 'empresa' ? Building2 : User;
    return (
      <CommandItem key={`${t.tipo}-${t.id}`} value={`${t.nombre} ${t.doc}`} onSelect={() => elegir(t)} className="gap-2.5 py-2">
        <span
          className={cn(
            'flex h-8 w-8 shrink-0 items-center justify-center rounded-md',
            t.tipo === 'empresa' ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground',
          )}
        >
          <Icono className="h-4 w-4" />
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-sm font-medium">{t.nombre}</span>
          <span className="truncate text-xs text-muted-foreground">
            {t.tipo === 'empresa' ? 'NIT' : 'CC'} {t.doc}
          </span>
        </span>
        <Check className={cn('h-4 w-4 shrink-0 text-primary', seleccionado ? 'opacity-100' : 'opacity-0')} />
      </CommandItem>
    );
  };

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
            {esCliente ? <User className="h-4 w-4 shrink-0 text-muted-foreground" /> : <Building2 className="h-4 w-4 shrink-0 text-muted-foreground" />}
            <span className="truncate">{etiqueta ?? 'Buscar empresa o cliente…'}</span>
          </span>
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[var(--radix-popover-trigger-width)] min-w-[280px] p-0" align="start">
        <Command>
          <CommandInput placeholder="Buscar por nombre, NIT o CC…" maxLength={TEXT_LIMITS.busqueda} className="text-sm" />
          <CommandList>
            <CommandEmpty className="py-6 text-center text-sm text-muted-foreground">No se encontraron resultados.</CommandEmpty>
            {listaEmpresas.length > 0 && <CommandGroup heading="Empresas">{listaEmpresas.map(opcion)}</CommandGroup>}
            {listaEmpresas.length > 0 && listaClientes.length > 0 && <CommandSeparator />}
            {listaClientes.length > 0 && <CommandGroup heading="Clientes">{listaClientes.map(opcion)}</CommandGroup>}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

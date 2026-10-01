import { RotateCcw, SlidersHorizontal } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuRadioGroup,
  DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import type { ColumnConfig } from '@/types';
import type { DensidadTabla } from '../../data/preferenciasTabla';
import type { PreferenciasTablaControl } from '../../hooks/usePreferenciasTabla';
import { CONTROL_BARRA } from './ControlesTechLeap';

interface MenuVistaTablaProps<T> {
  columnas: ColumnConfig<T>[];
  preferencias: PreferenciasTablaControl;
}

/** Botón «Vista» de la barra de herramientas: densidad de filas y qué columnas mostrar. */
export function MenuVistaTabla<T>({ columnas, preferencias }: MenuVistaTablaProps<T>) {
  // La primera columna identifica la fila y no se puede ocultar.
  const opcionales = columnas.slice(1);
  const ocultas = opcionales.filter((c) => preferencias.ocultas.has(String(c.key))).length;
  const etiqueta = (c: ColumnConfig<T>) => c.headerLabel ?? (typeof c.header === 'string' ? c.header : String(c.key));
  // Mantiene el menú abierto al marcar varias columnas seguidas.
  const sinCerrar = (e: Event) => e.preventDefault();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="outline" className={`${CONTROL_BARRA} gap-1.5 bg-card shadow-sm`} aria-label="Opciones de vista de la tabla">
          <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
          Vista
          {ocultas > 0 && <span className="rounded-full bg-primary/10 px-1.5 text-xs font-medium text-primary">{ocultas} ocultas</span>}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuLabel className="text-xs font-medium text-muted-foreground">Densidad de las filas</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={preferencias.densidad} onValueChange={(v) => preferencias.cambiarDensidad(v as DensidadTabla)}>
          <DropdownMenuRadioItem value="comoda" onSelect={sinCerrar} className="text-sm">Cómoda</DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="compacta" onSelect={sinCerrar} className="text-sm">Compacta (más filas)</DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
        {opcionales.length > 0 && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuLabel className="text-xs font-medium text-muted-foreground">Columnas</DropdownMenuLabel>
            {opcionales.map((c) => (
              <DropdownMenuCheckboxItem
                key={String(c.key)}
                checked={!preferencias.ocultas.has(String(c.key))}
                onCheckedChange={() => preferencias.alternarColumna(String(c.key))}
                onSelect={sinCerrar}
                className="text-sm"
              >
                {etiqueta(c)}
              </DropdownMenuCheckboxItem>
            ))}
          </>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem disabled={preferencias.esPorDefecto} onSelect={sinCerrar} onClick={preferencias.restablecer} className="gap-2 text-sm">
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          Restablecer vista
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

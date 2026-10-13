import { RotateCcw, SlidersHorizontal } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuRadioGroup,
  DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { CONTROL_BARRA } from '@/components/shared/filtros/ControlesFiltro';
import type { PreferenciasTablaControl } from '@/hooks/usePreferenciasTabla';
import type { DensidadTabla } from '@/lib/preferenciasTabla';
import { textoDeNodo } from '@/lib/textoDeNodo';
import { cn } from '@/lib/utils';
import type { ColumnConfig } from '@/types';

interface MenuVistaTablaProps<T> {
  /** TODAS las columnas de la tabla (no solo las visibles): el menú lista las que se pueden ocultar. */
  columnas: ColumnConfig<T>[];
  preferencias: PreferenciasTablaControl;
  /** Clases extra del botón (p. ej. ocupar todo el ancho de una celda en móvil). */
  className?: string;
}

/** Nombre de la columna en el menú: el `headerLabel`, el encabezado si es texto, el texto del encabezado si lleva ícono, o su clave. */
function etiquetaDeColumna<T>(c: ColumnConfig<T>): string {
  return c.headerLabel ?? (typeof c.header === 'string' ? c.header : (textoDeNodo(c.header).trim() || String(c.key)));
}

/**
 * Botón «Vista» de la barra de herramientas de toda tabla del CRM: densidad de las filas y qué columnas mostrar. Va junto a la tabla que
 * gobierna: la página llama a `usePreferenciasTabla`, le pasa el resultado a este botón y a la tabla (`vista` de ExcelTable).
 */
export function MenuVistaTabla<T>({ columnas, preferencias, className }: MenuVistaTablaProps<T>) {
  // La primera columna identifica la fila y no se puede ocultar.
  const opcionales = columnas.slice(1);
  const ocultas = opcionales.filter((c) => preferencias.ocultas.has(String(c.key))).length;
  // Mantiene el menú abierto al marcar varias columnas seguidas.
  const sinCerrar = (e: Event) => e.preventDefault();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="outline" className={cn(CONTROL_BARRA, 'gap-1.5 bg-card shadow-xs', className)} aria-label="Opciones de vista de la tabla">
          <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
          Vista
          {ocultas > 0 && <span className="rounded-full bg-primary/10 px-1.5 text-xs font-medium text-primary">{ocultas} {ocultas === 1 ? 'oculta' : 'ocultas'}</span>}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="max-h-[min(70vh,28rem)] w-60 overflow-y-auto">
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
                {etiquetaDeColumna(c)}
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

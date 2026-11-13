import type { LucideIcon } from 'lucide-react';
import { MoreHorizontal } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';

export interface AccionMenu {
  id: string;
  etiqueta: string;
  icon: LucideIcon;
  onSelect: () => void;
  /** Acción que borra o descarta: va al final, separada y en rojo. */
  destructiva?: boolean;
}

interface MenuAccionesProps {
  /** Nombre accesible del botón («Más acciones de …»): lo anuncia el lector de pantalla. */
  etiqueta: string;
  acciones: AccionMenu[];
  className?: string;
}

/** Las acciones secundarias de una fila o tarjeta detrás de un solo botón «⋯»; en pantalla queda como máximo una acción visible por fila. */
export function MenuAcciones({ etiqueta, acciones, className }: MenuAccionesProps) {
  if (acciones.length === 0) return null;
  const normales = acciones.filter((a) => !a.destructiva);
  const destructivas = acciones.filter((a) => a.destructiva);
  const item = (a: AccionMenu) => (
    <DropdownMenuItem key={a.id} onSelect={a.onSelect} className={cn('gap-2 text-sm', a.destructiva && 'text-destructive focus:text-destructive')}>
      <a.icon className="h-4 w-4" aria-hidden="true" />
      {a.etiqueta}
    </DropdownMenuItem>
  );
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" size="icon" className={cn('h-8 w-8 text-muted-foreground', className)} aria-label={etiqueta} title={etiqueta}>
          <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-44">
        {normales.map(item)}
        {normales.length > 0 && destructivas.length > 0 && <DropdownMenuSeparator />}
        {destructivas.map(item)}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

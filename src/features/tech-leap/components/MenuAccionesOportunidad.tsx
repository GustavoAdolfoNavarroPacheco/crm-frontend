import { MoveRight, Trash2 } from 'lucide-react';
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator } from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import { ETAPAS_OPORTUNIDAD_TECH_LEAP, type EtapaOportunidadTechLeap, type OportunidadTechLeap } from '../data/oportunidadesData';

interface MenuAccionesOportunidadProps {
  oportunidad: OportunidadTechLeap;
  puedeEliminar: boolean;
  onCambiarEtapa: (id: string, nuevaEtapa: EtapaOportunidadTechLeap) => void;
  onSolicitarEliminar: (oportunidad: OportunidadTechLeap) => void;
  /** Siempre visible (filas de una tabla). Por defecto aparece al pasar el cursor por la tarjeta (`group`). */
  visible?: boolean;
}

/** Menú «Mover a otra etapa» (y Eliminar, solo para quien puede) de una oportunidad: lo comparten la tarjeta del tablero y la tabla de resultados. */
export function MenuAccionesOportunidad({ oportunidad, puedeEliminar, onCambiarEtapa, onSolicitarEliminar, visible = false }: MenuAccionesOportunidadProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={`Mover "${oportunidad.nombre}" a otra etapa`}
          title="Mover a otra etapa"
          onClick={(e) => e.stopPropagation()}
          onKeyDown={(e) => e.stopPropagation()}
          className={cn(
            'flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-muted-foreground outline-hidden transition-opacity hover:bg-accent hover:text-foreground focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-ring',
            visible ? 'opacity-70 hover:opacity-100' : 'opacity-0 group-hover:opacity-100',
          )}
        >
          <MoveRight className="h-3.5 w-3.5" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
        {ETAPAS_OPORTUNIDAD_TECH_LEAP.filter((e) => e !== oportunidad.etapa).map((e) => (
          <DropdownMenuItem key={e} onSelect={() => onCambiarEtapa(oportunidad.id, e)}>
            Mover a {e}
          </DropdownMenuItem>
        ))}
        {puedeEliminar && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onSelect={() => onSolicitarEliminar(oportunidad)}
              className="text-destructive focus:bg-destructive/10 focus:text-destructive"
            >
              <Trash2 className="mr-2 h-4 w-4" />
              Eliminar
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

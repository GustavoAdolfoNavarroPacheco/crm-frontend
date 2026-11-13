import { ShieldCheck } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { AREAS_USUARIOS } from '@/lib/permissions';
import type { UserPermission } from '@/contexts/DataContext';
import { esLiderDeArea } from '../data/lideres';

/** Un ícono amarillo por cada área que lidera la persona, sin recuadro; el hover dice cuál y qué gestiona. No dibuja nada si no lidera ninguna. */
export function IndicadorLiderArea({ usuario }: { usuario: UserPermission }) {
  const lidera = AREAS_USUARIOS.filter((a) => esLiderDeArea(usuario, a.id));
  if (lidera.length === 0) return null;

  return (
    <TooltipProvider delayDuration={80}>
      {lidera.map((a) => (
        <Tooltip key={a.id}>
          <TooltipTrigger asChild>
            <span role="img" aria-label={`Líder de ${a.nombre}`} className="flex shrink-0 cursor-default items-center text-amber-500 transition-transform duration-200 hover:scale-125 hover:text-amber-600 motion-reduce:transition-none dark:text-amber-400 dark:hover:text-amber-300">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            </span>
          </TooltipTrigger>
          <TooltipContent side="top" className="px-3 py-2 text-left">
            <p className="text-xs font-semibold text-foreground">Líder de {a.nombre}</p>
            <p className="mt-0.5 text-xs text-muted-foreground">Gestiona el apartado Usuarios del área</p>
          </TooltipContent>
        </Tooltip>
      ))}
    </TooltipProvider>
  );
}

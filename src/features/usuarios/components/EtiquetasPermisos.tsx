import { ShieldCheck } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { AREAS_USUARIOS, ROLE_LABELS } from '@/lib/permissions';
import { cn } from '@/lib/utils';
import type { UserPermission } from '@/contexts/DataContext';
import { COLOR_ETIQUETA_ROL } from '../data/coloresRol';
import { esLiderDeArea } from '../data/lideres';

const COLOR_COTIZADOR = 'border-emerald-400/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300';

/** El rol de la persona, si lidera alguna área y si tiene acceso Cotizador. Una sola línea (las filas de la tabla son de alto fijo): el detalle completo va en el título. */
export function EtiquetasPermisos({ usuario }: { usuario: UserPermission }) {
  const lidera = AREAS_USUARIOS.filter((a) => esLiderDeArea(usuario, a.id));
  const detalle = [
    ...usuario.roles.map((r) => ROLE_LABELS[r]),
    ...lidera.map((a) => `Líder de ${a.nombre}`),
    ...(usuario.isCotizador ? ['Cotizador'] : []),
  ];
  const sinPermisos = usuario.roles.length === 0 && !usuario.isCotizador;

  return (
    <div className="flex min-w-0 flex-nowrap items-center gap-1.5 overflow-hidden" title={detalle.join(' · ') || 'Sin permisos'}>
      {usuario.roles.map((r) => (
        <Badge key={r} variant="outline" className={cn('min-w-0 max-w-full shrink justify-start', COLOR_ETIQUETA_ROL[r])}>
          <span className="truncate">{ROLE_LABELS[r]}</span>
        </Badge>
      ))}
      {usuario.isCotizador && (
        <Badge variant="outline" className={cn('shrink-0', COLOR_COTIZADOR)}>Cotizador</Badge>
      )}
      {sinPermisos && <Badge variant="outline" className="shrink-0 text-muted-foreground">Sin permisos</Badge>}
      {/* Líder: solo el ícono (con su nombre accesible y en el título), pegado a la derecha de la columna; el rol queda a la izquierda. */}
      {lidera.map((a, i) => (
        <TooltipProvider key={a.id} delayDuration={80}>
          <Tooltip>
            <TooltipTrigger asChild>
              <span
                role="img"
                aria-label={`Líder de ${a.nombre}`}
                className={cn('flex h-6 w-6 shrink-0 cursor-default items-center justify-center rounded-md border border-amber-400/40 bg-amber-500/10 text-amber-700 transition-all duration-200 hover:-translate-y-0.5 hover:border-amber-500/70 hover:bg-amber-500/20 hover:shadow-md hover:shadow-amber-500/20 motion-reduce:transition-none dark:text-amber-300', i === 0 && 'ml-auto')}
              >
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
            </TooltipTrigger>
            <TooltipContent side="top" className="px-3 py-2 text-left">
              <p className="text-xs font-semibold text-foreground">Líder de {a.nombre}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">Gestiona el apartado Usuarios del área</p>
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      ))}
    </div>
  );
}

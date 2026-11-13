import { Badge } from '@/components/ui/badge';
import { AREAS_USUARIOS, ROLE_LABELS } from '@/lib/permissions';
import { cn } from '@/lib/utils';
import type { UserPermission } from '@/contexts/DataContext';
import { COLOR_ETIQUETA_ROL } from '../data/coloresRol';
import { esLiderDeArea } from '../data/lideres';

const COLOR_COTIZADOR = 'border-emerald-400/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300';

/**
 * Los roles de la persona y si tiene acceso Cotizador. Una sola línea (las filas de la tabla son de alto fijo): el detalle completo va en el
 * título. El liderazgo de área no se dibuja aquí sino junto al nombre (ver IndicadorLiderArea), pero sí consta en el título.
 */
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
    </div>
  );
}

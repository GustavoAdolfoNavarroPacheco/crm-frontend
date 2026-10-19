import { ShieldCheck } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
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
      {/* Líder: solo el ícono (con su nombre accesible y en el título), para no ocupar el ancho de la columna. */}
      {lidera.map((a) => (
        <span key={a.id} role="img" aria-label={`Líder de ${a.nombre}`} title={`Líder de ${a.nombre}`} className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-amber-400/40 bg-amber-500/10 text-amber-700 dark:text-amber-300">
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
      ))}
      {usuario.isCotizador && (
        <Badge variant="outline" className={cn('shrink-0', COLOR_COTIZADOR)}>Cotizador</Badge>
      )}
      {sinPermisos && <Badge variant="outline" className="shrink-0 text-muted-foreground">Sin permisos</Badge>}
    </div>
  );
}

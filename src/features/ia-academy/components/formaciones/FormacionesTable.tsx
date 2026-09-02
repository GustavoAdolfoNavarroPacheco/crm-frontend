import { useState } from 'react';
import { ArrowUp, ArrowDown, ArrowUpDown, MoreVertical } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { cn } from '@/lib/utils';
import { Formacion, ESTADO_FORMACION_COLOR, formatDinero } from '../../data/formacionesData';
import { deleteFormacion } from '../../data/formacionesStore';

export type FormacionSortKey = 'nombre' | 'dinero' | 'fechaInicio';
export type SortDirection = 'asc' | 'desc';

interface SortableHeadProps {
  sortKey: FormacionSortKey;
  activeSort: FormacionSortKey | null;
  direction: SortDirection;
  onSort: (key: FormacionSortKey) => void;
  className?: string;
  children: React.ReactNode;
}

function SortableHead({ sortKey, activeSort, direction, onSort, className, children }: SortableHeadProps) {
  const isActive = activeSort === sortKey;
  const Icon = isActive ? (direction === 'asc' ? ArrowUp : ArrowDown) : ArrowUpDown;

  return (
    <TableHead className={cn('whitespace-nowrap', className)}>
      <button
        type="button"
        onClick={() => onSort(sortKey)}
        className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground transition-colors hover:text-foreground"
      >
        {children}
        <Icon className={cn('h-3 w-3', isActive ? 'text-primary' : 'opacity-40')} />
      </button>
    </TableHead>
  );
}

interface FormacionesTableProps {
  formaciones: Formacion[];
  sortKey: FormacionSortKey | null;
  sortDirection: SortDirection;
  onSort: (key: FormacionSortKey) => void;
}

export function FormacionesTable({ formaciones, sortKey, sortDirection, onSort }: FormacionesTableProps) {
  const navigate = useNavigate();
  const [deletingFormacion, setDeletingFormacion] = useState<Formacion | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleEliminar = async () => {
    if (!deletingFormacion) return;

    try {
      setIsDeleting(true);
      await deleteFormacion(deletingFormacion.id, {
        propuestaUrl: deletingFormacion.propuestaUrl,
        deleteAssociatedSesiones: true,
      });
      toast.success('Formación eliminada', {
        description: `"${deletingFormacion.nombre}" fue eliminada correctamente junto con sus sesiones asociadas.`,
      });
    } catch (err: any) {
      console.error('Error al eliminar formación:', err);
      toast.error('Error al eliminar', {
        description: err?.message || 'No se pudo eliminar la formación.',
      });
    } finally {
      setIsDeleting(false);
      setDeletingFormacion(null);
    }
  };

  return (
    <>
      <div className="overflow-hidden rounded-lg border border-border bg-card shadow-sm">
        <Table>
          <TableHeader className="bg-popover/80">
            <TableRow>
              <SortableHead sortKey="nombre" activeSort={sortKey} direction={sortDirection} onSort={onSort}>
                Formación
              </SortableHead>
              <TableHead className="whitespace-nowrap text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                Estado
              </TableHead>
              <TableHead className="whitespace-nowrap text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                Empresa
              </TableHead>
              <TableHead className="whitespace-nowrap text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                Plan
              </TableHead>
              <SortableHead sortKey="dinero" activeSort={sortKey} direction={sortDirection} onSort={onSort}>
                Dinero
              </SortableHead>
              <TableHead className="whitespace-nowrap text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                Trainer
              </TableHead>
              <SortableHead sortKey="fechaInicio" activeSort={sortKey} direction={sortDirection} onSort={onSort}>
                Inicio
              </SortableHead>
              <TableHead className="whitespace-nowrap text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                Fin
              </TableHead>
              <TableHead className="whitespace-nowrap text-[11px] font-semibold uppercase tracking-wide text-muted-foreground text-center">
                Horas
              </TableHead>
              <TableHead className="whitespace-nowrap text-[11px] font-semibold uppercase tracking-wide text-muted-foreground text-center">
                Sesiones
              </TableHead>
              <TableHead className="whitespace-nowrap text-[11px] font-semibold uppercase tracking-wide text-muted-foreground text-center">
                Personas
              </TableHead>
              <TableHead className="w-10" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {formaciones.length === 0 && (
              <TableRow>
                <TableCell colSpan={12} className="py-10 text-center text-sm text-muted-foreground">
                  No se encontraron formaciones con estos filtros.
                </TableCell>
              </TableRow>
            )}
            {formaciones.map((f) => (
              <TableRow
                key={f.id}
                tabIndex={0}
                onClick={() => navigate(`/ia-academy/formaciones/${f.id}`)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    navigate(`/ia-academy/formaciones/${f.id}`);
                  }
                }}
                className="cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
              >
                <TableCell className="min-w-[220px]">
                  <p className="text-sm font-semibold text-foreground truncate">{f.nombre}</p>
                  <p className="text-xs text-muted-foreground truncate">{f.descripcion}</p>
                </TableCell>
                <TableCell>
                  <span
                    className={cn(
                      'inline-flex items-center whitespace-nowrap rounded-full border px-2 py-0.5 text-[10px] font-semibold',
                      ESTADO_FORMACION_COLOR[f.estado],
                    )}
                  >
                    {f.estado}
                  </span>
                </TableCell>
                <TableCell className="whitespace-nowrap text-sm text-foreground">{f.empresa ?? '-'}</TableCell>
                <TableCell className="whitespace-nowrap text-sm text-foreground">{f.plan}</TableCell>
                <TableCell className="whitespace-nowrap text-sm text-foreground">{formatDinero(f.dinero)}</TableCell>
                <TableCell className="whitespace-nowrap text-sm text-foreground">{f.trainer ?? 'Sin trainer'}</TableCell>
                <TableCell className="whitespace-nowrap text-sm text-foreground">{f.fechaInicio ?? '-'}</TableCell>
                <TableCell className="whitespace-nowrap text-sm text-foreground">{f.fechaFin ?? '-'}</TableCell>
                <TableCell className="whitespace-nowrap text-center text-sm text-foreground">
                  {f.horasRealizadas}/{f.horasTotales}
                </TableCell>
                <TableCell className="whitespace-nowrap text-center text-sm text-foreground">
                  {f.sesionesRealizadas}/{f.sesionesTotales}
                </TableCell>
                <TableCell className="whitespace-nowrap text-center text-sm text-foreground">
                  {f.personasActuales}/{f.personasCapacidad}
                </TableCell>
                <TableCell>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button
                        type="button"
                        aria-label="Acciones de la formación"
                        onClick={(e) => e.stopPropagation()}
                        className="flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                      >
                        <MoreVertical className="h-4 w-4" />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
                      <DropdownMenuItem onSelect={() => navigate(`/ia-academy/formaciones/${f.id}`)}>Ver detalle</DropdownMenuItem>
                      <DropdownMenuItem onSelect={() => navigate(`/ia-academy/formaciones/${f.id}/editar`)}>Editar</DropdownMenuItem>
                      <DropdownMenuItem
                        onSelect={() => setDeletingFormacion(f)}
                        className="text-destructive focus:text-destructive"
                      >
                        Eliminar
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <ConfirmDialog
        open={Boolean(deletingFormacion)}
        onOpenChange={(open) => !open && setDeletingFormacion(null)}
        title="Eliminar formación"
        description={`¿Está seguro de eliminar la formación "${deletingFormacion?.nombre}"? Esta acción eliminará permanentemente la formación, su propuesta comercial y sus sesiones programadas.`}
        confirmLabel={isDeleting ? 'Eliminando...' : 'Eliminar'}
        onConfirm={handleEliminar}
      />
    </>
  );
}


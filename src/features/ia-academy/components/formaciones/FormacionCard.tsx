import { useState } from 'react';
import { MoreVertical } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { toast } from '@/lib/toast';
import { Card } from '@/components/ui/card';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { cn } from '@/lib/utils';
import { Formacion, ESTADO_FORMACION_COLOR, formatDinero } from '../../data/formacionesData';
import { deleteFormacion } from '../../data/formacionesStore';

export function FormacionCard({ formacion }: { formacion: Formacion }) {
  const navigate = useNavigate();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const goToDetalle = () => navigate(`/ia-academy/formaciones/${formacion.id}`);
  const goToEditar = () => navigate(`/ia-academy/formaciones/${formacion.id}/editar`);

  const handleEliminar = async () => {
    try {
      setIsDeleting(true);
      await deleteFormacion(formacion.id, {
        propuestaUrl: formacion.propuestaUrl,
        deleteAssociatedSesiones: true,
      });
      toast.success('Formación eliminada', {
        description: `"${formacion.nombre}" fue eliminada correctamente junto con sus sesiones asociadas.`,
      });
    } catch (err: unknown) {
      console.error('Error al eliminar formación:', err);
      toast.error('Error al eliminar', {
        description: (err instanceof Error && err.message) || 'No se pudo eliminar la formación.',
      });
    } finally {
      setIsDeleting(false);
      setConfirmOpen(false);
    }
  };

  return (
    <>
      <Card
        role="button"
        tabIndex={0}
        onClick={goToDetalle}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            goToDetalle();
          }
        }}
        className="flex cursor-pointer flex-col p-4 shadow-sm transition-colors hover:border-primary/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <div className="flex items-start justify-between gap-2">
          <span
            className={cn(
              'inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold',
              ESTADO_FORMACION_COLOR[formacion.estado],
            )}
          >
            {formacion.estado}
          </span>
          <span className="inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
            {formacion.tipoOrganizacion}
          </span>
        </div>

        <h3 className="mt-2.5 text-sm font-bold leading-snug text-foreground line-clamp-2">{formacion.nombre}</h3>
        <p className="mt-1 text-xs text-muted-foreground line-clamp-1">{formacion.descripcion}</p>

        <div className="mt-3 flex items-center justify-between gap-2 rounded-lg border bg-muted/30 px-3 py-2">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Plan</p>
            <p className="text-xs font-semibold text-foreground">{formacion.plan}</p>
          </div>
          <div className="text-right">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Valor</p>
            <p className="text-xs font-semibold text-foreground">{formatDinero(formacion.dinero)}</p>
          </div>
        </div>

        <div className="mt-2 grid grid-cols-3 gap-2 text-center">
          <div>
            <p className="text-xs font-bold text-foreground">
              {formacion.horasRealizadas}/{formacion.horasTotales}
            </p>
            <p className="text-[10px] text-muted-foreground">Horas</p>
          </div>
          <div>
            <p className="text-xs font-bold text-foreground">
              {formacion.sesionesRealizadas}/{formacion.sesionesTotales}
            </p>
            <p className="text-[10px] text-muted-foreground">Sesiones</p>
          </div>
          <div>
            <p className="text-xs font-bold text-foreground">
              {formacion.personasActuales}/{formacion.personasCapacidad}
            </p>
            <p className="text-[10px] text-muted-foreground">Personas</p>
          </div>
        </div>

        <div className="mt-2.5 flex items-center justify-between gap-2">
          <p className="min-w-0 truncate text-[11px] text-muted-foreground">
            {formacion.empresa ?? formacion.tipoOrganizacion} · {formacion.trainer ?? 'Sin trainer'}
          </p>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                aria-label="Acciones de la formación"
                onClick={(e) => e.stopPropagation()}
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              >
                <MoreVertical className="h-4 w-4" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
              <DropdownMenuItem onSelect={goToDetalle}>Ver detalle</DropdownMenuItem>
              <DropdownMenuItem onSelect={goToEditar}>Editar</DropdownMenuItem>
              <DropdownMenuItem
                onSelect={() => setConfirmOpen(true)}
                className="text-destructive focus:text-destructive"
              >
                Eliminar
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </Card>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Eliminar formación"
        description={`¿Está seguro de eliminar la formación "${formacion.nombre}"? Esta acción eliminará permanentemente la formación, su propuesta comercial y sus sesiones programadas.`}
        confirmLabel={isDeleting ? 'Eliminando...' : 'Eliminar'}
        onConfirm={handleEliminar}
      />
    </>
  );
}


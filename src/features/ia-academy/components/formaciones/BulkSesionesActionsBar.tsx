import { useState } from 'react';
import { Check, CheckCircle2, UserCheck, Trash2, X, Loader2 } from 'lucide-react';
import { toast } from '@/lib/toast';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { EstadoSesion, ESTADOS_SESION_LIST, TRAINERS_FORMACION, Sesion } from '../../data/formacionesData';
import { bulkUpdateSesiones, bulkDeleteSesiones } from '../../data/sesionesStore';
import { useBloquesCalendario } from '../../data/calendarioStore';
import { useSolicitudesPermiso } from '@/features/configuracion/data/permisosStore';
import { validarConflictoAgendaTrainer, parseFechaCortaToISO } from '../../data/calendarioData';

interface BulkSesionesActionsBarProps {
  selectedIds: Set<string>;
  sesiones: Sesion[];
  formacionId: string;
  onClearSelection: () => void;
}

export function BulkSesionesActionsBar({
  selectedIds,
  sesiones,
  formacionId,
  onClearSelection,
}: BulkSesionesActionsBarProps) {
  const [isUpdating, setIsUpdating] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const todosBloques = useBloquesCalendario();
  const solicitudesPermiso = useSolicitudesPermiso();

  const count = selectedIds.size;
  if (count === 0) return null;

  const selectedList = sesiones.filter((s) => selectedIds.has(s.id));
  const idsArray = Array.from(selectedIds);

  const handleCambiarEstado = async (nuevoEstado: EstadoSesion) => {
    try {
      setIsUpdating(true);
      await bulkUpdateSesiones(idsArray, { estado: nuevoEstado }, formacionId);
      toast.success(`Estado actualizado a "${nuevoEstado}"`, {
        description: `Se actualizaron ${count} sesión(es) correctamente.`,
      });
      onClearSelection();
    } catch (err: unknown) {
      console.error('Error al actualizar estado en lote:', err);
      toast.error('Error al actualizar sesiones', {
        description: (err instanceof Error && err.message) || 'No se pudieron actualizar las sesiones seleccionadas.',
      });
    } finally {
      setIsUpdating(false);
    }
  };

  const handleAsignarTrainer = async (trainer: string) => {
    // Validar posibles conflictos para cada sesión seleccionada
    const conflictos: string[] = [];

    selectedList.forEach((s) => {
      const diaISO = parseFechaCortaToISO(s.fecha);
      const conf = validarConflictoAgendaTrainer(
        trainer,
        diaISO,
        s.horaInicio,
        s.horaFin,
        todosBloques,
        solicitudesPermiso,
        s.id,
      );
      if (conf) {
        conflictos.push(`• ${s.nombre} (${s.fecha} ${s.horaInicio}-${s.horaFin}): ${conf.descripcion}`);
      }
    });

    if (conflictos.length > 0) {
      toast.warning(`Conflicto de agenda para ${trainer}`, {
        description: (
          <div className="flex flex-col gap-1 text-xs mt-1 max-h-40 overflow-y-auto">
            {conflictos.map((c, i) => (
              <p key={i}>{c}</p>
            ))}
          </div>
        ),
        duration: 7000,
      });
    }

    try {
      setIsUpdating(true);
      await bulkUpdateSesiones(idsArray, { responsable: trainer }, formacionId);
      toast.success(`Trainer asignado: ${trainer}`, {
        description: `Se reasignaron ${count} sesión(es) a ${trainer}.`,
      });
      onClearSelection();
    } catch (err: unknown) {
      console.error('Error al reasignar trainer en lote:', err);
      toast.error('Error al reasignar trainer', {
        description: (err instanceof Error && err.message) || 'No se pudo actualizar el trainer de las sesiones.',
      });
    } finally {
      setIsUpdating(false);
    }
  };

  const handleEliminarLote = async () => {
    try {
      setIsUpdating(true);
      await bulkDeleteSesiones(idsArray, formacionId);
      toast.success('Sesiones eliminadas', {
        description: `Se eliminaron ${count} sesión(es) y sus bloques de calendario.`,
      });
      onClearSelection();
    } catch (err: unknown) {
      console.error('Error al eliminar sesiones en lote:', err);
      toast.error('Error al eliminar', {
        description: (err instanceof Error && err.message) || 'No se pudieron eliminar las sesiones seleccionadas.',
      });
    } finally {
      setIsUpdating(false);
      setConfirmDeleteOpen(false);
    }
  };

  return (
    <>
      <div className="sticky bottom-4 z-30 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card/95 p-3 shadow-lg backdrop-blur-md transition-all animate-in fade-in slide-in-from-bottom-2">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">
            <CheckCircle2 className="h-4 w-4" />
            {count} sesión{count === 1 ? '' : 'es'} seleccionada{count === 1 ? '' : 's'}
          </span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onClearSelection}
            disabled={isUpdating}
            className="h-8 gap-1 px-2 text-xs text-muted-foreground hover:text-foreground"
          >
            <X className="h-3.5 w-3.5" />
            Deseleccionar
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Dropdown Cambiar Estado */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button type="button" variant="outline" size="sm" disabled={isUpdating} className="h-8 gap-1.5 text-xs shadow-xs">
                <Check className="h-3.5 w-3.5 text-primary" />
                Cambiar estado
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {ESTADOS_SESION_LIST.map((est) => (
                <DropdownMenuItem key={est} onSelect={() => handleCambiarEstado(est)}>
                  {est}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Dropdown Asignar Trainer */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button type="button" variant="outline" size="sm" disabled={isUpdating} className="h-8 gap-1.5 text-xs shadow-xs">
                <UserCheck className="h-3.5 w-3.5 text-primary" />
                Asignar trainer
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {TRAINERS_FORMACION.map((t) => (
                <DropdownMenuItem key={t} onSelect={() => handleAsignarTrainer(t)}>
                  {t}
                </DropdownMenuItem>
              ))}
              <DropdownMenuItem onSelect={() => handleAsignarTrainer('Sin asignar')} className="text-muted-foreground">
                Sin asignar
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Botón Eliminar en lote */}
          <Button
            type="button"
            variant="destructive"
            size="sm"
            disabled={isUpdating}
            onClick={() => setConfirmDeleteOpen(true)}
            className="h-8 gap-1.5 text-xs shadow-xs"
          >
            {isUpdating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
            Eliminar
          </Button>
        </div>
      </div>

      <ConfirmDialog
        open={confirmDeleteOpen}
        onOpenChange={setConfirmDeleteOpen}
        title="Eliminar sesiones seleccionadas"
        description={`¿Está seguro de eliminar ${count} sesión(es) seleccionada(s)? Esta acción borrará permanentemente sus bloques en el calendario y recalculará las métricas de la formación.`}
        confirmLabel={isUpdating ? 'Eliminando...' : `Eliminar ${count} sesión(es)`}
        onConfirm={handleEliminarLote}
      />
    </>
  );
}

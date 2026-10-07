import { useEffect, useState } from 'react';
import { toast } from '@/lib/toast';
import { CheckCheck, ClipboardCheck, XCircle } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { EtiquetaEstado } from '@/components/shared/EtiquetaEstado';
import { cn } from '@/lib/utils';
import { Estudiante } from '../../data/estudiantesData';
import { useAsistencia, marcarAsistenciaLote } from '../../data/asistenciaStore';

interface TomarAsistenciaDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  sesionId: string;
  sesionNombre: string;
  estudiantesVinculados: Estudiante[];
}

export function TomarAsistenciaDialog({
  open,
  onOpenChange,
  sesionId,
  sesionNombre,
  estudiantesVinculados,
}: TomarAsistenciaDialogProps) {
  const asistencia = useAsistencia();
  const [presentes, setPresentes] = useState<Set<string>>(new Set());
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    const yaPresentes = asistencia
      .filter((r) => r.sesionId === sesionId && r.presente)
      .map((r) => r.estudianteId);
    setPresentes(new Set(yaPresentes));
  }, [open, sesionId, asistencia]);

  const toggle = (estudianteId: string, checked: boolean) => {
    setPresentes((prev) => {
      const next = new Set(prev);
      if (checked) next.add(estudianteId);
      else next.delete(estudianteId);
      return next;
    });
  };

  const handleMarcarTodos = (todosPresentes: boolean) => {
    if (todosPresentes) {
      setPresentes(new Set(estudiantesVinculados.map((e) => e.id)));
    } else {
      setPresentes(new Set());
    }
  };

  const handleGuardar = async () => {
    try {
      setIsSaving(true);
      const registros = estudiantesVinculados.map((e) => ({
        sesionId,
        estudianteId: e.id,
        presente: presentes.has(e.id),
      }));

      await marcarAsistenciaLote(registros);
      toast.success('Asistencia guardada exitosamente', {
        description: `${presentes.size}/${estudiantesVinculados.length} presentes registrados.`,
      });
      onOpenChange(false);
    } catch {
      toast.error('Error al guardar asistencia');
    } finally {
      setIsSaving(false);
    }
  };

  const total = estudiantesVinculados.length;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent ocultarCierre className="max-h-[85vh] gap-5 overflow-y-auto p-6 sm:max-w-lg [&>*]:min-w-0">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-primary/20 bg-primary/5 text-primary">
              <ClipboardCheck className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <DialogTitle className="text-lg font-semibold">Tomar asistencia</DialogTitle>
              <DialogDescription className="truncate text-sm">{sesionNombre}</DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {total === 0 ? (
          <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
            No hay estudiantes vinculados para tomar asistencia.
          </p>
        ) : (
          <>
            {/* Cuántos hay marcados y atajos para marcar o limpiar a todos. */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-sm tabular-nums text-muted-foreground">
                {presentes.size} de {total} {presentes.size === 1 ? 'presente' : 'presentes'}
              </span>
              <div className="flex items-center gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => handleMarcarTodos(true)} className="bg-card shadow-xs hover:border-primary/30 hover:text-primary">
                  <CheckCheck className="h-4 w-4" />
                  Todos
                </Button>
                <Button type="button" variant="outline" size="sm" onClick={() => handleMarcarTodos(false)} className="bg-card shadow-xs hover:border-primary/30 hover:text-primary">
                  <XCircle className="h-4 w-4" />
                  Ninguno
                </Button>
              </div>
            </div>

            <ul className="flex max-h-[340px] flex-col gap-2 overflow-y-auto overflow-x-hidden">
              {estudiantesVinculados.map((e) => {
                const presente = presentes.has(e.id);
                return (
                  <li key={e.id}>
                    <label
                      className={cn(
                        'flex cursor-pointer items-center gap-3 rounded-lg border px-4 py-3 transition-colors hover:border-primary/30',
                        presente ? 'border-primary/30 bg-primary/5' : 'border-border',
                      )}
                    >
                      <Checkbox checked={presente} onCheckedChange={(c) => toggle(e.id, c === true)} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-foreground">{e.nombre}</span>
                        <span className="block truncate text-xs text-muted-foreground">{e.correo}</span>
                      </span>
                      <EtiquetaEstado
                        className="w-24 shrink-0 justify-center"
                        estilo={
                          presente
                            ? 'border-emerald-500/20 bg-emerald-500/5 text-emerald-700 dark:text-emerald-300'
                            : 'border-rose-500/20 bg-rose-500/5 text-rose-700 dark:text-rose-300'
                        }
                      >
                        {presente ? 'Presente' : 'Ausente'}
                      </EtiquetaEstado>
                    </label>
                  </li>
                );
              })}
            </ul>
          </>
        )}

        <div className="flex items-center justify-end gap-2 border-t border-border pt-4">
          <Button type="button" variant="outline" className="bg-card shadow-xs" onClick={() => onOpenChange(false)} disabled={isSaving}>
            Cancelar
          </Button>
          {total > 0 && (
            <Button type="button" disabled={isSaving} onClick={handleGuardar}>
              {isSaving ? 'Guardando…' : 'Guardar asistencia'}
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

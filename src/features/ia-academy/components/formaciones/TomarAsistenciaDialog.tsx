import { useEffect, useState } from 'react';
import { toast } from '@/lib/toast';
import { CheckCheck, XCircle } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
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

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md min-w-0 max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Tomar asistencia</DialogTitle>
          <DialogDescription>{sesionNombre}</DialogDescription>
        </DialogHeader>

        {estudiantesVinculados.length > 0 && (
          <div className="flex items-center justify-between gap-2 border-b border-border pb-2">
            <span className="text-xs text-muted-foreground">
              {presentes.size} de {estudiantesVinculados.length} marcados presentes
            </span>
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handleMarcarTodos(true)}
                className="h-7 px-2 text-[11px] gap-1"
              >
                <CheckCheck className="h-3 w-3 text-emerald-600" />
                Todos
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handleMarcarTodos(false)}
                className="h-7 px-2 text-[11px] gap-1"
              >
                <XCircle className="h-3 w-3 text-rose-600" />
                Ninguno
              </Button>
            </div>
          </div>
        )}

        {estudiantesVinculados.length === 0 ? (
          <p className="rounded-md border border-dashed p-4 text-center text-xs text-muted-foreground">
            No hay estudiantes vinculados para tomar asistencia.
          </p>
        ) : (
          <div className="flex flex-col gap-1 max-h-[360px] overflow-y-auto">
            {estudiantesVinculados.map((e) => (
              <label
                key={e.id}
                className="flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-2 hover:bg-accent transition-colors"
              >
                <Checkbox
                  checked={presentes.has(e.id)}
                  onCheckedChange={(c) => toggle(e.id, c === true)}
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-foreground">{e.nombre}</span>
                  <span className="block truncate text-xs text-muted-foreground">{e.correo}</span>
                </span>
                <span
                  className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                    presentes.has(e.id)
                      ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                      : 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300'
                  }`}
                >
                  {presentes.has(e.id) ? 'Presente' : 'Ausente'}
                </span>
              </label>
            ))}
          </div>
        )}

        {estudiantesVinculados.length > 0 && (
          <div className="flex justify-end gap-2 pt-2 border-t border-border">
            <Button variant="ghost" size="sm" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button size="sm" disabled={isSaving} onClick={handleGuardar}>
              {isSaving ? 'Guardando...' : 'Guardar asistencia'}
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}


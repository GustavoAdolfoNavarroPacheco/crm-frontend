import { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { TEXT_LIMITS } from '@/lib/validation';
import { EspacioHubux } from '../data/espaciosHubuxData';
import { AgendamientoHubux, ESTADOS_AGENDAMIENTO_HUBUX, EstadoAgendamientoHubux } from '../data/agendamientosHubuxData';
import { actualizarAgendamientoHubux, eliminarAgendamientoHubux } from '../data/agendamientosHubuxStore';

interface DetalleAgendamientoHubuxDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  agendamiento: AgendamientoHubux | null;
  espacio: EspacioHubux | undefined;
}

export function DetalleAgendamientoHubuxDialog({ open, onOpenChange, agendamiento, espacio }: DetalleAgendamientoHubuxDialogProps) {
  const [estado, setEstado] = useState<EstadoAgendamientoHubux>('Reservado');
  const [cliente, setCliente] = useState('');
  const [observaciones, setObservaciones] = useState('');
  const [loading, setLoading] = useState(false);
  const [confirmarEliminar, setConfirmarEliminar] = useState(false);

  useEffect(() => {
    if (agendamiento) {
      setEstado(agendamiento.estado);
      setCliente(agendamiento.cliente || '');
      setObservaciones(agendamiento.observaciones || '');
    }
  }, [agendamiento]);

  if (!agendamiento) return null;

  const handleGuardar = async () => {
    try {
      setLoading(true);
      await actualizarAgendamientoHubux(agendamiento.id, {
        estado,
        cliente: cliente.trim() || undefined,
        observaciones: observaciones.trim() || undefined,
      });
      toast.success('Agendamiento actualizado');
      onOpenChange(false);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('Error al actualizar el agendamiento', { description: message });
    } finally {
      setLoading(false);
    }
  };

  const handleEliminar = async () => {
    try {
      await eliminarAgendamientoHubux(agendamiento.id);
      toast.success('Agendamiento eliminado');
      onOpenChange(false);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('Error al eliminar el agendamiento', { description: message });
    }
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{espacio?.nombre || 'Agendamiento'}</DialogTitle>
          </DialogHeader>

          <div className="flex flex-col gap-4">
            <div className="rounded-md border border-border bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
              {agendamiento.fecha} · {agendamiento.horaInicio} - {agendamiento.horaFin}
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-muted-foreground">Estado</label>
              <Select value={estado} onValueChange={(v) => setEstado(v as EstadoAgendamientoHubux)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ESTADOS_AGENDAMIENTO_HUBUX.map((es) => <SelectItem key={es} value={es}>{es}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-muted-foreground">Cliente</label>
              <Input value={cliente} onChange={(e) => setCliente(e.target.value)} maxLength={TEXT_LIMITS.nombreCorto} />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-muted-foreground">Observaciones</label>
              <Textarea value={observaciones} onChange={(e) => setObservaciones(e.target.value)} maxLength={TEXT_LIMITS.comentarioCorto} rows={2} />
            </div>
          </div>

          <DialogFooter className="sm:justify-between">
            <Button type="button" variant="ghost" className="text-destructive hover:text-destructive" onClick={() => setConfirmarEliminar(true)}>
              <Trash2 className="h-4 w-4" />
              Eliminar
            </Button>
            <Button type="button" onClick={handleGuardar} disabled={loading}>
              {loading ? 'Guardando...' : 'Guardar cambios'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={confirmarEliminar}
        onOpenChange={setConfirmarEliminar}
        title="Eliminar agendamiento"
        description={`¿Estás segura de eliminar este agendamiento de "${espacio?.nombre}"? Esta acción no se puede deshacer.`}
        onConfirm={handleEliminar}
      />
    </>
  );
}

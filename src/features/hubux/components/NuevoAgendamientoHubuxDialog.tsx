import { useEffect, useMemo, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { TEXT_LIMITS } from '@/lib/validation';
import { EspacioHubux } from '../data/espaciosHubuxData';
import { useOportunidadesHubux } from '../data/oportunidadesHubuxStore';
import { ESTADOS_AGENDAMIENTO_HUBUX, EstadoAgendamientoHubux, FRANJAS_HORA_HUBUX } from '../data/agendamientosHubuxData';
import { crearAgendamientoHubux } from '../data/agendamientosHubuxStore';

interface NuevoAgendamientoHubuxDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  espacio: EspacioHubux | null;
  fecha: string;
  horaInicio: string;
  /** Hora de fin ya resuelta por la selección en la grilla (un clic simple = 1 hora; un
   * arrastre horizontal sobre varias franjas = el rango completo) — el Select de abajo sigue
   * siendo editable por si Paola quiere ajustarlo manualmente después de seleccionar. */
  horaFinInicial: string;
}

const SIN_OPORTUNIDAD = 'none';

export function NuevoAgendamientoHubuxDialog({ open, onOpenChange, espacio, fecha, horaInicio, horaFinInicial }: NuevoAgendamientoHubuxDialogProps) {
  const oportunidades = useOportunidadesHubux();
  const [horaFin, setHoraFin] = useState('');
  const [estado, setEstado] = useState<EstadoAgendamientoHubux>('Reservado');
  const [oportunidadId, setOportunidadId] = useState(SIN_OPORTUNIDAD);
  const [cliente, setCliente] = useState('');
  const [observaciones, setObservaciones] = useState('');
  const [loading, setLoading] = useState(false);

  // Opciones de hora de fin: solo franjas posteriores a la hora de inicio clicada, para que un
  // agendamiento pueda abarcar varias franjas seguidas (p. ej. Auditorio 9:00-12:00).
  const opcionesHoraFin = useMemo(
    () => FRANJAS_HORA_HUBUX.filter((f) => f.horaInicio >= horaInicio).map((f) => f.horaFin),
    [horaInicio],
  );

  useEffect(() => {
    if (open) {
      setHoraFin(horaFinInicial || opcionesHoraFin[0] || '');
      setEstado('Reservado');
      setOportunidadId(SIN_OPORTUNIDAD);
      setCliente('');
      setObservaciones('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, horaInicio, horaFinInicial]);

  if (!espacio) return null;

  const handleOportunidadChange = (id: string) => {
    setOportunidadId(id);
    if (id !== SIN_OPORTUNIDAD) {
      const op = oportunidades.find((o) => o.id === id);
      if (op) setCliente(op.cliente);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setLoading(true);
      await crearAgendamientoHubux({
        espacioId: espacio.id,
        fecha,
        horaInicio,
        horaFin,
        estado,
        cliente: cliente.trim() || undefined,
        oportunidadId: oportunidadId === SIN_OPORTUNIDAD ? undefined : oportunidadId,
        observaciones: observaciones.trim() || undefined,
      });
      toast.success('Agendamiento creado', { description: `${espacio.nombre} · ${horaInicio} - ${horaFin}` });
      onOpenChange(false);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Ocurrió un error inesperado.';
      toast.error('Error al crear el agendamiento', { description: message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Nuevo Agendamiento</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="rounded-md border border-border bg-muted/30 px-3 py-2 text-xs">
            <p className="font-semibold text-foreground">{espacio.nombre}</p>
            <p className="text-muted-foreground">{fecha} · desde {horaInicio}</p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-muted-foreground">Hora de fin</label>
              <Select value={horaFin} onValueChange={setHoraFin}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {opcionesHoraFin.map((h) => <SelectItem key={h} value={h}>{h}</SelectItem>)}
                </SelectContent>
              </Select>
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
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-muted-foreground">Oportunidad relacionada</label>
            <Select value={oportunidadId} onValueChange={handleOportunidadChange}>
              <SelectTrigger>
                <SelectValue placeholder="Ninguna" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={SIN_OPORTUNIDAD}>Ninguna</SelectItem>
                {oportunidades.map((op) => <SelectItem key={op.id} value={op.id}>{op.cliente}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-muted-foreground">Cliente</label>
            <Input value={cliente} onChange={(e) => setCliente(e.target.value)} maxLength={TEXT_LIMITS.nombreCorto} placeholder="Quién ocupa el espacio" />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-muted-foreground">Observaciones</label>
            <Textarea value={observaciones} onChange={(e) => setObservaciones(e.target.value)} maxLength={TEXT_LIMITS.comentarioCorto} rows={2} />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={loading}>
              Cancelar
            </Button>
            <Button type="submit" disabled={loading || !horaFin}>
              {loading ? 'Creando...' : 'Crear Agendamiento'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

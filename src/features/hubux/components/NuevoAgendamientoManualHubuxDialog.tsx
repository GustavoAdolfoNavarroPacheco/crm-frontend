import { useEffect, useMemo, useState } from 'react';
import { CalendarDays } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { TEXT_LIMITS } from '@/lib/validation';
import { EspacioHubux } from '../data/espaciosHubuxData';
import { useOportunidadesHubux } from '../data/oportunidadesHubuxStore';
import {
  AgendamientoHubux,
  ESTADOS_AGENDAMIENTO_HUBUX,
  EstadoAgendamientoHubux,
  FRANJAS_HORA_HUBUX,
  buscarAgendamiento,
  formatHora12h,
} from '../data/agendamientosHubuxData';
import { crearAgendamientoHubux } from '../data/agendamientosHubuxStore';

interface NuevoAgendamientoManualHubuxDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  espacios: EspacioHubux[];
  agendamientos: AgendamientoHubux[];
  /** Día que estaba viendo Paola en la grilla al pulsar "Nuevo Agendamiento" — solo el valor
   * inicial del campo Fecha, que aquí sigue siendo editable (a diferencia del flujo por grilla,
   * donde fecha/espacio/hora ya vienen resueltos por la celda clicada). */
  fechaInicial: string;
}

const SIN_OPORTUNIDAD = 'none';

/** Alta "a mano" de un Agendamiento sin pasar por la grilla: Paola elige espacio, fecha y hora
 * de inicio ella misma (útil para agendar de memoria o desde una llamada, sin tener que ubicar la
 * celda exacta). La grilla sigue siendo el camino rápido para el caso normal — este diálogo cubre
 * el caso en que prefiere escribir los datos directamente. */
export function NuevoAgendamientoManualHubuxDialog({
  open,
  onOpenChange,
  espacios,
  agendamientos,
  fechaInicial,
}: NuevoAgendamientoManualHubuxDialogProps) {
  const oportunidades = useOportunidadesHubux();
  const [espacioId, setEspacioId] = useState('');
  const [fecha, setFecha] = useState(fechaInicial);
  const [horaInicio, setHoraInicio] = useState('');
  const [horaFin, setHoraFin] = useState('');
  const [estado, setEstado] = useState<EstadoAgendamientoHubux>('Reservado');
  const [oportunidadId, setOportunidadId] = useState(SIN_OPORTUNIDAD);
  const [cliente, setCliente] = useState('');
  const [observaciones, setObservaciones] = useState('');
  const [loading, setLoading] = useState(false);

  const opcionesHoraFin = useMemo(
    () => FRANJAS_HORA_HUBUX.filter((f) => f.horaInicio >= horaInicio).map((f) => f.horaFin),
    [horaInicio],
  );

  useEffect(() => {
    if (open) {
      setEspacioId('');
      setFecha(fechaInicial);
      setHoraInicio('');
      setHoraFin('');
      setEstado('Reservado');
      setOportunidadId(SIN_OPORTUNIDAD);
      setCliente('');
      setObservaciones('');
    }
  }, [open, fechaInicial]);

  // Al cambiar la hora de inicio, si la hora de fin elegida ya no es válida (quedó antes o
  // igual a la nueva hora de inicio), se recalcula a la primera opción disponible.
  useEffect(() => {
    if (horaInicio && !opcionesHoraFin.includes(horaFin)) {
      setHoraFin(opcionesHoraFin[0] || '');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [horaInicio]);

  const handleOportunidadChange = (id: string) => {
    setOportunidadId(id);
    if (id !== SIN_OPORTUNIDAD) {
      const op = oportunidades.find((o) => o.id === id);
      if (op) setCliente(op.cliente);
    }
  };

  // La grilla evita solapes por construcción (el arrastre se detiene en la primera franja
  // ocupada); acá, al escribir espacio/fecha/hora a mano, hay que revisarlo explícitamente antes
  // de crear para no duplicar reservas sobre el mismo espacio y horario.
  const franjaOcupada = useMemo(() => {
    if (!espacioId || !horaInicio || !horaFin) return null;
    return FRANJAS_HORA_HUBUX.find(
      (f) => f.horaInicio >= horaInicio && f.horaInicio < horaFin && buscarAgendamiento(agendamientos, espacioId, fecha, f.horaInicio),
    ) || null;
  }, [espacioId, fecha, horaInicio, horaFin, agendamientos]);

  const espacioSeleccionado = espacios.find((e) => e.id === espacioId);
  const puedeCrear = !!espacioId && !!fecha && !!horaInicio && !!horaFin && !franjaOcupada;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!espacioSeleccionado || !puedeCrear) return;
    try {
      setLoading(true);
      await crearAgendamientoHubux({
        espacioId: espacioSeleccionado.id,
        fecha,
        horaInicio,
        horaFin,
        estado,
        cliente: cliente.trim() || undefined,
        oportunidadId: oportunidadId === SIN_OPORTUNIDAD ? undefined : oportunidadId,
        observaciones: observaciones.trim() || undefined,
      });
      toast.success('Agendamiento creado', { description: `${espacioSeleccionado.nombre} · ${horaInicio} - ${horaFin}` });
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
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2 flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-muted-foreground">Espacio</label>
              <Select value={espacioId} onValueChange={setEspacioId}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecciona un espacio" />
                </SelectTrigger>
                <SelectContent>
                  {espacios.map((esp) => <SelectItem key={esp.id} value={esp.id}>{esp.nombre}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>

            <div className="col-span-2 flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-muted-foreground">Fecha</label>
              {/* El ícono nativo del navegador (::-webkit-calendar-picker-indicator) no siempre
                  queda pegado al borde derecho — depende del render del navegador/SO (reportado
                  por Paola en Windows). Se hace invisible y del tamaño completo del input (así
                  sigue abriendo el selector al hacer click en cualquier parte del campo) y se
                  dibuja un ícono propio, fijo con position:absolute, que sí queda esquinado a la
                  derecha siempre. */}
              <div className="relative">
                <Input
                  type="date"
                  value={fecha}
                  onChange={(e) => setFecha(e.target.value)}
                  className="date-input-icon-right pr-9"
                />
                <CalendarDays className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-muted-foreground">Hora de inicio</label>
              <Select value={horaInicio} onValueChange={setHoraInicio}>
                <SelectTrigger>
                  <SelectValue placeholder="Elige la hora" />
                </SelectTrigger>
                <SelectContent>
                  {FRANJAS_HORA_HUBUX.map((f) => (
                    <SelectItem key={f.horaInicio} value={f.horaInicio}>{formatHora12h(f.horaInicio)}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-muted-foreground">Hora de fin</label>
              <Select value={horaFin} onValueChange={setHoraFin} disabled={!horaInicio}>
                <SelectTrigger>
                  <SelectValue placeholder="—" />
                </SelectTrigger>
                <SelectContent>
                  {opcionesHoraFin.map((h) => <SelectItem key={h} value={h}>{formatHora12h(h)}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>

          {franjaOcupada && (
            <p className="rounded-md border border-rose-400/40 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-700 dark:text-rose-300">
              {espacioSeleccionado?.nombre} ya tiene un agendamiento a las {formatHora12h(franjaOcupada.horaInicio)} ese día. Elige otro horario o espacio.
            </p>
          )}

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
            <Button type="submit" disabled={loading || !puedeCrear}>
              {loading ? 'Creando...' : 'Crear Agendamiento'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

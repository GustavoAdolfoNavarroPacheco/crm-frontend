import { useEffect, useMemo, useState } from 'react';
import { AlertCircle, CalendarPlus } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import {
  CampoFormulario,
  FilaFormulario,
  FormularioDialogo,
  SeccionFormulario,
  SelectorSegmentado,
} from '@/components/shared/formulario/FormularioDialogo';
import { CONTROL, CONTROL_AREA, CONTROL_SELECT } from '@/components/shared/formulario/estilos';
import { InputFecha } from '@/components/shared/formulario/InputFecha';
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
  // Errores de "obligatorio" solo tras el primer intento de crear.
  const [intentado, setIntentado] = useState(false);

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
      setIntentado(false);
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
  const obligatorio = (vacio: boolean) => intentado && vacio && 'Este campo es obligatorio.';
  const errores = {
    espacio: obligatorio(!espacioId),
    fecha: obligatorio(!fecha),
    horaInicio: obligatorio(!horaInicio),
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIntentado(true);
    if (!espacioSeleccionado || !fecha || !horaInicio || !horaFin || franjaOcupada) return;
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
    <FormularioDialogo
      open={open}
      onOpenChange={onOpenChange}
      icon={CalendarPlus}
      titulo="Nuevo agendamiento"
      descripcion="Reserva un espacio escribiendo la fecha y la hora, sin buscar la celda en la grilla."
      tamano="sm"
      onSubmit={handleSubmit}
      textoEnviar="Crear agendamiento"
      textoEnviando="Creando…"
      enviando={loading}
      deshabilitado={!!franjaOcupada}
    >
      <SeccionFormulario titulo="Reserva">
        <FilaFormulario>
          <CampoFormulario id="agm-espacio" label="Espacio" requerido error={errores.espacio}>
            <Select value={espacioId} onValueChange={setEspacioId}>
              <SelectTrigger id="agm-espacio" aria-invalid={!!errores.espacio} className={CONTROL_SELECT}>
                <SelectValue placeholder="Selecciona un espacio" />
              </SelectTrigger>
              <SelectContent>
                {espacios.map((esp) => <SelectItem key={esp.id} value={esp.id}>{esp.nombre}</SelectItem>)}
              </SelectContent>
            </Select>
          </CampoFormulario>
          <CampoFormulario id="agm-fecha" label="Fecha" requerido error={errores.fecha}>
            <InputFecha
              id="agm-fecha"
              value={fecha}
              onChange={(e) => setFecha(e.target.value)}
              aria-invalid={!!errores.fecha}
            />
          </CampoFormulario>
        </FilaFormulario>
        <FilaFormulario>
          <CampoFormulario id="agm-inicio" label="Hora de inicio" requerido error={errores.horaInicio}>
            <Select value={horaInicio} onValueChange={setHoraInicio}>
              <SelectTrigger id="agm-inicio" aria-invalid={!!errores.horaInicio} className={cn(CONTROL_SELECT, 'tabular-nums')}>
                <SelectValue placeholder="Elige la hora" />
              </SelectTrigger>
              <SelectContent>
                {FRANJAS_HORA_HUBUX.map((f) => (
                  <SelectItem key={f.horaInicio} value={f.horaInicio}>{formatHora12h(f.horaInicio)}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </CampoFormulario>
          <CampoFormulario id="agm-fin" label="Hora de fin" ayuda={horaInicio ? undefined : 'Primero elige la hora de inicio.'}>
            <Select value={horaFin} onValueChange={setHoraFin} disabled={!horaInicio}>
              <SelectTrigger id="agm-fin" className={cn(CONTROL_SELECT, 'tabular-nums')}>
                <SelectValue placeholder="—" />
              </SelectTrigger>
              <SelectContent>
                {opcionesHoraFin.map((h) => <SelectItem key={h} value={h}>{formatHora12h(h)}</SelectItem>)}
              </SelectContent>
            </Select>
          </CampoFormulario>
        </FilaFormulario>

        {franjaOcupada && (
          <p role="alert" className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-3.5 py-2.5 text-sm text-destructive animate-in fade-in-0 slide-in-from-top-1">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            {espacioSeleccionado?.nombre} ya tiene un agendamiento a las {formatHora12h(franjaOcupada.horaInicio)} ese día. Elige otro horario o espacio.
          </p>
        )}

        <CampoFormulario id="agm-estado" label="Estado">
          <SelectorSegmentado<EstadoAgendamientoHubux>
            id="agm-estado"
            etiqueta="Estado"
            opciones={ESTADOS_AGENDAMIENTO_HUBUX}
            valor={estado}
            onChange={setEstado}
          />
        </CampoFormulario>
      </SeccionFormulario>

      <SeccionFormulario titulo="Quién lo usa">
        <CampoFormulario id="agm-oportunidad" label="Oportunidad relacionada" ayuda="Al elegirla, el cliente se completa solo.">
          <Select value={oportunidadId} onValueChange={handleOportunidadChange}>
            <SelectTrigger id="agm-oportunidad" className={CONTROL_SELECT}>
              <SelectValue placeholder="Ninguna" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={SIN_OPORTUNIDAD}>Ninguna</SelectItem>
              {oportunidades.map((op) => <SelectItem key={op.id} value={op.id}>{op.cliente}</SelectItem>)}
            </SelectContent>
          </Select>
        </CampoFormulario>
        <CampoFormulario id="agm-cliente" label="Cliente">
          <Input
            id="agm-cliente"
            value={cliente}
            onChange={(e) => setCliente(e.target.value)}
            maxLength={TEXT_LIMITS.nombreCorto}
            placeholder="Quién ocupa el espacio"
            className={CONTROL}
          />
        </CampoFormulario>
        <CampoFormulario id="agm-observaciones" label="Observaciones">
          <Textarea
            id="agm-observaciones"
            value={observaciones}
            onChange={(e) => setObservaciones(e.target.value)}
            maxLength={TEXT_LIMITS.comentarioCorto}
            placeholder="Montaje, equipos, notas para el equipo…"
            className={cn(CONTROL_AREA, 'min-h-[72px]')}
          />
        </CampoFormulario>
      </SeccionFormulario>
    </FormularioDialogo>
  );
}

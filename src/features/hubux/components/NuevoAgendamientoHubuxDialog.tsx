import { useEffect, useMemo, useState } from 'react';
import { CalendarClock, CalendarPlus, DoorOpen } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from '@/lib/toast';
import { useAuth } from '@/contexts/AuthContext';
import { cn } from '@/lib/utils';
import {
  CampoFormulario,
  FormularioDialogo,
  SeccionFormulario,
  SelectorSegmentado,
} from '@/components/shared/formulario/FormularioDialogo';
import { CONTROL, CONTROL_AREA, CONTROL_SELECT } from '@/components/shared/formulario/estilos';
import { TEXT_LIMITS } from '@/lib/validation';
import { EspacioHubux } from '../data/espaciosHubuxData';
import { useOportunidadesHubux } from '../data/oportunidadesHubuxStore';
import {
  AgendamientoHubux,
  ESTADOS_AGENDAMIENTO_HUBUX,
  EstadoAgendamientoHubux,
  FRANJAS_HORA_HUBUX,
  clasificarSlotsAgendamientoHubux,
  formatHora12h,
  generarSlotsAgendamientoHubux,
} from '../data/agendamientosHubuxData';
import { crearAgendamientosHubuxLote } from '../data/agendamientosHubuxStore';
import { RepeticionSemanalHubux, ResumenLoteHubux } from './LoteAgendamientoHubux';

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
  /** Todos los agendamientos — para revisar choques cuando se repite cada semana. */
  agendamientos: AgendamientoHubux[];
}

const SIN_OPORTUNIDAD = 'none';
const formatoFechaLarga = new Intl.DateTimeFormat('es-CO', { weekday: 'long', day: 'numeric', month: 'long' });

/** "2026-09-23" → "miércoles, 23 de septiembre" (fecha local, sin corrimiento por UTC). */
function fechaLegible(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  return y ? formatoFechaLarga.format(new Date(y, m - 1, d)) : iso;
}

export function NuevoAgendamientoHubuxDialog({ open, onOpenChange, espacio, fecha, horaInicio, horaFinInicial, agendamientos }: NuevoAgendamientoHubuxDialogProps) {
  const oportunidades = useOportunidadesHubux();
  const { currentUser } = useAuth();
  const [horaFin, setHoraFin] = useState('');
  const [estado, setEstado] = useState<EstadoAgendamientoHubux>('Reservado');
  const [oportunidadId, setOportunidadId] = useState(SIN_OPORTUNIDAD);
  const [cliente, setCliente] = useState('');
  const [observaciones, setObservaciones] = useState('');
  const [loading, setLoading] = useState(false);
  const [semanas, setSemanas] = useState(1);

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
      setSemanas(1);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, horaInicio, horaFinInicial]);

  // La primera fecha viene de la grilla (libre por construcción); las semanas siguientes se
  // revisan contra lo ya agendado y las que chocan se omiten.
  const { libres, ocupados } = useMemo(
    () =>
      clasificarSlotsAgendamientoHubux(
        agendamientos,
        generarSlotsAgendamientoHubux({ espacioIds: espacio ? [espacio.id] : [], fechaInicial: fecha, horaInicio, horaFin, semanas }),
      ),
    [agendamientos, espacio, fecha, horaInicio, horaFin, semanas],
  );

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
    if (libres.length === 0) return;
    try {
      setLoading(true);
      await crearAgendamientosHubuxLote(libres, {
        estado,
        cliente: cliente.trim() || undefined,
        oportunidadId: oportunidadId === SIN_OPORTUNIDAD ? undefined : oportunidadId,
        observaciones: observaciones.trim() || undefined,
      }, currentUser?.email || 'Sistema', () => espacio.nombre);
      toast.success(libres.length === 1 ? 'Agendamiento creado' : `${libres.length} agendamientos creados`, {
        description:
          ocupados.length > 0
            ? `Se omitieron ${ocupados.length} semanas en las que ${espacio.nombre} ya estaba ocupado.`
            : `${espacio.nombre} · ${horaInicio} - ${horaFin}${semanas > 1 ? ` · ${semanas} semanas` : ''}`,
      });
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
      descripcion="Reserva el espacio en la franja que elegiste en la grilla."
      tamano="sm"
      onSubmit={handleSubmit}
      textoEnviar={libres.length > 1 ? `Crear ${libres.length} agendamientos` : 'Crear agendamiento'}
      textoEnviando="Creando…"
      enviando={loading}
      deshabilitado={!horaFin || libres.length === 0}
    >
      <SeccionFormulario titulo="Reserva">
        <div className="flex flex-col gap-1.5 rounded-lg border border-border bg-muted/30 px-3.5 py-3">
          <p className="flex items-center gap-2 text-sm font-medium text-foreground">
            <DoorOpen className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            {espacio.nombre}
          </p>
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <CalendarClock className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="first-letter:uppercase">{fechaLegible(fecha)}</span> · desde {formatHora12h(horaInicio)}
          </p>
        </div>
        <CampoFormulario id="ag-fin" label="Hora de fin">
          <Select value={horaFin} onValueChange={setHoraFin}>
            <SelectTrigger id="ag-fin" className={cn(CONTROL_SELECT, 'tabular-nums sm:max-w-[50%]')}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {opcionesHoraFin.map((h) => <SelectItem key={h} value={h}>{formatHora12h(h)}</SelectItem>)}
            </SelectContent>
          </Select>
        </CampoFormulario>
        <CampoFormulario id="ag-estado" label="Estado">
          <SelectorSegmentado<EstadoAgendamientoHubux>
            id="ag-estado"
            etiqueta="Estado"
            opciones={ESTADOS_AGENDAMIENTO_HUBUX}
            valor={estado}
            onChange={setEstado}
          />
        </CampoFormulario>
        <RepeticionSemanalHubux idBase="ag" semanas={semanas} onSemanas={setSemanas} fechaInicial={fecha} />
        {ocupados.length > 0 && <ResumenLoteHubux libres={libres} ocupados={ocupados} espacios={[espacio]} />}
      </SeccionFormulario>

      <SeccionFormulario titulo="Quién lo usa">
        <CampoFormulario id="ag-oportunidad" label="Oportunidad relacionada" ayuda="Al elegirla, el cliente se completa solo.">
          <Select value={oportunidadId} onValueChange={handleOportunidadChange}>
            <SelectTrigger id="ag-oportunidad" className={CONTROL_SELECT}>
              <SelectValue placeholder="Ninguna" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={SIN_OPORTUNIDAD}>Ninguna</SelectItem>
              {oportunidades.map((op) => <SelectItem key={op.id} value={op.id}>{op.cliente}</SelectItem>)}
            </SelectContent>
          </Select>
        </CampoFormulario>
        <CampoFormulario id="ag-cliente" label="Cliente">
          <Input
            id="ag-cliente"
            value={cliente}
            onChange={(e) => setCliente(e.target.value)}
            maxLength={TEXT_LIMITS.nombreCorto}
            placeholder="Quién ocupa el espacio"
            className={CONTROL}
          />
        </CampoFormulario>
        <CampoFormulario id="ag-observaciones" label="Observaciones">
          <Textarea
            id="ag-observaciones"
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

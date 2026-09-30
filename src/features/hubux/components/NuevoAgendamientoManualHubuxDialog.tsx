import { useEffect, useMemo, useState } from 'react';
import { CalendarPlus } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from '@/lib/toast';
import { useAuth } from '@/contexts/AuthContext';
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
  clasificarSlotsAgendamientoHubux,
  formatHora12h,
  generarSlotsAgendamientoHubux,
} from '../data/agendamientosHubuxData';
import { crearAgendamientosHubuxLote } from '../data/agendamientosHubuxStore';
import { RepeticionSemanalHubux, ResumenLoteHubux } from './LoteAgendamientoHubux';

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

/** Alta "a mano" de agendamientos sin pasar por la grilla: Paola elige uno o VARIOS espacios,
 * fecha, horario y, si quiere, que se repita cada semana (p. ej. todos los salones del sábado
 * durante 8 semanas) — reemplaza el agendar uno por uno que la encuesta señaló como la tarea que
 * más retraso le generaba. Lo que choca con agendamientos existentes se muestra antes de confirmar
 * y se omite; el resto se crea en una sola escritura atómica. */
export function NuevoAgendamientoManualHubuxDialog({
  open,
  onOpenChange,
  espacios,
  agendamientos,
  fechaInicial,
}: NuevoAgendamientoManualHubuxDialogProps) {
  const oportunidades = useOportunidadesHubux();
  const { currentUser } = useAuth();
  const [espacioIds, setEspacioIds] = useState<string[]>([]);
  const [fecha, setFecha] = useState(fechaInicial);
  const [horaInicio, setHoraInicio] = useState('');
  const [horaFin, setHoraFin] = useState('');
  const [semanas, setSemanas] = useState(1);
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
      setEspacioIds([]);
      setFecha(fechaInicial);
      setHoraInicio('');
      setHoraFin('');
      setSemanas(1);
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

  const toggleEspacio = (id: string) =>
    setEspacioIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  const todosSeleccionados = espacios.length > 0 && espacioIds.length === espacios.length;

  // Todas las combinaciones espacio × semana, separadas en las que se pueden crear y las que
  // chocan con algo ya agendado (la grilla evita solapes por construcción; aquí hay que revisarlo).
  const { libres, ocupados } = useMemo(
    () =>
      clasificarSlotsAgendamientoHubux(
        agendamientos,
        generarSlotsAgendamientoHubux({ espacioIds, fechaInicial: fecha, horaInicio, horaFin, semanas }),
      ),
    [agendamientos, espacioIds, fecha, horaInicio, horaFin, semanas],
  );

  const obligatorio = (vacio: boolean) => intentado && vacio && 'Este campo es obligatorio.';
  const errores = {
    espacios: intentado && espacioIds.length === 0 && 'Elige al menos un espacio.',
    fecha: obligatorio(!fecha),
    horaInicio: obligatorio(!horaInicio),
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIntentado(true);
    if (espacioIds.length === 0 || !fecha || !horaInicio || !horaFin || libres.length === 0) return;
    try {
      setLoading(true);
      await crearAgendamientosHubuxLote(libres, {
        estado,
        cliente: cliente.trim() || undefined,
        oportunidadId: oportunidadId === SIN_OPORTUNIDAD ? undefined : oportunidadId,
        observaciones: observaciones.trim() || undefined,
      }, currentUser?.email || 'Sistema', (id) => espacios.find((e) => e.id === id)?.nombre ?? 'Espacio');
      toast.success(libres.length === 1 ? 'Agendamiento creado' : `${libres.length} agendamientos creados`, {
        description:
          ocupados.length > 0
            ? `Se omitieron ${ocupados.length} por estar ocupados.`
            : `${horaInicio} - ${horaFin}${semanas > 1 ? ` · ${semanas} semanas` : ''}`,
      });
      onOpenChange(false);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Ocurrió un error inesperado.';
      toast.error('Error al crear los agendamientos', { description: message });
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
      descripcion="Reserva uno o varios espacios a la vez y, si se repite, todas las semanas que necesites."
      onSubmit={handleSubmit}
      textoEnviar={libres.length > 1 ? `Crear ${libres.length} agendamientos` : 'Crear agendamiento'}
      textoEnviando="Creando…"
      enviando={loading}
      deshabilitado={libres.length === 0 && ocupados.length > 0}
    >
      <SeccionFormulario titulo="Espacios">
        <CampoFormulario
          id="agm-espacios"
          label="Espacios a reservar"
          requerido
          error={errores.espacios}
          accionLabel={
            espacios.length > 1 ? (
              <button
                type="button"
                onClick={() => setEspacioIds(todosSeleccionados ? [] : espacios.map((e) => e.id))}
                className="rounded px-1 text-xs font-medium text-primary outline-none transition-colors hover:text-primary/80 hover:underline focus-visible:ring-2 focus-visible:ring-ring"
              >
                {todosSeleccionados ? 'Quitar todos' : 'Seleccionar todos'}
              </button>
            ) : undefined
          }
        >
          <div
            id="agm-espacios"
            role="group"
            aria-invalid={!!errores.espacios}
            tabIndex={errores.espacios ? -1 : undefined}
            className="grid grid-cols-1 gap-1.5 rounded-lg outline-none min-[420px]:grid-cols-2"
          >
            {espacios.map((esp) => {
              const marcado = espacioIds.includes(esp.id);
              return (
                <label
                  key={esp.id}
                  className={cn(
                    'flex cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2 transition-colors',
                    marcado ? 'border-primary/50 bg-primary/5' : 'border-border hover:border-primary/40 hover:bg-muted/30',
                    errores.espacios && 'border-destructive/60',
                  )}
                >
                  <Checkbox checked={marcado} onCheckedChange={() => toggleEspacio(esp.id)} />
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate text-sm font-medium text-foreground">{esp.nombre}</span>
                    <span className="truncate text-xs text-muted-foreground">
                      {esp.tipo} · {esp.capacidad} pers.
                    </span>
                  </span>
                </label>
              );
            })}
          </div>
          {espacioIds.length > 1 && (
            <p className="text-xs text-muted-foreground">{espacioIds.length} espacios seleccionados</p>
          )}
        </CampoFormulario>
      </SeccionFormulario>

      <SeccionFormulario titulo="Cuándo">
        <FilaFormulario columnas={3}>
          <CampoFormulario id="agm-fecha" label="Fecha" requerido error={errores.fecha}>
            <InputFecha id="agm-fecha" value={fecha} onChange={(e) => setFecha(e.target.value)} aria-invalid={!!errores.fecha} />
          </CampoFormulario>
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
          <CampoFormulario id="agm-fin" label="Hora de fin">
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
        <RepeticionSemanalHubux idBase="agm" semanas={semanas} onSemanas={setSemanas} fechaInicial={fecha} />
        <ResumenLoteHubux libres={libres} ocupados={ocupados} espacios={espacios} />
      </SeccionFormulario>

      <SeccionFormulario titulo="Detalles" descripcion="Se aplican a todos los agendamientos que se creen.">
        <CampoFormulario id="agm-estado" label="Estado">
          <SelectorSegmentado<EstadoAgendamientoHubux>
            id="agm-estado"
            etiqueta="Estado"
            opciones={ESTADOS_AGENDAMIENTO_HUBUX}
            valor={estado}
            onChange={setEstado}
          />
        </CampoFormulario>
        <FilaFormulario>
          <CampoFormulario id="agm-oportunidad" label="Oportunidad relacionada">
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
        </FilaFormulario>
        <CampoFormulario id="agm-observaciones" label="Observaciones">
          <Textarea
            id="agm-observaciones"
            value={observaciones}
            onChange={(e) => setObservaciones(e.target.value)}
            maxLength={TEXT_LIMITS.comentarioCorto}
            placeholder="Montaje, equipos, notas para el equipo…"
            className={cn(CONTROL_AREA, 'min-h-[64px]')}
          />
        </CampoFormulario>
      </SeccionFormulario>
    </FormularioDialogo>
  );
}

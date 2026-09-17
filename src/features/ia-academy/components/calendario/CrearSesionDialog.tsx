import { useEffect, useRef, useState } from 'react';
import { Check, ChevronsUpDown, MapPin, Save, ListTree, AlertCircle, CalendarDays } from 'lucide-react';
import { toast } from 'sonner';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { cn } from '@/lib/utils';
import { useHorizontalSlidingIndicator } from '@/hooks/useHorizontalSlidingIndicator';
import { TRAINERS_FORMACION, MODALIDADES_FORMACION, ModalidadFormacion } from '../../data/formacionesData';
import { useFormaciones } from '../../data/formacionesStore';
import { addSesion } from '../../data/sesionesStore';
import { addBloques, useBloquesCalendario } from '../../data/calendarioStore';
import { useSolicitudesPermiso } from '@/features/configuracion/data/permisosStore';
import {
  START_HOUR,
  END_HOUR,
  MES_ABREV,
  toMinutes,
  addHoras,
  formatFechaLarga,
  toISO,
  esDomingo,
  validarConflictoAgendaTrainer,
} from '../../data/calendarioData';

export interface RangoSeleccionado {
  dia: string; // ISO yyyy-mm-dd
  horaInicio: string;
  horaFin: string;
}

interface CrearSesionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  rangosSeleccionados: RangoSeleccionado[];
  onCreated: () => void;
}

const HORA_OPTIONS = Array.from({ length: (END_HOUR - START_HOUR) * 2 + 1 }, (_, i) => {
  const totalMin = START_HOUR * 60 + i * 30;
  return `${String(Math.floor(totalMin / 60)).padStart(2, '0')}:${String(totalMin % 60).padStart(2, '0')}`;
});
const HORA_INICIO_PRESETS = ['08:00', '14:00', '18:00'];
const DURACION_PRESETS = [2, 4, 3, 1];

const DIA_ABREV_FORMATTER = new Intl.DateTimeFormat('es-CO', { weekday: 'short' });

function formatRangoLabel(r: RangoSeleccionado): string {
  const [y, m, d] = r.dia.split('-').map(Number);
  // new Date(y, m-1, d) en vez de new Date(iso) para no depender de UTC/zona horaria.
  const diaSemana = DIA_ABREV_FORMATTER.format(new Date(y, m - 1, d)).replace('.', '').toLowerCase();
  return `${diaSemana}, ${d} ${MES_ABREV[m - 1]} | ${r.horaInicio} - ${r.horaFin}`;
}

export function CrearSesionDialog({ open, onOpenChange, rangosSeleccionados, onCreated }: CrearSesionDialogProps) {
  const formaciones = useFormaciones();
  const todosBloques = useBloquesCalendario();
  const solicitudesPermiso = useSolicitudesPermiso();

  const [formacionId, setFormacionId] = useState('');
  const [formacionOpen, setFormacionOpen] = useState(false);
  const [nombreSesion, setNombreSesion] = useState('');
  const [fechaManual, setFechaManual] = useState('');
  const [horaInicio, setHoraInicio] = useState('08:00');
  const [duracionHoras, setDuracionHoras] = useState(2);
  const [horarioManualMode, setHorarioManualMode] = useState(false);
  const [horaFinManual, setHoraFinManual] = useState('10:00');
  const [tipoSesion, setTipoSesion] = useState<ModalidadFormacion | ''>('');
  const [ubicacion, setUbicacion] = useState('');
  const [trainersOpen, setTrainersOpen] = useState(false);
  const [trainers, setTrainers] = useState<string[]>([]);
  const [descripcion, setDescripcion] = useState('');
  const [tipoCreacion, setTipoCreacion] = useState<'unica' | 'recurrente'>('unica');
  const [semanasRecurrencia, setSemanasRecurrencia] = useState(4);
  const [error, setError] = useState('');
  const tipoCreacionRef = useRef<HTMLDivElement>(null);
  const tipoCreacionIndicator = useHorizontalSlidingIndicator(tipoCreacionRef, tipoCreacion);

  // Al abrir, si hay bloques seleccionados, precarga fecha/horario manual con el primero
  // (referencia visual — al guardar, si hay bloques seleccionados, esos mandan sobre estos campos).
  useEffect(() => {
    if (!open) return;
    setError('');
    if (rangosSeleccionados.length > 0) {
      const primero = rangosSeleccionados[0];
      setFechaManual(primero.dia);
      setHoraInicio(primero.horaInicio);
      setHoraFinManual(primero.horaFin);
      setDuracionHoras(Math.max(1, Math.round((toMinutes(primero.horaFin) - toMinutes(primero.horaInicio)) / 60)));
    } else if (!fechaManual) {
      setFechaManual(toISO(new Date()));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const horaFinCalculada = horarioManualMode ? horaFinManual : addHoras(horaInicio, duracionHoras);
  const duracionMinCalculada = horarioManualMode
    ? Math.max(0, toMinutes(horaFinManual) - toMinutes(horaInicio))
    : duracionHoras * 60;

  const formacionSeleccionada = formaciones.find((f) => f.id === formacionId);

  const toggleTrainer = (t: string) => {
    setTrainers((prev) => (prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]));
  };

  const resetForm = () => {
    setFormacionId('');
    setNombreSesion('');
    setHoraInicio('08:00');
    setDuracionHoras(2);
    setHorarioManualMode(false);
    setHoraFinManual('10:00');
    setTipoSesion('');
    setUbicacion('');
    setTrainers([]);
    setDescripcion('');
    setTipoCreacion('unica');
    setSemanasRecurrencia(4);
    setError('');
  };

  const handleGuardar = async () => {
    if (!formacionSeleccionada) {
      setError('Selecciona una formación.');
      return;
    }

    const baseRangos: RangoSeleccionado[] =
      rangosSeleccionados.length > 0
        ? rangosSeleccionados
        : [{ dia: fechaManual, horaInicio, horaFin: horaFinCalculada }];

    if (rangosSeleccionados.length === 0 && (!fechaManual || !horaInicio || toMinutes(horaFinCalculada) <= toMinutes(horaInicio))) {
      setError('Completa una fecha y un horario válidos.');
      return;
    }

    // Expandir rangos si es recurrente
    let rangos: RangoSeleccionado[] = [];
    if (tipoCreacion === 'recurrente') {
      const semanas = Math.max(2, Math.min(16, semanasRecurrencia));
      for (let k = 0; k < semanas; k++) {
        for (const r of baseRangos) {
          const [y, m, d] = r.dia.split('-').map(Number);
          const f = new Date(y, m - 1, d);
          f.setDate(f.getDate() + k * 7);
          rangos.push({
            dia: toISO(f),
            horaInicio: r.horaInicio,
            horaFin: r.horaFin,
          });
        }
      }
    } else {
      rangos = baseRangos;
    }

    // La grilla solo muestra lunes–sábado, así que un domingo nunca se vería en el
    // Calendario (relevante sobre todo para la fecha manual; los bloques de la grilla ya
    // vienen acotados a esos días).
    if (rangos.some((r) => esDomingo(r.dia))) {
      setError('No se pueden crear sesiones en domingo — ese día no se muestra en el Calendario.');
      return;
    }

    // No se puede crear una sesión si algún trainer seleccionado ya tiene un bloque o un
    // permiso aprobado que se solapa con el mismo horario ese día.
    for (const r of rangos) {
      for (const t of trainers) {
        const conflicto = validarConflictoAgendaTrainer(
          t,
          r.dia,
          r.horaInicio,
          r.horaFin,
          todosBloques,
          solicitudesPermiso,
        );
        if (conflicto) {
          setError(conflicto.descripcion);
          return;
        }
      }
    }

    const responsable = trainers.length > 0 ? trainers.join(', ') : 'Sin asignar';
    const trainerPrincipal = trainers[0] ?? null;
    const modalidad = tipoSesion || 'Presencial';
    const nombres = rangos.map((_, idx) =>
      nombreSesion.trim()
        ? rangos.length > 1
          ? `${nombreSesion.trim()} (Sesión ${idx + 1})`
          : nombreSesion.trim()
        : `Sesión ${idx + 1}`,
    );

    const sesionIds = await Promise.all(
      rangos.map((r, idx) =>
        addSesion({
          formacionId: formacionSeleccionada.id,
          estado: 'Programada',
          modalidad,
          nombre: nombres[idx],
          descripcion: descripcion.trim(),
          fecha: formatFechaLarga(r.dia),
          horaInicio: r.horaInicio,
          horaFin: r.horaFin,
          responsable,
          participantesActuales: 0,
          participantesCapacidad: formacionSeleccionada.personasCapacidad || 0,
          ubicacion: ubicacion.trim() || 'Por definir',
        }),
      ),
    );

    await addBloques(
      rangos.map((r, idx) => ({
        trainer: trainerPrincipal,
        dia: r.dia,
        horaInicio: r.horaInicio,
        horaFin: r.horaFin,
        empresa: formacionSeleccionada.nombre,
        sesion: nombres[idx],
        sesionId: sesionIds[idx],
      })),
    );

    toast.success(rangos.length > 1 ? `${rangos.length} sesiones creadas` : 'Sesión creada', {
      description: `${formacionSeleccionada.nombre} · ${rangos.length} bloque(s) agendado(s).`,
    });

    resetForm();
    onCreated();
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) resetForm(); onOpenChange(o); }}>
      <DialogContent className="sm:max-w-3xl min-w-0 p-0 gap-0 overflow-hidden">
        <DialogHeader className="border-b p-5">
          <DialogTitle>Crear sesión desde calendario</DialogTitle>
          <DialogDescription>
            Se crea una sesión por cada bloque continuo seleccionado. Si no seleccionas bloques, se crea con fecha y horario manual.
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-1 md:grid-cols-[1.6fr_1fr] max-h-[70vh]">
          <div className="flex flex-col gap-4 overflow-y-auto p-5 md:border-r">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs text-primary">Formación</Label>
                <Popover open={formacionOpen} onOpenChange={setFormacionOpen}>
                  <PopoverTrigger asChild>
                    <Button
                      type="button"
                      variant="outline"
                      role="combobox"
                      aria-expanded={formacionOpen}
                      className="w-full min-w-0 justify-between font-normal"
                    >
                      <span className="truncate">{formacionSeleccionada ? formacionSeleccionada.nombre : 'Busca una formación'}</span>
                      <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0" align="start">
                    <Command>
                      <CommandInput placeholder="Buscar formación..." />
                      <CommandList>
                        <CommandEmpty>No se encontró.</CommandEmpty>
                        <CommandGroup>
                          {[...formaciones].sort((a, b) => a.nombre.localeCompare(b.nombre)).map((f) => (
                            <CommandItem
                              key={f.id}
                              value={f.nombre}
                              onSelect={() => {
                                setFormacionId(f.id);
                                setFormacionOpen(false);
                              }}
                            >
                              <Check className={cn('mr-2 h-4 w-4 shrink-0', formacionId === f.id ? 'opacity-100' : 'opacity-0')} />
                              <span className="truncate">{f.nombre}</span>
                            </CommandItem>
                          ))}
                        </CommandGroup>
                      </CommandList>
                    </Command>
                  </PopoverContent>
                </Popover>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs text-transparent select-none">Nombre</Label>
                <Input value={nombreSesion} onChange={(e) => setNombreSesion(e.target.value)} placeholder="Nombre de sesión" />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="fecha-sesion">
                Fecha <span className="text-destructive">*</span>
              </Label>
              {/* El ícono nativo del navegador (::-webkit-calendar-picker-indicator) no siempre
                  queda pegado al borde derecho — depende del render del navegador/SO. Se hace
                  invisible y del tamaño completo del input (sigue abriendo el selector al hacer
                  click en cualquier parte) y se dibuja un ícono propio, con position:absolute,
                  que sí queda esquinado a la derecha siempre (ver .date-input-icon-right en
                  index.css). */}
              <div className="relative">
                <Input
                  id="fecha-sesion"
                  type="date"
                  value={fechaManual}
                  onChange={(e) => setFechaManual(e.target.value)}
                  disabled={rangosSeleccionados.length > 0}
                  className="date-input-icon-right pr-9"
                />
                <CalendarDays className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              </div>
              {fechaManual && esDomingo(fechaManual) && (
                <p className="mt-1 flex items-center gap-1 text-xs text-destructive">
                  <AlertCircle className="h-3 w-3" />
                  No se pueden crear sesiones en domingo — ese día no se muestra en el Calendario.
                </p>
              )}
            </div>

            <div className="rounded-lg border p-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-foreground">Horario</p>
                  <p className="text-xs text-muted-foreground">Elige inicio y duración; calculamos la hora de fin.</p>
                </div>
                <button
                  type="button"
                  onClick={() => setHorarioManualMode((v) => !v)}
                  disabled={rangosSeleccionados.length > 0}
                  className="flex shrink-0 items-center gap-1.5 text-xs font-semibold text-primary hover:underline disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ListTree className="h-3.5 w-3.5" />
                  {horarioManualMode ? 'Con duración' : 'Horario manual'}
                </button>
              </div>

              <fieldset disabled={rangosSeleccionados.length > 0} className="mt-3 flex flex-col gap-3 disabled:opacity-50">
                <div>
                  <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Hora de inicio</p>
                  <div className="flex flex-wrap gap-1.5">
                    {HORA_INICIO_PRESETS.map((h) => (
                      <button
                        key={h}
                        type="button"
                        onClick={() => setHoraInicio(h)}
                        className={cn(
                          'rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors',
                          horaInicio === h ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card text-foreground hover:bg-accent',
                        )}
                      >
                        {h}
                      </button>
                    ))}
                  </div>
                </div>

                {!horarioManualMode ? (
                  <div>
                    <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Duración</p>
                    <div className="flex flex-wrap gap-1.5">
                      {DURACION_PRESETS.map((d) => (
                        <button
                          key={d}
                          type="button"
                          onClick={() => setDuracionHoras(d)}
                          className={cn(
                            'rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors',
                            duracionHoras === d ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card text-foreground hover:bg-accent',
                          )}
                        >
                          {d}h
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <Select value={horaInicio} onValueChange={setHoraInicio}>
                    <SelectTrigger className="h-9 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {HORA_OPTIONS.map((h) => (
                        <SelectItem key={h} value={h}>
                          {h}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  {horarioManualMode && (
                    <Select value={horaFinManual} onValueChange={setHoraFinManual}>
                      <SelectTrigger className="h-9 text-xs">
                        <SelectValue placeholder="Hora de fin" />
                      </SelectTrigger>
                      <SelectContent>
                        {HORA_OPTIONS.filter((h) => toMinutes(h) > toMinutes(horaInicio)).map((h) => (
                          <SelectItem key={h} value={h}>
                            {h}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                </div>

                <p className="text-[11px] text-muted-foreground">
                  {horaInicio} → {horaFinCalculada} · {duracionMinCalculada} min
                </p>
              </fieldset>
              {rangosSeleccionados.length > 0 && (
                <p className="mt-2 text-[11px] text-muted-foreground">
                  Usando el horario de los bloques seleccionados en el calendario.
                </p>
              )}
            </div>

            <Select value={tipoSesion} onValueChange={(v) => setTipoSesion(v as ModalidadFormacion)}>
              <SelectTrigger>
                <SelectValue placeholder="Tipo de sesión" />
              </SelectTrigger>
              <SelectContent>
                {MODALIDADES_FORMACION.map((m) => (
                  <SelectItem key={m} value={m}>
                    {m}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <div className="relative">
              <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input value={ubicacion} onChange={(e) => setUbicacion(e.target.value)} placeholder="Ubicación" className="pl-9" />
            </div>

            <Popover open={trainersOpen} onOpenChange={setTrainersOpen}>
              <PopoverTrigger asChild>
                <Button type="button" variant="outline" className="w-full min-w-0 justify-between font-normal">
                  <span className="truncate text-muted-foreground">
                    {trainers.length > 0 ? trainers.join(', ') : 'Trainers'}
                  </span>
                  <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-2" align="start">
                <div className="flex flex-col gap-1">
                  {TRAINERS_FORMACION.map((t) => (
                    <label key={t} className="flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 hover:bg-accent">
                      <Checkbox checked={trainers.includes(t)} onCheckedChange={() => toggleTrainer(t)} />
                      <span className="text-sm">{t}</span>
                    </label>
                  ))}
                </div>
              </PopoverContent>
            </Popover>

            <Textarea value={descripcion} onChange={(e) => setDescripcion(e.target.value)} placeholder="Descripción" rows={3} />

            {error && (
              <p className="flex items-center gap-1.5 text-xs text-destructive">
                <AlertCircle className="h-3.5 w-3.5" />
                {error}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-4 overflow-y-auto p-5">
            <div>
              <p className="mb-1.5 text-sm font-semibold text-foreground">Tipo de creación</p>
              <div
                ref={tipoCreacionRef}
                className="relative flex items-center gap-1 rounded-lg border border-border bg-muted/30 p-1"
              >
                <span
                  aria-hidden="true"
                  className="absolute top-1 bottom-1 rounded-md bg-primary transition-[left,width] duration-300 ease-out"
                  style={{
                    left: tipoCreacionIndicator.style.left,
                    width: tipoCreacionIndicator.style.width,
                    opacity: tipoCreacionIndicator.style.opacity,
                  }}
                />
                <button
                  type="button"
                  ref={(el) => tipoCreacionIndicator.registerItem('unica', el)}
                  onClick={() => setTipoCreacion('unica')}
                  className={cn(
                    'relative z-10 flex-1 rounded-md px-2 py-1.5 text-xs font-semibold leading-tight transition-colors',
                    tipoCreacion === 'unica' ? 'text-primary-foreground' : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  Sesión
                  <br />
                  única
                </button>
                <button
                  type="button"
                  ref={(el) => tipoCreacionIndicator.registerItem('recurrente', el)}
                  onClick={() => setTipoCreacion('recurrente')}
                  className={cn(
                    'relative z-10 flex-1 rounded-md px-2 py-1.5 text-xs font-semibold leading-tight transition-colors',
                    tipoCreacion === 'recurrente' ? 'text-primary-foreground' : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  Evento
                  <br />
                  recurrente
                </button>
              </div>

              {tipoCreacion === 'recurrente' && (
                <div className="mt-3 rounded-lg border border-primary/20 bg-primary/5 p-3 space-y-2">
                  <p className="text-xs font-semibold text-foreground">Repetir semanalmente durante:</p>
                  <div className="flex flex-wrap gap-1.5">
                    {[2, 4, 6, 8, 12].map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setSemanasRecurrencia(s)}
                        className={cn(
                          'rounded-md border px-2 py-1 text-xs font-semibold transition-colors',
                          semanasRecurrencia === s
                            ? 'border-primary bg-primary text-primary-foreground'
                            : 'border-border bg-card text-foreground hover:bg-accent',
                        )}
                      >
                        {s} semanas
                      </button>
                    ))}
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    Se crearán {semanasRecurrencia * Math.max(1, rangosSeleccionados.length)} sesiones en total.
                  </p>
                </div>
              )}
            </div>

            <div>
              <p className="mb-1.5 text-sm font-semibold text-foreground">Bloques / horario</p>
              {rangosSeleccionados.length === 0 ? (
                <p className="rounded-md border border-dashed p-2.5 text-xs text-muted-foreground">
                  Sin bloques seleccionados — se usará la fecha y horario manual.
                </p>
              ) : (
                <div className="flex flex-col gap-1.5">
                  {rangosSeleccionados.map((r) => (
                    <span
                      key={`${r.dia}-${r.horaInicio}`}
                      className="rounded-md border border-primary/30 bg-primary/5 px-2.5 py-1.5 text-xs font-medium text-foreground"
                    >
                      {formatRangoLabel(r)}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end border-t p-4">
          <button
            type="button"
            onClick={handleGuardar}
            aria-label="Guardar sesión"
            title="Guardar sesión"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm transition-colors hover:bg-primary/90"
          >
            <Save className="h-4 w-4" />
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

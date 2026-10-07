import { useEffect, useState } from 'react';
import { AlertCircle, CalendarPlus, Check, ChevronsUpDown, GraduationCap, Repeat } from 'lucide-react';
import { toast } from '@/lib/toast';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { cn } from '@/lib/utils';
import {
  CampoFormulario,
  ChipOpcion,
  FilaFormulario,
  FormularioDialogo,
  SeccionFormulario,
  SelectorSegmentado,
} from '@/components/shared/formulario/FormularioDialogo';
import { CONTROL, CONTROL_AREA, CONTROL_SELECT } from '@/components/shared/formulario/estilos';
import { InputFecha } from '@/components/shared/formulario/InputFecha';
import { TEXT_LIMITS } from '@/lib/validation';
import { SelectorHorario } from '../sesiones/SelectorHorario';
import { TRAINERS_FORMACION, MODALIDADES_FORMACION, ModalidadFormacion } from '../../data/formacionesData';
import { useFormaciones } from '../../data/formacionesStore';
import { addSesion } from '../../data/sesionesStore';
import { addBloques, useBloquesCalendario } from '../../data/calendarioStore';
import { useSolicitudesPermiso } from '@/features/configuracion/data/permisosStore';
import {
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

const TIPOS_CREACION = ['Sesión única', 'Recurrente'] as const;
type TipoCreacion = (typeof TIPOS_CREACION)[number];
const SEMANAS_RECURRENCIA = [2, 4, 6, 8, 12];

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
  const [tipoCreacion, setTipoCreacion] = useState<TipoCreacion>('Sesión única');
  const [semanasRecurrencia, setSemanasRecurrencia] = useState(4);
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);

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
    // Foto al ABRIR: precarga con los bloques seleccionados en ese momento. Depender de `rangosSeleccionados` o de
    // `fechaManual` pisaría lo que la persona ya escribió cada vez que cambie la selección o tipee una fecha.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const horaFinCalculada = horarioManualMode ? horaFinManual : addHoras(horaInicio, duracionHoras);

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
    setTipoCreacion('Sesión única');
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
    if (tipoCreacion === 'Recurrente') {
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

    setGuardando(true);
    try {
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
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('No se pudo crear la sesión', { description: message });
    } finally {
      setGuardando(false);
    }
  };

  const conBloques = rangosSeleccionados.length > 0;
  const fechaEnDomingo = !!fechaManual && esDomingo(fechaManual);
  const totalSesiones = (tipoCreacion === 'Recurrente' ? semanasRecurrencia : 1) * Math.max(1, rangosSeleccionados.length);

  return (
    <FormularioDialogo
      open={open}
      onOpenChange={(o) => {
        if (!o) resetForm();
        onOpenChange(o);
      }}
      icon={CalendarPlus}
      titulo="Crear sesión desde calendario"
      descripcion="Se crea una sesión por cada bloque seleccionado. Sin bloques, usa la fecha y el horario que elijas aquí."
      tamano="lg"
      onSubmit={(e) => {
        e.preventDefault();
        handleGuardar();
      }}
      textoEnviar={totalSesiones > 1 ? `Crear ${totalSesiones} sesiones` : 'Crear sesión'}
      textoEnviando="Creando…"
      enviando={guardando}
    >
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_280px]">
        <div className="flex min-w-0 flex-col">
          <SeccionFormulario titulo="Formación">
            <FilaFormulario>
              <CampoFormulario
                id="cal-formacion"
                label="Formación"
                requerido
                error={!formacionSeleccionada && error === 'Selecciona una formación.' ? error : undefined}
              >
                <Popover open={formacionOpen} onOpenChange={setFormacionOpen}>
                  <PopoverTrigger asChild>
                    <Button
                      id="cal-formacion"
                      type="button"
                      variant="outline"
                      role="combobox"
                      aria-expanded={formacionOpen}
                      aria-invalid={!formacionSeleccionada && error === 'Selecciona una formación.'}
                      className={cn(CONTROL, 'w-full min-w-0 justify-between px-3 font-normal hover:bg-background', !formacionSeleccionada && 'text-muted-foreground')}
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <GraduationCap className="h-4 w-4 shrink-0 text-muted-foreground" />
                        <span className="truncate">{formacionSeleccionada ? formacionSeleccionada.nombre : 'Buscar formación…'}</span>
                      </span>
                      <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-(--radix-popover-trigger-width) min-w-[260px] p-0" align="start">
                    <Command>
                      <CommandInput placeholder="Buscar formación…" className="text-sm" />
                      <CommandList>
                        <CommandEmpty className="py-6 text-center text-sm text-muted-foreground">No se encontró.</CommandEmpty>
                        <CommandGroup>
                          {[...formaciones].sort((a, b) => a.nombre.localeCompare(b.nombre)).map((f) => (
                            <CommandItem
                              key={f.id}
                              value={f.nombre}
                              onSelect={() => {
                                setFormacionId(f.id);
                                setFormacionOpen(false);
                                setError('');
                              }}
                              className="gap-2 py-2"
                            >
                              <span className="min-w-0 flex-1 truncate text-sm">{f.nombre}</span>
                              <Check className={cn('h-4 w-4 shrink-0 text-primary', formacionId === f.id ? 'opacity-100' : 'opacity-0')} />
                            </CommandItem>
                          ))}
                        </CommandGroup>
                      </CommandList>
                    </Command>
                  </PopoverContent>
                </Popover>
              </CampoFormulario>
              <CampoFormulario id="cal-nombre" label="Nombre de la sesión" ayuda={nombreSesion ? undefined : 'Si lo dejas vacío: "Sesión 1", "Sesión 2"…'}>
                <Input
                  id="cal-nombre"
                  value={nombreSesion}
                  onChange={(e) => setNombreSesion(e.target.value)}
                  placeholder="Ej: Prompting avanzado"
                  maxLength={TEXT_LIMITS.titulo}
                  className={CONTROL}
                />
              </CampoFormulario>
            </FilaFormulario>
          </SeccionFormulario>

          <SeccionFormulario titulo="Cuándo">
            <CampoFormulario
              id="cal-fecha"
              label="Fecha"
              requerido
              error={fechaEnDomingo && 'No se pueden crear sesiones en domingo — ese día no se muestra en el Calendario.'}
              ayuda={conBloques ? 'Se usa la fecha de los bloques seleccionados.' : 'De lunes a sábado.'}
            >
              <InputFecha
                id="cal-fecha"
                value={fechaManual}
                onChange={(e) => setFechaManual(e.target.value)}
                disabled={conBloques}
                aria-invalid={fechaEnDomingo}
                className="sm:max-w-[50%]"
              />
            </CampoFormulario>
            <SelectorHorario
              idBase="cal"
              horaInicio={horaInicio}
              onHoraInicio={setHoraInicio}
              duracionHoras={duracionHoras}
              onDuracionHoras={setDuracionHoras}
              manual={horarioManualMode}
              onManual={setHorarioManualMode}
              horaFinManual={horaFinManual}
              onHoraFinManual={setHoraFinManual}
              horaFin={horaFinCalculada}
              disabled={conBloques}
              nota={conBloques ? 'Usando el horario de los bloques seleccionados en el calendario.' : undefined}
            />
          </SeccionFormulario>

          <SeccionFormulario titulo="Detalles">
            <FilaFormulario>
              <CampoFormulario id="cal-tipo" label="Tipo de sesión" ayuda={tipoSesion ? undefined : 'Si no eliges, queda Presencial.'}>
                <Select value={tipoSesion} onValueChange={(v) => setTipoSesion(v as ModalidadFormacion)}>
                  <SelectTrigger id="cal-tipo" className={CONTROL_SELECT}>
                    <SelectValue placeholder="Seleccionar tipo" />
                  </SelectTrigger>
                  <SelectContent>
                    {MODALIDADES_FORMACION.map((m) => (
                      <SelectItem key={m} value={m}>
                        {m}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </CampoFormulario>
              <CampoFormulario id="cal-ubicacion" label="Ubicación">
                <Input
                  id="cal-ubicacion"
                  value={ubicacion}
                  onChange={(e) => setUbicacion(e.target.value)}
                  placeholder="Ej: Sala 2 o enlace de Meet"
                  maxLength={TEXT_LIMITS.titulo}
                  className={CONTROL}
                />
              </CampoFormulario>
            </FilaFormulario>
            <CampoFormulario id="cal-trainers" label="Trainers" ayuda="El primero que elijas queda como responsable del bloque en el Calendario.">
              <Popover open={trainersOpen} onOpenChange={setTrainersOpen}>
                <PopoverTrigger asChild>
                  <Button
                    id="cal-trainers"
                    type="button"
                    variant="outline"
                    className={cn(CONTROL, 'w-full min-w-0 justify-between px-3 font-normal hover:bg-background', trainers.length === 0 && 'text-muted-foreground')}
                  >
                    <span className="truncate">{trainers.length > 0 ? trainers.join(', ') : 'Seleccionar trainers'}</span>
                    <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-(--radix-popover-trigger-width) p-1.5" align="start">
                  <div className="flex flex-col">
                    {TRAINERS_FORMACION.map((t) => (
                      <label key={t} className="flex cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 transition-colors hover:bg-accent">
                        <Checkbox checked={trainers.includes(t)} onCheckedChange={() => toggleTrainer(t)} />
                        <span className="text-sm">{t}</span>
                      </label>
                    ))}
                  </div>
                </PopoverContent>
              </Popover>
            </CampoFormulario>
            <CampoFormulario id="cal-descripcion" label="Descripción">
              <Textarea
                id="cal-descripcion"
                value={descripcion}
                onChange={(e) => setDescripcion(e.target.value)}
                placeholder="Qué se verá en esta sesión…"
                maxLength={TEXT_LIMITS.comentarioLargo}
                className={cn(CONTROL_AREA, 'min-h-[52px]')}
              />
            </CampoFormulario>

            {error && error !== 'Selecciona una formación.' && (
              <p role="alert" className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-3.5 py-2.5 text-sm text-destructive animate-in fade-in-0 slide-in-from-top-1">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                {error}
              </p>
            )}
          </SeccionFormulario>
        </div>

        <aside className="flex min-w-0 flex-col lg:border-l lg:border-border/70 lg:pl-6">
          <SeccionFormulario titulo="Repetición">
            <SelectorSegmentado<TipoCreacion>
              id="cal-repeticion"
              etiqueta="Tipo de creación"
              opciones={TIPOS_CREACION}
              valor={tipoCreacion}
              onChange={setTipoCreacion}
            />
            {tipoCreacion === 'Recurrente' && (
              <div className="flex flex-col gap-2 animate-in fade-in-0 slide-in-from-top-1">
                <p className="flex items-center gap-1.5 text-[13px] font-medium text-foreground">
                  <Repeat className="h-3.5 w-3.5 text-primary" />
                  Repetir cada semana durante
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {SEMANAS_RECURRENCIA.map((n) => (
                    <ChipOpcion key={n} activo={semanasRecurrencia === n} onClick={() => setSemanasRecurrencia(n)}>
                      {n} semanas
                    </ChipOpcion>
                  ))}
                </div>
              </div>
            )}
            <p className="text-xs text-muted-foreground">
              Se {totalSesiones === 1 ? 'creará' : 'crearán'} <span className="font-semibold text-foreground">{totalSesiones}</span>{' '}
              {totalSesiones === 1 ? 'sesión' : 'sesiones'}.
            </p>
          </SeccionFormulario>

          <SeccionFormulario titulo="Bloques seleccionados">
            {conBloques ? (
              <ul className="flex flex-col gap-1.5">
                {rangosSeleccionados.map((r) => (
                  <li
                    key={`${r.dia}-${r.horaInicio}`}
                    className="rounded-md border border-primary/30 bg-primary/5 px-3 py-2 text-xs font-medium tabular-nums text-foreground"
                  >
                    {formatRangoLabel(r)}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="rounded-lg border border-dashed border-border px-3 py-3 text-xs text-muted-foreground">
                Ninguno. Puedes seleccionar bloques en el Calendario antes de abrir este formulario, o usar la fecha y el horario de la izquierda.
              </p>
            )}
          </SeccionFormulario>
        </aside>
      </div>
    </FormularioDialogo>
  );
}

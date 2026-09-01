import { useEffect, useState } from 'react';
import { AlertCircle, Check, ListTree, MapPin, Users, X } from 'lucide-react';
import { toast } from 'sonner';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { Formacion, ModalidadFormacion, MODALIDADES_FORMACION, TRAINERS_FORMACION, Sesion } from '../../data/formacionesData';
import { addSesion, updateSesion } from '../../data/sesionesStore';
import { addBloques, updateBloque, useBloquesCalendario } from '../../data/calendarioStore';
import { useSolicitudesPermiso } from '@/features/configuracion/data/permisosStore';
import {
  START_HOUR,
  END_HOUR,
  toMinutes,
  addHoras,
  formatFechaLarga,
  parseFechaCortaToISO,
  esDomingo,
  validarConflictoAgendaTrainer,
} from '../../data/calendarioData';

interface CrearSesionFormacionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  formacion: Formacion;
  /** Si se pasa, el diálogo edita esta sesión (y su bloque de calendario) en vez de crear una nueva. */
  sesion?: Sesion;
}

interface FormErrors {
  nombre?: string;
  fecha?: string;
  conflicto?: string;
}

const HORA_OPTIONS = Array.from({ length: (END_HOUR - START_HOUR) * 2 + 1 }, (_, i) => {
  const totalMin = START_HOUR * 60 + i * 30;
  return `${String(Math.floor(totalMin / 60)).padStart(2, '0')}:${String(totalMin % 60).padStart(2, '0')}`;
});
const HORA_INICIO_PRESETS = ['08:00', '14:00', '18:00'];
const DURACION_PRESETS = [2, 4, 3, 1];

export function CrearSesionFormacionDialog({ open, onOpenChange, formacion, sesion }: CrearSesionFormacionDialogProps) {
  const todosBloques = useBloquesCalendario();
  const solicitudesPermiso = useSolicitudesPermiso();
  const [nombre, setNombre] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [fecha, setFecha] = useState('');
  const [horaInicio, setHoraInicio] = useState('08:00');
  const [duracionHoras, setDuracionHoras] = useState(2);
  const [horarioManualMode, setHorarioManualMode] = useState(false);
  const [horaFinManual, setHoraFinManual] = useState('10:00');
  const [modalidad, setModalidad] = useState<ModalidadFormacion | ''>('');
  const [responsable, setResponsable] = useState('');
  const [ubicacion, setUbicacion] = useState('');
  const [capacidad, setCapacidad] = useState('');
  const [errors, setErrors] = useState<FormErrors>({});

  useEffect(() => {
    if (!open) return;
    if (sesion) {
      setNombre(sesion.nombre);
      setDescripcion(sesion.descripcion);
      setFecha(parseFechaCortaToISO(sesion.fecha));
      setHoraInicio(sesion.horaInicio);
      setDuracionHoras(2);
      // Modo manual para preservar el horario exacto de la sesión (no todos los horarios
      // caen en un preset de duración redonda).
      setHorarioManualMode(true);
      setHoraFinManual(sesion.horaFin);
      setModalidad(sesion.modalidad);
      setResponsable(TRAINERS_FORMACION.includes(sesion.responsable) ? sesion.responsable : '');
      setUbicacion(sesion.ubicacion === 'Por definir' ? '' : sesion.ubicacion);
      setCapacidad(sesion.participantesCapacidad ? String(sesion.participantesCapacidad) : '');
      setErrors({});
      return;
    }
    setNombre('');
    setDescripcion('');
    setFecha('');
    setHoraInicio('08:00');
    setDuracionHoras(2);
    setHorarioManualMode(false);
    setHoraFinManual('10:00');
    setModalidad('');
    setResponsable('');
    setUbicacion('');
    setCapacidad(formacion.personasCapacidad ? String(formacion.personasCapacidad) : '');
    setErrors({});
  }, [open, sesion, formacion.personasCapacidad]);

  const horaFinCalculada = horarioManualMode ? horaFinManual : addHoras(horaInicio, duracionHoras);
  const duracionMinCalculada = horarioManualMode
    ? Math.max(0, toMinutes(horaFinManual) - toMinutes(horaInicio))
    : duracionHoras * 60;

  const handleGuardar = async () => {
    const nextErrors: FormErrors = {};
    if (!nombre.trim()) nextErrors.nombre = 'El nombre es obligatorio.';
    if (!fecha) nextErrors.fecha = 'La fecha es obligatoria.';
    else if (esDomingo(fecha)) nextErrors.fecha = 'No se pueden crear sesiones en domingo — ese día no se muestra en el Calendario.';

    // Chequeo centralizado de conflictos con sesiones y permisos aprobados del trainer
    if (!nextErrors.fecha && responsable) {
      const conflicto = validarConflictoAgendaTrainer(
        responsable,
        fecha,
        horaInicio,
        horaFinCalculada,
        todosBloques,
        solicitudesPermiso,
        sesion?.id,
      );
      if (conflicto) {
        nextErrors.conflicto = conflicto.descripcion;
      }
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const bloqueData = {
      trainer: responsable || null,
      dia: fecha,
      horaInicio,
      horaFin: horaFinCalculada,
      empresa: formacion.nombre,
      sesion: nombre.trim(),
    };

    try {
      if (sesion) {
        // Bloque de calendario propio de esta sesión (si existe) — para actualizarlo en vez
        // de crear uno nuevo al editar.
        const bloquePropio = todosBloques.find((b) => b.sesionId === sesion.id);

        await updateSesion(sesion.id, {
          modalidad: modalidad || 'Presencial',
          nombre: nombre.trim(),
          descripcion: descripcion.trim(),
          fecha: formatFechaLarga(fecha),
          horaInicio,
          horaFin: horaFinCalculada,
          responsable: responsable || 'Sin asignar',
          participantesCapacidad: Number(capacidad) || 0,
          ubicacion: ubicacion.trim() || 'Por definir',
        });

        if (bloquePropio) {
          await updateBloque(bloquePropio.id, bloqueData);
        } else {
          // La sesión no tenía bloque (p. ej. creada antes de que esto existiera) — se crea ahora.
          await addBloques([{ ...bloqueData, sesionId: sesion.id }]);
        }

        toast.success('Sesión actualizada', { description: `${nombre.trim()} · ${formatFechaLarga(fecha)}` });
      } else {
        const sesionId = await addSesion({
          formacionId: formacion.id,
          estado: 'Programada',
          modalidad: modalidad || 'Presencial',
          nombre: nombre.trim(),
          descripcion: descripcion.trim(),
          fecha: formatFechaLarga(fecha),
          horaInicio,
          horaFin: horaFinCalculada,
          responsable: responsable || 'Sin asignar',
          participantesActuales: 0,
          participantesCapacidad: Number(capacidad) || 0,
          ubicacion: ubicacion.trim() || 'Por definir',
        });

        // Sin esto la sesión no aparece en el Calendario — ver ia_academy_calendario_bloques.
        await addBloques([{ ...bloqueData, sesionId }]);

        toast.success('Sesión creada', { description: `${nombre.trim()} · ${formatFechaLarga(fecha)}` });
      }

      onOpenChange(false);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error(sesion ? 'No se pudo actualizar la sesión' : 'No se pudo crear la sesión', { description: message });
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg min-w-0 max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{sesion ? 'Editar sesión' : 'Nueva sesión'}</DialogTitle>
          <DialogDescription>
            {sesion
              ? `Edita los datos de "${sesion.nombre}".`
              : `Programa una nueva sesión para "${formacion.nombre}".`}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4">
          <div className="space-y-1.5">
            <Label htmlFor="sesion-nombre">
              Nombre <span className="text-destructive">*</span>
            </Label>
            <Input
              id="sesion-nombre"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              placeholder="Nombre de la sesión"
              className={errors.nombre ? 'border-destructive focus-visible:ring-destructive' : undefined}
            />
            {errors.nombre && (
              <p className="flex items-center gap-1 text-xs text-destructive">
                <AlertCircle className="h-3 w-3" />
                {errors.nombre}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="sesion-descripcion">Descripción</Label>
            <Textarea
              id="sesion-descripcion"
              value={descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
              placeholder="Describe brevemente la sesión"
              rows={2}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="sesion-fecha">
              Fecha <span className="text-destructive">*</span>
            </Label>
            <Input
              id="sesion-fecha"
              type="date"
              value={fecha}
              onChange={(e) => {
                const v = e.target.value;
                setFecha(v);
                setErrors((prev) => ({
                  ...prev,
                  fecha: v && esDomingo(v) ? 'No se pueden crear sesiones en domingo — ese día no se muestra en el Calendario.' : undefined,
                }));
              }}
              className={errors.fecha ? 'border-destructive focus-visible:ring-destructive' : undefined}
            />
            {errors.fecha && (
              <p className="flex items-center gap-1 text-xs text-destructive">
                <AlertCircle className="h-3 w-3" />
                {errors.fecha}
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
                className="flex shrink-0 items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
              >
                <ListTree className="h-3.5 w-3.5" />
                {horarioManualMode ? 'Con duración' : 'Horario manual'}
              </button>
            </div>

            <div className="mt-3 flex flex-col gap-3">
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
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="sesion-tipo">Tipo de sesión</Label>
              <Select value={modalidad} onValueChange={(v) => setModalidad(v as ModalidadFormacion)}>
                <SelectTrigger id="sesion-tipo">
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
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="sesion-responsable">Responsable</Label>
              <Select value={responsable} onValueChange={setResponsable}>
                <SelectTrigger id="sesion-responsable">
                  <SelectValue placeholder="Seleccionar trainer" />
                </SelectTrigger>
                <SelectContent>
                  {TRAINERS_FORMACION.map((t) => (
                    <SelectItem key={t} value={t}>
                      {t}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="sesion-ubicacion">Ubicación</Label>
              <div className="relative">
                <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="sesion-ubicacion"
                  value={ubicacion}
                  onChange={(e) => setUbicacion(e.target.value)}
                  placeholder="Ubicación"
                  className="pl-9"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="sesion-capacidad">Capacidad</Label>
              <div className="relative">
                <Users className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="sesion-capacidad"
                  type="number"
                  min="0"
                  inputMode="numeric"
                  value={capacidad}
                  onChange={(e) => setCapacidad(e.target.value)}
                  placeholder="0"
                  className="pl-9"
                />
              </div>
            </div>
          </div>

          {errors.conflicto && (
            <p className="flex items-center gap-1.5 text-xs text-destructive">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              {errors.conflicto}
            </p>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            aria-label="Cancelar"
            title="Cancelar"
            className="flex h-10 w-10 items-center justify-center rounded-full border text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={handleGuardar}
            aria-label="Guardar sesión"
            title="Guardar sesión"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm transition-colors hover:bg-primary/90"
          >
            <Check className="h-4 w-4" />
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

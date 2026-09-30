import { useEffect, useState } from 'react';
import { AlertCircle, CalendarPlus } from 'lucide-react';
import { toast } from '@/lib/toast';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { CampoFormulario, FilaFormulario, FormularioDialogo, SeccionFormulario } from '@/components/shared/formulario/FormularioDialogo';
import { CONTROL, CONTROL_AREA, CONTROL_SELECT } from '@/components/shared/formulario/estilos';
import { InputFecha } from '@/components/shared/formulario/InputFecha';
import { TEXT_LIMITS } from '@/lib/validation';
import { SelectorHorario } from '../sesiones/SelectorHorario';
import { Formacion, ModalidadFormacion, MODALIDADES_FORMACION, TRAINERS_FORMACION, Sesion } from '../../data/formacionesData';
import { addSesion, updateSesion } from '../../data/sesionesStore';
import { addBloques, updateBloque, useBloquesCalendario } from '../../data/calendarioStore';
import { useSolicitudesPermiso } from '@/features/configuracion/data/permisosStore';
import {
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
  const [guardando, setGuardando] = useState(false);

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
    if (toMinutes(horaFinCalculada) <= toMinutes(horaInicio)) {
      setErrors({ conflicto: 'La hora de fin debe ser posterior a la de inicio.' });
      return;
    }

    const bloqueData = {
      trainer: responsable || null,
      dia: fecha,
      horaInicio,
      horaFin: horaFinCalculada,
      empresa: formacion.nombre,
      sesion: nombre.trim(),
    };

    setGuardando(true);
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
    } finally {
      setGuardando(false);
    }
  };

  return (
    <FormularioDialogo
      open={open}
      onOpenChange={onOpenChange}
      icon={CalendarPlus}
      titulo={sesion ? 'Editar sesión' : 'Nueva sesión'}
      descripcion={sesion ? `Edita los datos de "${sesion.nombre}".` : `Programa una sesión para "${formacion.nombre}". Quedará también en el Calendario.`}
      onSubmit={(e) => {
        e.preventDefault();
        handleGuardar();
      }}
      textoEnviar={sesion ? 'Guardar cambios' : 'Crear sesión'}
      textoEnviando={sesion ? 'Guardando…' : 'Creando…'}
      enviando={guardando}
    >
      <SeccionFormulario titulo="La sesión">
        <CampoFormulario id="sesion-nombre" label="Nombre" requerido error={errors.nombre}>
          <Input
            id="sesion-nombre"
            autoFocus={!sesion}
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            placeholder="Ej: Sesión 3 · Prompting avanzado"
            maxLength={TEXT_LIMITS.titulo}
            aria-invalid={!!errors.nombre}
            className={CONTROL}
          />
        </CampoFormulario>
        <CampoFormulario id="sesion-descripcion" label="Descripción">
          <Textarea
            id="sesion-descripcion"
            value={descripcion}
            onChange={(e) => setDescripcion(e.target.value)}
            placeholder="Qué se verá en esta sesión…"
            maxLength={TEXT_LIMITS.comentarioLargo}
            className={cn(CONTROL_AREA, 'min-h-[72px]')}
          />
        </CampoFormulario>
      </SeccionFormulario>

      <SeccionFormulario titulo="Cuándo">
        <CampoFormulario id="sesion-fecha" label="Fecha" requerido error={errors.fecha} ayuda="De lunes a sábado.">
          <InputFecha
            id="sesion-fecha"
            value={fecha}
            onChange={(e) => {
              const v = e.target.value;
              setFecha(v);
              setErrors((prev) => ({
                ...prev,
                fecha: v && esDomingo(v) ? 'No se pueden crear sesiones en domingo — ese día no se muestra en el Calendario.' : undefined,
              }));
            }}
            aria-invalid={!!errors.fecha}
            className="sm:max-w-[50%]"
          />
        </CampoFormulario>
        <SelectorHorario
          idBase="sesion"
          horaInicio={horaInicio}
          onHoraInicio={setHoraInicio}
          duracionHoras={duracionHoras}
          onDuracionHoras={setDuracionHoras}
          manual={horarioManualMode}
          onManual={setHorarioManualMode}
          horaFinManual={horaFinManual}
          onHoraFinManual={setHoraFinManual}
          horaFin={horaFinCalculada}
        />
      </SeccionFormulario>

      <SeccionFormulario titulo="Dónde y con quién">
        <FilaFormulario>
          <CampoFormulario id="sesion-tipo" label="Tipo de sesión" ayuda={modalidad ? undefined : 'Si no eliges, queda Presencial.'}>
            <Select value={modalidad} onValueChange={(v) => setModalidad(v as ModalidadFormacion)}>
              <SelectTrigger id="sesion-tipo" className={CONTROL_SELECT}>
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
          <CampoFormulario id="sesion-responsable" label="Trainer responsable">
            <Select value={responsable} onValueChange={setResponsable}>
              <SelectTrigger id="sesion-responsable" aria-invalid={!!errors.conflicto} className={CONTROL_SELECT}>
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
          </CampoFormulario>
        </FilaFormulario>
        <FilaFormulario>
          <CampoFormulario id="sesion-ubicacion" label="Ubicación">
            <Input
              id="sesion-ubicacion"
              value={ubicacion}
              onChange={(e) => setUbicacion(e.target.value)}
              placeholder="Ej: Sala 2 o enlace de Meet"
              maxLength={TEXT_LIMITS.titulo}
              className={CONTROL}
            />
          </CampoFormulario>
          <CampoFormulario id="sesion-capacidad" label="Capacidad" ayuda="Número máximo de participantes.">
            <Input
              id="sesion-capacidad"
              type="number"
              min="0"
              inputMode="numeric"
              value={capacidad}
              onChange={(e) => setCapacidad(e.target.value)}
              placeholder="0"
              className={cn(CONTROL, 'tabular-nums')}
            />
          </CampoFormulario>
        </FilaFormulario>

        {errors.conflicto && (
          <p role="alert" className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-3.5 py-2.5 text-sm text-destructive animate-in fade-in-0 slide-in-from-top-1">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            {errors.conflicto}
          </p>
        )}
      </SeccionFormulario>
    </FormularioDialogo>
  );
}

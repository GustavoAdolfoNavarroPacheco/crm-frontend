import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { CalendarRange } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { CampoFormulario, FilaFormulario, FormularioDialogo } from '@/components/shared/formulario/FormularioDialogo';
import { CONTROL, CONTROL_AREA, CONTROL_SELECT } from '@/components/shared/formulario/estilos';
import { InputFecha } from '@/components/shared/formulario/InputFecha';
import { toast } from '@/lib/toast';
import { TEXT_LIMITS } from '@/lib/validation';
import { actualizarActividad, crearActividad } from '../data/actividadesStore';
import type { ActividadRedCampus, ProyectoRedCampus } from '../data/redCampusData';
import { usePermisosRedCampus } from '../hooks/usePermisosRedCampus';
import { useUsuariosRedCampus } from '../hooks/useUsuariosRedCampus';
import { fechasActividadValidas } from '../reglas/actividades';
import { MOTIVO_MINIMO_CARACTERES, motivoValido } from '../reglas/etapas';

interface ActividadDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** El proyecto o convenio al que pertenece la actividad. */
  proyecto: Pick<ProyectoRedCampus, 'id' | 'nombre' | 'aliadoId' | 'responsable' | 'visiblePara'>;
  /** Con actividad se edita; sin ella se crea. */
  actividad?: ActividadRedCampus | null;
}

const SIN_VALOR = 'none';

export function ActividadDialog({ open, onOpenChange, proyecto, actividad }: ActividadDialogProps) {
  const { email, puedeReasignar } = usePermisosRedCampus();
  const personas = useUsuariosRedCampus();
  const editando = !!actividad;

  const [nombre, setNombre] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [fechaInicio, setFechaInicio] = useState('');
  const [fechaFin, setFechaFin] = useState('');
  const [responsable, setResponsable] = useState('');
  const [motivo, setMotivo] = useState('');
  const [intentado, setIntentado] = useState(false);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    if (!open) return;
    setNombre(actividad?.nombre ?? '');
    setDescripcion(actividad?.descripcion ?? '');
    setFechaInicio(actividad?.fechaInicio ?? '');
    setFechaFin(actividad?.fechaFin ?? '');
    setResponsable(actividad?.responsable ?? '');
    setMotivo('');
    setIntentado(false);
  }, [open, actividad]);

  const opcionesResponsable = useMemo(() => {
    const lista = [...personas];
    for (const correo of [actividad?.responsable ?? '', proyecto.responsable]) {
      if (correo && !lista.some((p) => p.email === correo)) lista.push({ email: correo, nombre: correo });
    }
    return lista;
  }, [personas, actividad, proyecto.responsable]);

  const reasigna = editando && !!actividad && !!responsable && responsable !== actividad.responsable;
  const reprograma = editando && !!actividad && !!fechaFin && fechaFin !== actividad.fechaFin;
  const pideMotivo = reasigna || reprograma;
  const errores = {
    nombre: intentado && !nombre.trim() && 'Este campo es obligatorio.',
    fechaFin: intentado && !fechaFin && 'Indica la fecha de fin.',
    fechas: intentado && !!fechaFin && !fechasActividadValidas(fechaInicio || undefined, fechaFin) && 'El fin no puede ser anterior al inicio.',
    motivo: intentado && pideMotivo && !motivoValido(motivo)
      && `Escribe el motivo (mínimo ${MOTIVO_MINIMO_CARACTERES} caracteres): ${reasigna ? 'la reasignación' : 'el cambio de fecha'} queda en el historial.`,
  };

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    setIntentado(true);
    if (!nombre.trim() || !fechaFin || !fechasActividadValidas(fechaInicio || undefined, fechaFin) || (pideMotivo && !motivoValido(motivo))) {
      toast.error('Revisa los campos marcados.');
      return;
    }
    setEnviando(true);
    try {
      if (actividad) {
        await actualizarActividad(
          actividad,
          {
            nombre, descripcion, fechaInicio, fechaFin,
            // Solo quien puede reasignar manda el responsable: el Gestor no lo cambia (reglas).
            ...(puedeReasignar && responsable ? { responsable } : {}),
          },
          email,
          { motivo: pideMotivo ? motivo : undefined, visibleProyecto: proyecto.visiblePara },
        );
        toast.success('Actividad actualizada');
      } else {
        await crearActividad(proyecto, { nombre, descripcion, fechaInicio: fechaInicio || undefined, fechaFin, responsable: responsable || undefined }, email);
        toast.success('Actividad agregada', { description: `Termina el ${fechaFin}.` });
      }
      onOpenChange(false);
    } catch (err) {
      console.error('Error al guardar la actividad:', err);
      toast.error('No se pudo guardar la actividad', { description: err instanceof Error ? err.message : 'Error desconocido' });
    } finally {
      setEnviando(false);
    }
  };

  return (
    <FormularioDialogo
      open={open}
      onOpenChange={onOpenChange}
      icon={CalendarRange}
      titulo={editando ? 'Editar actividad' : 'Nueva actividad'}
      descripcion={`Cronograma de ${proyecto.nombre}.`}
      onSubmit={enviar}
      textoEnviar={editando ? 'Guardar cambios' : 'Agregar actividad'}
      enviando={enviando}
    >
      <CampoFormulario id="ac-nombre" label="Actividad" requerido error={errores.nombre || undefined}>
        <Input id="ac-nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={TEXT_LIMITS.titulo} aria-invalid={!!errores.nombre} className={CONTROL} />
      </CampoFormulario>
      <FilaFormulario>
        <CampoFormulario id="ac-inicio" label="Inicio">
          <InputFecha id="ac-inicio" value={fechaInicio} onChange={(e) => setFechaInicio(e.target.value)} />
        </CampoFormulario>
        <CampoFormulario id="ac-fin" label="Fin" requerido error={errores.fechaFin || errores.fechas || undefined}>
          <InputFecha id="ac-fin" value={fechaFin} onChange={(e) => setFechaFin(e.target.value)} aria-invalid={!!(errores.fechaFin || errores.fechas)} />
        </CampoFormulario>
      </FilaFormulario>
      {(!editando || puedeReasignar) && (
        <CampoFormulario id="ac-responsable" label="Responsable" ayuda={!editando ? 'Si no eliges, el del proyecto.' : undefined}>
          <Select value={responsable || SIN_VALOR} onValueChange={(v) => setResponsable(v === SIN_VALOR ? '' : v)}>
            <SelectTrigger id="ac-responsable" className={CONTROL_SELECT}><SelectValue placeholder="Responsable del proyecto" /></SelectTrigger>
            <SelectContent>
              <SelectItem value={SIN_VALOR}>{editando ? 'Sin cambio' : 'El del proyecto'}</SelectItem>
              {opcionesResponsable.map((p) => <SelectItem key={p.email} value={p.email}>{p.nombre}</SelectItem>)}
            </SelectContent>
          </Select>
        </CampoFormulario>
      )}
      <CampoFormulario id="ac-descripcion" label="Descripción">
        <Textarea id="ac-descripcion" value={descripcion} onChange={(e) => setDescripcion(e.target.value)} rows={3} maxLength={TEXT_LIMITS.comentarioLargo} className={CONTROL_AREA} />
      </CampoFormulario>
      {pideMotivo && (
        <CampoFormulario id="ac-motivo" label={reasigna ? 'Motivo de la reasignación' : 'Motivo del cambio de fecha'} requerido error={errores.motivo || undefined} ayuda="Queda en el historial con tu nombre y la fecha.">
          <Textarea id="ac-motivo" value={motivo} onChange={(e) => setMotivo(e.target.value)} rows={2} maxLength={500} aria-invalid={!!errores.motivo} className={CONTROL_AREA} />
        </CampoFormulario>
      )}
    </FormularioDialogo>
  );
}

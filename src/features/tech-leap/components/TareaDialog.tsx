import { useEffect, useMemo, useState } from 'react';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ListTodo, Link2, Trash2 } from 'lucide-react';
import { toast } from '@/lib/toast';
import { useAuth } from '@/contexts/AuthContext';
import { useData } from '@/contexts/DataContext';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { CampoFormulario, ChipOpcion, FilaFormulario, FormularioDialogo, SeccionFormulario, SelectorSegmentado } from '@/components/shared/formulario/FormularioDialogo';
import { CONTROL, CONTROL_AREA, CONTROL_SELECT } from '@/components/shared/formulario/estilos';
import { InputFecha } from '@/components/shared/formulario/InputFecha';
import { cn } from '@/lib/utils';
import { TEXT_LIMITS, dateInputMaxYearsFromNow } from '@/lib/validation';
import {
  TareaTechLeap,
  EntidadTareaTechLeap,
  PrioridadTareaTechLeap,
  PRIORIDADES_TAREA_TECH_LEAP,
  EstadoTareaTechLeap,
  ESTADOS_TAREA_TECH_LEAP,
} from '../data/tareasTechLeapData';
import { crearTareaTechLeap, actualizarTareaTechLeap, eliminarTareaTechLeap } from '../data/tareasTechLeapStore';
import { useOportunidadesTechLeap } from '../data/oportunidadesStore';
import { useVacantesTechLeap } from '../data/vacantesStore';
import { useCandidatosTechLeap } from '../data/candidatosStore';
import { useVinculacionesTechLeap } from '../data/vinculacionesStore';

interface EntidadFija {
  tipo: EntidadTareaTechLeap;
  id: string;
  nombre: string;
}

interface TareaDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Si se pasa, el diálogo edita esta tarea en vez de crear una nueva. */
  tarea?: TareaTechLeap | null;
  /** Si se pasa (y no hay `tarea`), la entidad relacionada queda fija — flujo contextual desde
   * la ficha de una Oportunidad/Vacante/Candidato/Vinculación. */
  entidadFija?: EntidadFija;
}

/** Atajos de fecha de vencimiento: la mayoría de las tareas vencen hoy, mañana o en una semana. */
const ATAJOS_FECHA = [
  { etiqueta: 'Hoy', dias: 0 },
  { etiqueta: 'Mañana', dias: 1 },
  { etiqueta: 'En una semana', dias: 7 },
];

function fechaEnDias(dias: number): string {
  const d = new Date();
  d.setDate(d.getDate() + dias);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const ENTIDADES_TAREA: EntidadTareaTechLeap[] = ['General', 'Oportunidad', 'Vacante', 'Candidato', 'Vinculacion'];
const ENTIDAD_TAREA_LABEL: Record<EntidadTareaTechLeap, string> = {
  General: 'General (sin vincular)',
  Oportunidad: 'Oportunidad',
  Vacante: 'Vacante',
  Candidato: 'Candidato',
  Vinculacion: 'Vinculación',
};

/** Crea/edita una Tarea de Tech Leap — a diferencia del panel de Actividades, permite asignar
 * la tarea a CUALQUIER persona con acceso al área (no solo a quien la crea), y vincularla
 * opcionalmente a una Oportunidad, Vacante, Candidato o Vinculación existente. */
export function TareaDialog({ open, onOpenChange, tarea, entidadFija }: TareaDialogProps) {
  const { currentUser } = useAuth();
  const { allowedUsers } = useData();
  const isEdit = !!tarea;

  // Solo se puede asignar a quien realmente puede ver/trabajar el módulo — mismo criterio que
  // canAccessModule() en permissions.ts para los módulos propios de Tech Leap.
  const asignables = useMemo(
    () => allowedUsers.filter((u) => u.roles.includes('tech-leap') || u.roles.some((r) => ['dev', 'ceo', 'coordinador-operaciones'].includes(r))),
    [allowedUsers],
  );

  const oportunidades = useOportunidadesTechLeap();
  const vacantes = useVacantesTechLeap();
  const candidatos = useCandidatosTechLeap();
  const vinculaciones = useVinculacionesTechLeap();

  const [titulo, setTitulo] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [prioridad, setPrioridad] = useState<PrioridadTareaTechLeap>('Media');
  const [estado, setEstado] = useState<EstadoTareaTechLeap>('Pendiente');
  const [fechaVencimiento, setFechaVencimiento] = useState('');
  const [responsable, setResponsable] = useState('');
  const [entidadTipo, setEntidadTipo] = useState<EntidadTareaTechLeap>(entidadFija?.tipo ?? 'General');
  const [entidadId, setEntidadId] = useState<string>(entidadFija?.id ?? '');
  const [guardando, setGuardando] = useState(false);
  const [eliminarOpen, setEliminarOpen] = useState(false);
  // Errores de "obligatorio" solo tras el primer intento de guardar (ver CrearOportunidadTechLeapDialog).
  const [intentado, setIntentado] = useState(false);

  useEffect(() => {
    if (!open) return;
    setIntentado(false);
    if (tarea) {
      setTitulo(tarea.titulo);
      setDescripcion(tarea.descripcion || '');
      setPrioridad(tarea.prioridad);
      setEstado(tarea.estado);
      setFechaVencimiento(tarea.fechaVencimiento);
      setResponsable(tarea.responsable);
      setEntidadTipo(tarea.entidadTipo);
      setEntidadId(tarea.entidadId || '');
    } else {
      setTitulo('');
      setDescripcion('');
      setPrioridad('Media');
      setEstado('Pendiente');
      setFechaVencimiento('');
      setResponsable(currentUser?.email || '');
      setEntidadTipo(entidadFija?.tipo ?? 'General');
      setEntidadId(entidadFija?.id ?? '');
    }
  }, [open, tarea, entidadFija, currentUser]);

  const opcionesEntidad = useMemo(() => {
    switch (entidadTipo) {
      case 'Oportunidad': return oportunidades.map((o) => ({ id: o.id, nombre: o.nombre }));
      case 'Vacante': return vacantes.map((v) => ({ id: v.id, nombre: v.titulo }));
      case 'Candidato': return candidatos.map((c) => ({ id: c.id, nombre: c.nombreCompleto }));
      case 'Vinculacion': return vinculaciones.map((v) => ({ id: v.id, nombre: v.candidatoNombre }));
      default: return [];
    }
  }, [entidadTipo, oportunidades, vacantes, candidatos, vinculaciones]);

  const obligatorio = (vacio: boolean) => intentado && vacio && 'Este campo es obligatorio.';
  const errores = {
    titulo: obligatorio(!titulo.trim()),
    fecha: obligatorio(!fechaVencimiento),
    responsable: obligatorio(!responsable),
    registro: intentado && entidadTipo !== 'General' && !entidadId && 'Selecciona el registro o cambia a "General".',
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIntentado(true);
    if (!titulo.trim() || !fechaVencimiento || !responsable) {
      toast.error('Completa título, fecha de vencimiento y responsable.');
      return;
    }
    if (entidadTipo !== 'General' && !entidadId) {
      toast.error('Selecciona a qué registro pertenece esta tarea, o cambia a "General".');
      return;
    }

    setGuardando(true);
    try {
      const entidadNombre = entidadTipo === 'General' ? undefined : opcionesEntidad.find((o) => o.id === entidadId)?.nombre;
      if (isEdit && tarea) {
        await actualizarTareaTechLeap(tarea.id, {
          titulo: titulo.trim(),
          descripcion: descripcion.trim() || undefined,
          prioridad,
          estado,
          fechaVencimiento,
          fechaCompletada: estado === 'Completada' ? (tarea.fechaCompletada || new Date().toISOString()) : undefined,
          responsable,
          entidadTipo,
          entidadId: entidadTipo === 'General' ? undefined : entidadId,
          entidadNombre,
        });
        toast.success('Tarea actualizada');
      } else {
        await crearTareaTechLeap({
          titulo: titulo.trim(),
          descripcion: descripcion.trim() || undefined,
          prioridad,
          fechaVencimiento,
          responsable,
          creadoPor: currentUser?.email || 'Sistema',
          entidadTipo,
          entidadId: entidadTipo === 'General' ? undefined : entidadId,
          entidadNombre,
        });
        toast.success('Tarea creada');
      }
      onOpenChange(false);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('Error al guardar la tarea', { description: message });
    } finally {
      setGuardando(false);
    }
  };

  const confirmEliminar = async () => {
    if (!tarea) return;
    try {
      await eliminarTareaTechLeap(tarea.id);
      toast.success('Tarea eliminada');
      onOpenChange(false);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('Error al eliminar la tarea', { description: message });
      throw err;
    }
  };

  return (
    <FormularioDialogo
      open={open}
      onOpenChange={onOpenChange}
      icon={ListTodo}
      titulo={isEdit ? 'Editar tarea' : 'Nueva tarea'}
      descripcion={isEdit ? undefined : 'Asigna un pendiente a alguien del equipo, con fecha límite y prioridad.'}
      tamano="sm"
      onSubmit={handleSubmit}
      textoEnviar={isEdit ? 'Guardar cambios' : 'Crear tarea'}
      textoEnviando={isEdit ? 'Guardando…' : 'Creando…'}
      enviando={guardando}
      accionesEncabezado={
        isEdit ? (
          <button
            type="button"
            onClick={() => setEliminarOpen(true)}
            aria-label="Eliminar tarea"
            title="Eliminar tarea"
            className="flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground outline-none transition-colors hover:bg-destructive/10 hover:text-destructive focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        ) : undefined
      }
      extra={
        <ConfirmDialog
          open={eliminarOpen}
          onOpenChange={(o) => { if (!o) setEliminarOpen(false); }}
          title="Eliminar tarea"
          description={`¿Estás seguro de eliminar la tarea "${tarea?.titulo}"? Esta acción no se puede deshacer.`}
          confirmLabel="Eliminar"
          onConfirm={confirmEliminar}
        />
      }
    >
      <SeccionFormulario titulo="La tarea">
        <CampoFormulario id="tarea-titulo" label="Título" requerido error={errores.titulo}>
          <Input
            id="tarea-titulo"
            autoFocus={!isEdit}
            value={titulo}
            onChange={(e) => setTitulo(e.target.value)}
            placeholder="Ej: Enviar cotización a Empresa X"
            maxLength={TEXT_LIMITS.titulo}
            aria-invalid={!!errores.titulo}
            className={CONTROL}
          />
        </CampoFormulario>
        <CampoFormulario id="tarea-descripcion" label="Descripción">
          <Textarea
            id="tarea-descripcion"
            value={descripcion}
            onChange={(e) => setDescripcion(e.target.value)}
            placeholder="Detalle de lo que hay que hacer…"
            maxLength={TEXT_LIMITS.comentarioLargo}
            className={CONTROL_AREA}
          />
        </CampoFormulario>
        <CampoFormulario id="tarea-prioridad" label="Prioridad">
          <SelectorSegmentado<PrioridadTareaTechLeap>
            id="tarea-prioridad"
            etiqueta="Prioridad"
            opciones={PRIORIDADES_TAREA_TECH_LEAP}
            valor={prioridad}
            onChange={setPrioridad}
          />
        </CampoFormulario>
      </SeccionFormulario>

      <SeccionFormulario titulo="Asignación">
        <FilaFormulario>
          <CampoFormulario id="tarea-responsable" label="Asignar a" requerido error={errores.responsable}>
            <Select value={responsable} onValueChange={setResponsable}>
              <SelectTrigger id="tarea-responsable" aria-invalid={!!errores.responsable} className={CONTROL_SELECT}>
                <SelectValue placeholder="Selecciona responsable" />
              </SelectTrigger>
              <SelectContent>
                {asignables.map((u) => <SelectItem key={u.id} value={u.email}>{u.nombre || u.email}</SelectItem>)}
              </SelectContent>
            </Select>
          </CampoFormulario>
          <CampoFormulario id="tarea-fecha" label="Vence el" requerido error={errores.fecha}>
            <InputFecha
              id="tarea-fecha"
              value={fechaVencimiento}
              onChange={(e) => setFechaVencimiento(e.target.value)}
              max={dateInputMaxYearsFromNow(3)}
              aria-invalid={!!errores.fecha}
            />
          </CampoFormulario>
        </FilaFormulario>
        <div className="-mt-1 flex flex-wrap gap-1.5" aria-label="Atajos de fecha de vencimiento">
          {ATAJOS_FECHA.map((a) => {
            const valor = fechaEnDias(a.dias);
            return (
              <ChipOpcion key={a.etiqueta} activo={fechaVencimiento === valor} onClick={() => setFechaVencimiento(valor)}>
                {a.etiqueta}
              </ChipOpcion>
            );
          })}
        </div>
        {isEdit && (
          <CampoFormulario id="tarea-estado" label="Estado">
            <SelectorSegmentado<EstadoTareaTechLeap>
              id="tarea-estado"
              etiqueta="Estado"
              opciones={ESTADOS_TAREA_TECH_LEAP}
              valor={estado}
              onChange={setEstado}
            />
          </CampoFormulario>
        )}
      </SeccionFormulario>

      <SeccionFormulario titulo="Relacionada con">
        {entidadFija ? (
          <div className="flex items-center gap-2.5 rounded-lg border border-border bg-muted/30 px-3 py-2.5 text-sm">
            <Link2 className="h-4 w-4 shrink-0 text-primary" />
            <span className="min-w-0 truncate">
              <span className="font-medium text-foreground">{entidadFija.nombre}</span>
              <span className="text-muted-foreground"> · {ENTIDAD_TAREA_LABEL[entidadFija.tipo]}</span>
            </span>
          </div>
        ) : (
          <FilaFormulario>
            <CampoFormulario id="tarea-entidad" label="Tipo de registro">
              <Select value={entidadTipo} onValueChange={(v) => { setEntidadTipo(v as EntidadTareaTechLeap); setEntidadId(''); }}>
                <SelectTrigger id="tarea-entidad" className={CONTROL_SELECT}><SelectValue /></SelectTrigger>
                <SelectContent>{ENTIDADES_TAREA.map((e) => <SelectItem key={e} value={e}>{ENTIDAD_TAREA_LABEL[e]}</SelectItem>)}</SelectContent>
              </Select>
            </CampoFormulario>
            {entidadTipo !== 'General' && (
              <CampoFormulario id="tarea-registro" label={ENTIDAD_TAREA_LABEL[entidadTipo]} requerido error={errores.registro}>
                <Select value={entidadId} onValueChange={setEntidadId}>
                  <SelectTrigger id="tarea-registro" aria-invalid={!!errores.registro} className={CONTROL_SELECT}>
                    <SelectValue placeholder="Selecciona…" />
                  </SelectTrigger>
                  <SelectContent>
                    {opcionesEntidad.length === 0 ? (
                      <div className="px-3 py-2 text-sm text-muted-foreground">No hay registros disponibles.</div>
                    ) : (
                      opcionesEntidad.map((o) => <SelectItem key={o.id} value={o.id}>{o.nombre}</SelectItem>)
                    )}
                  </SelectContent>
                </Select>
              </CampoFormulario>
            )}
          </FilaFormulario>
        )}
      </SeccionFormulario>
    </FormularioDialogo>
  );
}

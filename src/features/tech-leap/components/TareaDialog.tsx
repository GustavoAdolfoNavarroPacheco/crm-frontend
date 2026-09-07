import { useEffect, useMemo, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { useData } from '@/contexts/DataContext';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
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

  useEffect(() => {
    if (!open) return;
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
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
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center justify-between gap-2">
            <DialogTitle className="text-lg font-bold text-foreground">{isEdit ? 'Editar Tarea' : 'Nueva Tarea'}</DialogTitle>
            {isEdit && (
              <button type="button" onClick={() => setEliminarOpen(true)} className="text-muted-foreground hover:text-destructive transition-colors" title="Eliminar tarea">
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </div>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3 mt-1">
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">Título *</Label>
            <Input required value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder="Ej: Enviar cotización a Empresa X" maxLength={TEXT_LIMITS.titulo} className="h-9 text-xs md:text-xs" />
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">Descripción</Label>
            <Textarea value={descripcion} onChange={(e) => setDescripcion(e.target.value)} placeholder="Detalle de lo que hay que hacer..." maxLength={TEXT_LIMITS.comentarioLargo} className="text-xs min-h-[70px]" />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Prioridad</Label>
              <Select value={prioridad} onValueChange={(v) => setPrioridad(v as PrioridadTareaTechLeap)}>
                <SelectTrigger className="h-9 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>{PRIORIDADES_TAREA_TECH_LEAP.map((p) => <SelectItem key={p} value={p} className="text-xs">{p}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Fecha de vencimiento *</Label>
              <Input required type="date" value={fechaVencimiento} onChange={(e) => setFechaVencimiento(e.target.value)} max={dateInputMaxYearsFromNow(3)} className="h-9 text-xs md:text-xs" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Asignar a *</Label>
              <Select value={responsable} onValueChange={setResponsable}>
                <SelectTrigger className="h-9 text-xs"><SelectValue placeholder="Selecciona responsable" /></SelectTrigger>
                <SelectContent>
                  {asignables.map((u) => <SelectItem key={u.id} value={u.email} className="text-xs">{u.nombre || u.email}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            {isEdit && (
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Estado</Label>
                <Select value={estado} onValueChange={(v) => setEstado(v as EstadoTareaTechLeap)}>
                  <SelectTrigger className="h-9 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>{ESTADOS_TAREA_TECH_LEAP.map((e) => <SelectItem key={e} value={e} className="text-xs">{e}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            )}
          </div>

          {!entidadFija && (
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Relacionada con</Label>
                <Select value={entidadTipo} onValueChange={(v) => { setEntidadTipo(v as EntidadTareaTechLeap); setEntidadId(''); }}>
                  <SelectTrigger className="h-9 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>{ENTIDADES_TAREA.map((e) => <SelectItem key={e} value={e} className="text-xs">{ENTIDAD_TAREA_LABEL[e]}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              {entidadTipo !== 'General' && (
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Registro *</Label>
                  <Select value={entidadId} onValueChange={setEntidadId}>
                    <SelectTrigger className="h-9 text-xs"><SelectValue placeholder="Selecciona..." /></SelectTrigger>
                    <SelectContent>
                      {opcionesEntidad.length === 0 ? (
                        <div className="px-3 py-2 text-xs text-muted-foreground">No hay registros disponibles.</div>
                      ) : (
                        opcionesEntidad.map((o) => <SelectItem key={o.id} value={o.id} className="text-xs">{o.nombre}</SelectItem>)
                      )}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>
          )}
          {entidadFija && (
            <div className="rounded-md border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
              Vinculada a: <span className="font-semibold text-foreground">{entidadFija.nombre}</span> ({ENTIDAD_TAREA_LABEL[entidadFija.tipo]})
            </div>
          )}

          <DialogFooter className="mt-2 gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button type="submit" size="sm" disabled={guardando}>{guardando ? 'Guardando...' : isEdit ? 'Guardar Cambios' : 'Crear Tarea'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>

      <ConfirmDialog
        open={eliminarOpen}
        onOpenChange={(o) => { if (!o) setEliminarOpen(false); }}
        title="Eliminar tarea"
        description={`¿Estás seguro de eliminar la tarea "${tarea?.titulo}"? Esta acción no se puede deshacer.`}
        confirmLabel="Eliminar"
        onConfirm={confirmEliminar}
      />
    </Dialog>
  );
}

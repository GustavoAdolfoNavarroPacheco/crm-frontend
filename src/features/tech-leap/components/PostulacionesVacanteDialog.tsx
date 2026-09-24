import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { InputFecha } from '@/components/shared/formulario/InputFecha';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Plus, Trash2, Pencil, UserRound, UserCheck, CalendarClock } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { TEXT_LIMITS } from '@/lib/validation';
import { useAuth } from '@/contexts/AuthContext';
import { Vacante } from '../data/vacantesData';
import { Postulacion, EstadoPostulacion, ESTADOS_POSTULACION, ESTADO_POSTULACION_STYLES, ESTADOS_POSTULACION_CON_AGENDA } from '../data/postulacionesData';
import { horaLegible } from '../data/alertasTechLeapData';
import { fechaSoloDiaALocal } from '../data/fechaUtils';
import { usePostulacionesTechLeap, crearPostulacionTechLeap, cambiarEstadoPostulacionTechLeap, eliminarPostulacionTechLeap, actualizarAgendaPostulacionTechLeap } from '../data/postulacionesStore';
import { useCandidatosTechLeap } from '../data/candidatosStore';
import { useVinculacionesTechLeap, crearVinculacionTechLeap } from '../data/vinculacionesStore';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';

interface PostulacionesVacanteDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  vacante: Vacante | null;
}

export function PostulacionesVacanteDialog({ open, onOpenChange, vacante }: PostulacionesVacanteDialogProps) {
  const navigate = useNavigate();
  const { currentUser } = useAuth();
  const candidatos = useCandidatosTechLeap();
  const postulaciones = usePostulacionesTechLeap();
  const vinculaciones = useVinculacionesTechLeap();

  const [candidatoIdNuevo, setCandidatoIdNuevo] = useState('');
  const [agregando, setAgregando] = useState(false);
  const [iniciandoVinculacionId, setIniciandoVinculacionId] = useState<string | null>(null);

  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [nuevoEstado, setNuevoEstado] = useState<EstadoPostulacion>('Identificado');
  const [motivo, setMotivo] = useState('');
  const [fechaEntrevista, setFechaEntrevista] = useState('');
  const [horaEntrevista, setHoraEntrevista] = useState('');
  const [intentado, setIntentado] = useState(false);
  const [guardandoEstado, setGuardandoEstado] = useState(false);

  const [eliminarTarget, setEliminarTarget] = useState<Postulacion | null>(null);
  const [eliminarOpen, setEliminarOpen] = useState(false);

  const postulacionesDeEstaVacante = useMemo(
    () => (vacante ? postulaciones.filter((p) => p.vacanteId === vacante.id) : []),
    [postulaciones, vacante],
  );

  const candidatosDisponibles = useMemo(() => {
    const yaPostuladoIds = new Set(postulacionesDeEstaVacante.map((p) => p.candidatoId));
    return candidatos.filter((c) => !yaPostuladoIds.has(c.id));
  }, [candidatos, postulacionesDeEstaVacante]);

  if (!vacante) return null;

  const handleAgregarCandidato = async () => {
    const candidato = candidatos.find((c) => c.id === candidatoIdNuevo);
    if (!candidato) {
      toast.error('Selecciona un candidato del banco de talento.');
      return;
    }

    setAgregando(true);
    try {
      await crearPostulacionTechLeap({
        candidatoId: candidato.id,
        candidatoNombre: candidato.nombreCompleto,
        candidatoDocumento: candidato.documento,
        vacanteId: vacante.id,
        vacanteTitulo: vacante.titulo,
        empresaNombre: vacante.empresaNombre,
      }, currentUser?.email || 'Sistema');
      toast.success('Candidato postulado a la vacante');
      setCandidatoIdNuevo('');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('Error al postular al candidato', { description: message });
    } finally {
      setAgregando(false);
    }
  };

  const handleAbrirCambioEstado = (postulacion: Postulacion) => {
    setEditandoId(postulacion.id);
    setNuevoEstado(postulacion.estado);
    setMotivo('');
    setFechaEntrevista(postulacion.fechaEntrevista || '');
    setHoraEntrevista(postulacion.horaEntrevista || '');
    setIntentado(false);
  };

  const requiereAgenda = ESTADOS_POSTULACION_CON_AGENDA.has(nuevoEstado);

  const handleGuardarEstado = async (postulacion: Postulacion) => {
    setIntentado(true);
    // La fecha es obligatoria en entrevista/prueba: sin ella no hay recordatorio previo.
    if (requiereAgenda && !fechaEntrevista) return;
    const agenda = requiereAgenda ? { fecha: fechaEntrevista, hora: horaEntrevista || undefined } : undefined;
    setGuardandoEstado(true);
    try {
      if (nuevoEstado === postulacion.estado && agenda) {
        await actualizarAgendaPostulacionTechLeap(postulacion, agenda);
        toast.success(`${nuevoEstado === 'En prueba técnica' ? 'Prueba técnica' : 'Entrevista'} agendada`);
      } else {
        await cambiarEstadoPostulacionTechLeap(postulacion, nuevoEstado, currentUser?.email || 'Sistema', motivo, agenda);
        toast.success('Estado de la postulación actualizado');
      }
      setEditandoId(null);
      setMotivo('');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('Error al cambiar el estado', { description: message });
    } finally {
      setGuardandoEstado(false);
    }
  };

  const handleIniciarVinculacion = async (postulacion: Postulacion) => {
    setIniciandoVinculacionId(postulacion.id);
    try {
      await crearVinculacionTechLeap(
        {
          empresaId: vacante.empresaId,
          empresaNombre: vacante.empresaNombre,
          oportunidadId: vacante.oportunidadId,
          vacanteId: vacante.id,
          vacanteTitulo: vacante.titulo,
          postulacionId: postulacion.id,
          candidatoId: postulacion.candidatoId,
          candidatoNombre: postulacion.candidatoNombre,
          candidatoDocumento: postulacion.candidatoDocumento,
          modalidad: vacante.tipoVinculacion,
        },
        currentUser?.email || 'Sistema',
      );
      toast.success('Proceso de vinculación iniciado');
      navigate('/tech-leap/vinculaciones');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('Error al iniciar la vinculación', { description: message });
    } finally {
      setIniciandoVinculacionId(null);
    }
  };

  const handleEliminar = (postulacion: Postulacion) => {
    setEliminarTarget(postulacion);
    setEliminarOpen(true);
  };

  const confirmEliminar = async () => {
    if (!eliminarTarget) return;
    try {
      await eliminarPostulacionTechLeap(eliminarTarget.id);
      toast.success('Postulación eliminada');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('Error al eliminar la postulación', { description: message });
      throw err;
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-lg font-bold text-foreground">Candidatos postulados</DialogTitle>
          <p className="text-xs text-muted-foreground">{vacante.titulo} · {vacante.empresaNombre}</p>
        </DialogHeader>

        <div className="flex flex-col gap-4 mt-2 text-xs">
          <div className="flex items-end gap-2 rounded-lg border border-border bg-card p-3 shadow-sm">
            <div className="flex-1 space-y-1.5">
              <Label className="text-xs font-semibold">Postular candidato del banco de talento</Label>
              <Select value={candidatoIdNuevo} onValueChange={setCandidatoIdNuevo}>
                <SelectTrigger className="h-9 text-xs"><SelectValue placeholder="Selecciona un candidato..." /></SelectTrigger>
                <SelectContent>
                  {candidatosDisponibles.length === 0 ? (
                    <div className="px-3 py-2 text-xs text-muted-foreground">No hay candidatos disponibles para postular.</div>
                  ) : (
                    candidatosDisponibles.map((c) => (
                      <SelectItem key={c.id} value={c.id} className="text-xs">{c.nombreCompleto} — Doc. {c.documento}</SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
            </div>
            <Button type="button" size="sm" className="h-9 gap-1.5 text-xs shrink-0" disabled={!candidatoIdNuevo || agregando} onClick={handleAgregarCandidato}>
              <Plus className="h-3.5 w-3.5" />
              {agregando ? 'Postulando...' : 'Postular'}
            </Button>
          </div>

          {postulacionesDeEstaVacante.length === 0 ? (
            <p className="text-center py-8 text-muted-foreground text-xs">Todavía no hay candidatos postulados a esta vacante.</p>
          ) : (
            <div className="flex flex-col gap-2">
              {postulacionesDeEstaVacante.map((p) => {
                const estilo = ESTADO_POSTULACION_STYLES[p.estado];
                const editando = editandoId === p.id;
                return (
                  <div key={p.id} className="rounded-lg border border-border bg-card p-3 shadow-sm">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <UserRound className="h-4 w-4 text-muted-foreground shrink-0" />
                        <div className="min-w-0">
                          <p className="font-semibold text-foreground truncate">{p.candidatoNombre}</p>
                          <p className="text-[10px] text-muted-foreground">Doc. {p.candidatoDocumento}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className={cn('inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold', estilo.badge)}>
                          {p.estado}
                        </span>
                        <button type="button" onClick={() => (editando ? setEditandoId(null) : handleAbrirCambioEstado(p))} className="flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground transition-colors" title="Cambiar estado">
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button type="button" onClick={() => handleEliminar(p)} className="flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors" title="Eliminar postulación">
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    {editando && (
                      <div className="mt-3 flex flex-col gap-2 rounded-md border border-border bg-muted/30 p-2.5">
                        <Select value={nuevoEstado} onValueChange={(v) => setNuevoEstado(v as EstadoPostulacion)}>
                          <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            {ESTADOS_POSTULACION.map((e) => <SelectItem key={e} value={e} className="text-xs">{e}</SelectItem>)}
                          </SelectContent>
                        </Select>
                        {requiereAgenda && (
                          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                            <div className="space-y-1">
                              <Label htmlFor={`fecha-entrevista-${p.id}`} className="text-[11px] font-semibold">
                                Fecha de la {nuevoEstado === 'En prueba técnica' ? 'prueba' : 'entrevista'} <span className="text-destructive">*</span>
                              </Label>
                              <InputFecha
                                id={`fecha-entrevista-${p.id}`}
                                value={fechaEntrevista}
                                onChange={(e) => setFechaEntrevista(e.target.value)}
                                aria-invalid={intentado && !fechaEntrevista}
                                className="h-8 text-xs"
                              />
                              {intentado && !fechaEntrevista && (
                                <p className="text-[11px] text-destructive">Indica la fecha para poder recordarla.</p>
                              )}
                            </div>
                            <div className="space-y-1">
                              <Label htmlFor={`hora-entrevista-${p.id}`} className="text-[11px] font-semibold">Hora</Label>
                              <Input
                                id={`hora-entrevista-${p.id}`}
                                type="time"
                                value={horaEntrevista}
                                onChange={(e) => setHoraEntrevista(e.target.value)}
                                className="h-8 text-xs"
                              />
                            </div>
                            <p className="text-[11px] text-muted-foreground sm:col-span-2">
                              El responsable de la vacante recibirá un recordatorio el día anterior y el mismo día.
                            </p>
                          </div>
                        )}
                        <Textarea
                          value={motivo}
                          onChange={(e) => setMotivo(e.target.value)}
                          placeholder="Motivo del cambio (recomendado)..."
                          maxLength={TEXT_LIMITS.comentarioCorto}
                          className="text-xs min-h-[50px]"
                        />
                        <div className="flex justify-end gap-2">
                          <Button type="button" variant="outline" size="sm" className="h-7 text-xs" onClick={() => setEditandoId(null)}>Cancelar</Button>
                          <Button type="button" size="sm" className="h-7 text-xs" disabled={guardandoEstado} onClick={() => handleGuardarEstado(p)}>
                            {guardandoEstado ? 'Guardando...' : 'Guardar estado'}
                          </Button>
                        </div>
                      </div>
                    )}

                    {!editando && ESTADOS_POSTULACION_CON_AGENDA.has(p.estado) && p.fechaEntrevista && (
                      <p className="mt-2 flex items-center gap-1.5 text-[11px] font-medium text-foreground">
                        <CalendarClock className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                        <span className="first-letter:uppercase">
                          {p.estado === 'En prueba técnica' ? 'Prueba técnica' : 'Entrevista'}:{' '}
                          {fechaSoloDiaALocal(p.fechaEntrevista).toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' })}
                          {p.horaEntrevista ? ` · ${horaLegible(p.horaEntrevista)}` : ''}
                        </span>
                      </p>
                    )}

                    {!editando && p.historialEstados?.[0] && (
                      <p className="mt-2 text-[11px] text-muted-foreground truncate">
                        {p.historialEstados[0].motivo && <span className="italic">"{p.historialEstados[0].motivo}" — </span>}
                        Por {p.historialEstados[0].responsable}
                      </p>
                    )}

                    {!editando && p.estado === 'Seleccionado' && (() => {
                      const vinculacionExistente = vinculaciones.find((v) => v.postulacionId === p.id);
                      return vinculacionExistente ? (
                        <button
                          type="button"
                          onClick={() => navigate('/tech-leap/vinculaciones')}
                          className="mt-2.5 flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
                        >
                          <UserCheck className="h-3 w-3 shrink-0" />
                          Vinculación en proceso — ver en Vinculaciones
                        </button>
                      ) : (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="mt-2.5 h-7 gap-1.5 border-primary/30 text-primary hover:bg-primary/10 text-xs"
                          disabled={iniciandoVinculacionId === p.id}
                          onClick={() => handleIniciarVinculacion(p)}
                        >
                          <UserCheck className="h-3.5 w-3.5" />
                          {iniciandoVinculacionId === p.id ? 'Iniciando...' : 'Iniciar proceso de vinculación'}
                        </Button>
                      );
                    })()}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <DialogFooter className="mt-4">
          <Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)}>Cerrar</Button>
        </DialogFooter>
      </DialogContent>

      <ConfirmDialog
        open={eliminarOpen}
        onOpenChange={(o) => { if (!o) setEliminarOpen(false); }}
        title="Eliminar postulación"
        description={`¿Estás seguro de eliminar la postulación de "${eliminarTarget?.candidatoNombre}" a esta vacante? Esta acción no se puede deshacer.`}
        confirmLabel="Eliminar"
        onConfirm={confirmEliminar}
      />
    </Dialog>
  );
}

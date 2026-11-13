import { motivoValido } from '../reglas/requisitos';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { InputFecha } from '@/components/shared/formulario/InputFecha';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Trash2, Pencil, UserCheck, CalendarClock, Users, ArrowRight } from 'lucide-react';
import { toast } from '@/lib/toast';
import { cn } from '@/lib/utils';
import { TEXT_LIMITS } from '@/lib/validation';
import { useAuth } from '@/contexts/AuthContext';
import { useData } from '@/contexts/DataContext';
import { EmptyState } from '@/components/shared/EmptyState';
import { PestanasDialogo } from '@/components/shared/formulario/PestanasDialogo';
import { FILA_LISTA } from '@/components/shared/formulario/estilos';
import { CandidatosSugeridos } from './matching/CandidatosSugeridos';
import { estaActivoCandidato, type Candidato } from '../data/candidatosData';
import { Vacante, ESTADO_VACANTE_STYLES } from '../data/vacantesData';
import { EtiquetaEstado } from './pagina/EtiquetaEstado';
import {
  Postulacion, EstadoPostulacion, ESTADOS_POSTULACION, ESTADO_POSTULACION_STYLES, ESTADOS_POSTULACION_CON_AGENDA,
  inicialesCandidato, nivelAvancePostulacion,
} from '../data/postulacionesData';
import { horaLegible } from '../data/alertasTechLeapData';
import { fechaSoloDiaALocal } from '../data/fechaUtils';
import { usePostulacionesTechLeap, crearPostulacionTechLeap, cambiarEstadoPostulacionTechLeap, eliminarPostulacionTechLeap, actualizarAgendaPostulacionTechLeap } from '../data/postulacionesStore';
import { useCandidatosTechLeap } from '../data/candidatosStore';
import { useVinculacionesTechLeap, crearVinculacionTechLeap } from '../data/vinculacionesStore';
import { usePermisosSensiblesTechLeap } from '../hooks/usePermisosSensiblesTechLeap';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { useRequisitosPendientes } from '../hooks/useRequisitosPendientes';
import { usePermisosEscrituraTechLeap, textoSoloLectura } from '../hooks/usePermisosEscrituraTechLeap';

/** "hace 3 días", "hoy", "ayer" — para el último movimiento de cada candidato. */
function haceCuanto(fechaIso: string): string {
  const fecha = new Date(fechaIso);
  if (Number.isNaN(fecha.getTime())) return '';
  const inicio = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const dias = Math.round((inicio(new Date()) - inicio(fecha)) / 86_400_000);
  if (dias <= 0) return 'hoy';
  if (dias === 1) return 'ayer';
  return `hace ${dias} días`;
}

interface PostulacionesVacanteDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  vacante: Vacante | null;
}

export function PostulacionesVacanteDialog({ open, onOpenChange, vacante }: PostulacionesVacanteDialogProps) {
  const navigate = useNavigate();
  const { currentUser } = useAuth();
  const { allowedUsers, empresas } = useData();
  const candidatos = useCandidatosTechLeap();
  const verDatosPersonales = usePermisosSensiblesTechLeap().datosPersonalesCandidato;
  const postulaciones = usePostulacionesTechLeap();
  const vinculaciones = useVinculacionesTechLeap();

  const [tab, setTab] = useState<'postulados' | 'sugeridos'>('postulados');
  const [postulandoId, setPostulandoId] = useState<string | null>(null);
  const [iniciandoVinculacionId, setIniciandoVinculacionId] = useState<string | null>(null);

  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [nuevoEstado, setNuevoEstado] = useState<EstadoPostulacion>('Identificado');
  const [motivo, setMotivo] = useState('');
  const [fechaEntrevista, setFechaEntrevista] = useState('');
  const [horaEntrevista, setHoraEntrevista] = useState('');
  const [intentado, setIntentado] = useState(false);
  const { manejarRequisitos, dialogoRequisitos } = useRequisitosPendientes();
  const permisos = usePermisosEscrituraTechLeap();
  const [guardandoEstado, setGuardandoEstado] = useState(false);

  const [eliminarTarget, setEliminarTarget] = useState<Postulacion | null>(null);
  const [eliminarOpen, setEliminarOpen] = useState(false);

  // Del más avanzado (vinculado) al menos avanzado; los descartados al final.
  const postulacionesDeEstaVacante = useMemo(
    () =>
      (vacante ? postulaciones.filter((p) => p.vacanteId === vacante.id) : [])
        .sort((a, b) => nivelAvancePostulacion(a.estado) - nivelAvancePostulacion(b.estado)),
    [postulaciones, vacante],
  );


  const nombreDe = (email: string) =>
    allowedUsers.find((u) => u.email.toLowerCase() === email.toLowerCase())?.nombre?.trim() || email;

  const candidatosDisponibles = useMemo(() => {
    const yaPostuladoIds = new Set(postulacionesDeEstaVacante.map((p) => p.candidatoId));
    return candidatos.filter((c) => estaActivoCandidato(c) && !yaPostuladoIds.has(c.id));
  }, [candidatos, postulacionesDeEstaVacante]);

  if (!vacante) return null;

  const handleAgregarCandidato = async (candidato: Candidato) => {
    setPostulandoId(candidato.id);
    try {
      await crearPostulacionTechLeap({
        candidatoId: candidato.id,
        candidatoNombre: candidato.nombreCompleto,
        vacanteId: vacante.id,
        vacanteTitulo: vacante.titulo,
        empresaNombre: vacante.empresaNombre,
      }, currentUser?.email || 'Sistema');
      toast.success(`${candidato.nombreCompleto} postulado a la vacante`);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('Error al postular al candidato', { description: message });
    } finally {
      setPostulandoId(null);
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

  const handleGuardarEstado = async (postulacion: Postulacion, omitir = false) => {
    setIntentado(true);
    // La fecha es obligatoria en entrevista/prueba: sin ella no hay recordatorio previo.
    if (requiereAgenda && !fechaEntrevista) return;
    // Cambiar el estado exige motivo (queda en el historial); solo reagendar, no.
    if (nuevoEstado !== postulacion.estado && !motivoValido(motivo)) return;
    const agenda = requiereAgenda ? { fecha: fechaEntrevista, hora: horaEntrevista || undefined } : undefined;
    setGuardandoEstado(true);
    try {
      if (nuevoEstado === postulacion.estado && agenda) {
        await actualizarAgendaPostulacionTechLeap(postulacion, agenda, currentUser?.email || 'Sistema');
        toast.success(`${nuevoEstado === 'En prueba técnica' ? 'Prueba técnica' : 'Entrevista'} agendada`);
      } else {
        await cambiarEstadoPostulacionTechLeap(postulacion, nuevoEstado, currentUser?.email || 'Sistema', motivo, agenda, { omitirRequisitos: omitir });
        toast.success('Estado de la postulación actualizado');
      }
      setEditandoId(null);
      setMotivo('');
    } catch (err) {
      if (manejarRequisitos(err, () => handleGuardarEstado(postulacion, true))) return;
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
      await eliminarPostulacionTechLeap(eliminarTarget, currentUser?.email || 'Sistema');
      toast.success('Postulación eliminada');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('Error al eliminar la postulación', { description: message });
      throw err;
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {dialogoRequisitos}
      <DialogContent className="flex max-h-[90vh] h-[min(720px,90vh)] max-w-3xl flex-col gap-0 overflow-hidden p-0 [&>button.absolute]:top-[18px]">
        <DialogHeader className="shrink-0 space-y-0 border-b border-border px-6 pb-0 pt-4 text-left">
          {/* Qué vacante es: nombre, y debajo su estado · empresa · modalidad · puestos. */}
          <div className="min-w-0 pb-4 pr-8">
            <DialogTitle className="truncate text-base font-medium leading-tight text-foreground" title={vacante.titulo}>
              {vacante.titulo}
            </DialogTitle>
            <DialogDescription asChild>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
                {vacante.estado && ESTADO_VACANTE_STYLES[vacante.estado] && (
                  <EtiquetaEstado estilo={ESTADO_VACANTE_STYLES[vacante.estado].badge}>{vacante.estado}</EtiquetaEstado>
                )}
                <span className="truncate">{vacante.empresaNombre}</span>
                {vacante.modalidadTrabajo && <><span aria-hidden="true">·</span><span>{vacante.modalidadTrabajo}</span></>}
                {vacante.cantidadVacantes > 0 && (
                  <><span aria-hidden="true">·</span><span>{vacante.cantidadVacantes} {vacante.cantidadVacantes === 1 ? 'puesto' : 'puestos'}</span></>
                )}
              </div>
            </DialogDescription>
          </div>

          {/* Línea divisoria entre el título y las pestañas. */}
          <PestanasDialogo
            pestanas={[
              { clave: 'postulados', etiqueta: 'Postulados', contador: postulacionesDeEstaVacante.length },
              { clave: 'sugeridos', etiqueta: 'Sugeridos', contador: candidatosDisponibles.length },
            ]}
            activa={tab}
            onCambiar={setTab}
            etiqueta="Candidatos de la vacante"
            className="mt-0 border-t border-border pt-1.5"
          />
        </DialogHeader>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
          {tab === 'sugeridos' ? (
            <CandidatosSugeridos
              vacante={vacante}
              candidatos={candidatosDisponibles}
              verDatosPersonales={verDatosPersonales}
              ciudadVacante={(empresas ?? []).find((e) => e.id === vacante.empresaId)?.ciudad}
              puedePostular={permisos.postulaciones}
              textoSinPermiso={textoSoloLectura('postulaciones', permisos.funcion)}
              postulandoId={postulandoId}
              onPostular={handleAgregarCandidato}
            />
          ) : postulacionesDeEstaVacante.length === 0 ? (
            <div className="flex flex-col items-center gap-3">
              <EmptyState
                icon={<Users />}
                title="Todavía no hay candidatos postulados"
                description="Revisa los sugeridos: están ordenados del que mejor encaja con esta vacante al que menos."
              />
              <Button type="button" size="sm" className="gap-1.5 text-xs" onClick={() => setTab('sugeridos')}>
                Ver candidatos sugeridos <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </div>
          ) : (
            <ul aria-label="Candidatos postulados a la vacante">
              {postulacionesDeEstaVacante.map((p) => {
                const estilo = ESTADO_POSTULACION_STYLES[p.estado];
                const editando = editandoId === p.id;
                const ultimo = p.historialEstados?.[0];
                const descartado = p.estado === 'No seleccionado' || p.estado === 'Retirado';
                const conCita = ESTADOS_POSTULACION_CON_AGENDA.has(p.estado) && !!p.fechaEntrevista;
                const vinculacionExistente = p.estado === 'Seleccionado' ? vinculaciones.find((v) => v.postulacionId === p.id) : undefined;
                return (
                  <li key={p.id} className={FILA_LISTA}>
                    <div className={cn('group flex items-center gap-3 rounded-lg px-2 py-3 transition-colors', editando ? 'bg-muted/50' : 'hover:bg-muted/30')}>
                      <span
                        className={cn(
                          'flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs',
                          descartado ? 'bg-muted text-muted-foreground' : 'bg-primary/10 text-primary',
                        )}
                        aria-hidden="true"
                      >
                        {inicialesCandidato(p.candidatoNombre)}
                      </span>

                      <div className="min-w-0 flex-1">
                        <p className={cn('truncate text-sm', descartado ? 'text-muted-foreground' : 'text-foreground')}>{p.candidatoNombre}</p>
                        <p
                          className="mt-0.5 truncate text-xs text-muted-foreground"
                          title={ultimo?.motivo && ultimo.motivo !== 'Postulación creada' ? `“${ultimo.motivo}” — ${nombreDe(ultimo.responsable)}` : undefined}
                        >
                          {ultimo && (haceCuanto(ultimo.fecha) === 'hoy' ? 'movido hoy' : `movido ${haceCuanto(ultimo.fecha)}`)}
                        </p>
                        {conCita && (
                          <p className="mt-0.5 flex min-w-0 items-center gap-1.5 text-xs text-primary">
                            <CalendarClock className="h-3 w-3 shrink-0" aria-hidden="true" />
                            <span className="truncate first-letter:uppercase">
                              {p.estado === 'En prueba técnica' ? 'Prueba técnica' : 'Entrevista'}:{' '}
                              {fechaSoloDiaALocal(p.fechaEntrevista!).toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' })}
                              {p.horaEntrevista ? ` · ${horaLegible(p.horaEntrevista)}` : ''}
                            </span>
                          </p>
                        )}
                        {/* En pantallas angostas la etiqueta baja bajo el nombre. */}
                        <EtiquetaEstado estilo={estilo.badge} className="mt-1.5 sm:hidden">{p.estado}</EtiquetaEstado>
                      </div>

                      <div className="hidden w-44 shrink-0 sm:block">
                        <EtiquetaEstado estilo={estilo.badge}>{p.estado}</EtiquetaEstado>
                      </div>

                      <div className={cn('flex shrink-0 items-center transition-opacity', editando ? 'opacity-100' : 'opacity-60 group-hover:opacity-100 focus-within:opacity-100')}>
                        <button
                          type="button"
                          onClick={() => (editando ? setEditandoId(null) : handleAbrirCambioEstado(p))}
                          className={cn(
                            'flex h-7 w-7 items-center justify-center rounded-md transition-colors',
                            editando ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:bg-accent hover:text-foreground',
                          )}
                          title="Cambiar estado"
                          aria-label={`Cambiar estado de ${p.candidatoNombre}`}
                          aria-expanded={editando}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleEliminar(p)}
                          className="flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                          title="Eliminar postulación"
                          aria-label={`Eliminar postulación de ${p.candidatoNombre}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    {editando && (
                      <div className="mx-2 mb-2 mt-1 flex flex-col gap-3 rounded-lg border border-border bg-muted/30 p-3">
                        <div className="space-y-1">
                          <Label htmlFor={`estado-${p.id}`} className="text-xs font-semibold">Nuevo estado</Label>
                          <Select value={nuevoEstado} onValueChange={(v) => setNuevoEstado(v as EstadoPostulacion)}>
                            <SelectTrigger id={`estado-${p.id}`} className="h-9 bg-card text-xs"><SelectValue /></SelectTrigger>
                            <SelectContent>
                              {ESTADOS_POSTULACION.map((e) => <SelectItem key={e} value={e} className="text-xs">{e}</SelectItem>)}
                            </SelectContent>
                          </Select>
                        </div>

                        {requiereAgenda && (
                          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                            <div className="space-y-1">
                              <Label htmlFor={`fecha-entrevista-${p.id}`} className="text-xs font-semibold">
                                Fecha de la {nuevoEstado === 'En prueba técnica' ? 'prueba' : 'entrevista'} <span className="text-destructive">*</span>
                              </Label>
                              <InputFecha
                                id={`fecha-entrevista-${p.id}`}
                                value={fechaEntrevista}
                                onChange={(e) => setFechaEntrevista(e.target.value)}
                                aria-invalid={intentado && !fechaEntrevista}
                                className="h-9 bg-card text-xs"
                              />
                              {intentado && !fechaEntrevista && (
                                <p className="text-xs text-destructive">Indica la fecha para poder recordarla.</p>
                              )}
                            </div>
                            <div className="space-y-1">
                              <Label htmlFor={`hora-entrevista-${p.id}`} className="text-xs font-semibold">Hora</Label>
                              <Input
                                id={`hora-entrevista-${p.id}`}
                                type="time"
                                value={horaEntrevista}
                                onChange={(e) => setHoraEntrevista(e.target.value)}
                                className="h-9 bg-card text-xs"
                              />
                            </div>
                            <p className="text-xs text-muted-foreground sm:col-span-2">
                              El responsable de la vacante recibirá un recordatorio el día anterior y el mismo día.
                            </p>
                          </div>
                        )}

                        <div className="space-y-1">
                          <Label htmlFor={`motivo-${p.id}`} className="text-xs font-semibold">
                            Motivo {nuevoEstado !== p.estado
                              ? <span className="text-primary" aria-hidden="true">*</span>
                              : <span className="font-normal text-muted-foreground">(opcional al solo reagendar)</span>}
                          </Label>
                          <Textarea
                            id={`motivo-${p.id}`}
                            value={motivo}
                            onChange={(e) => setMotivo(e.target.value)}
                            placeholder="Por qué cambia el estado; queda en el historial."
                            maxLength={TEXT_LIMITS.comentarioCorto}
                            aria-invalid={intentado && nuevoEstado !== p.estado && !motivoValido(motivo)}
                            className="min-h-[56px] bg-card text-xs aria-invalid:border-destructive"
                          />
                          {intentado && nuevoEstado !== p.estado && !motivoValido(motivo) && (
                            <p role="alert" className="text-xs text-destructive">El motivo es obligatorio para cambiar el estado (mínimo 3 caracteres).</p>
                          )}
                        </div>

                        <div className="flex justify-end gap-2">
                          <Button type="button" variant="outline" size="sm" className="h-8 text-xs" onClick={() => setEditandoId(null)}>Cancelar</Button>
                          <Button type="button" size="sm" className="h-8 text-xs" disabled={guardandoEstado || !permisos.postulaciones} title={permisos.postulaciones ? undefined : textoSoloLectura('postulaciones', permisos.funcion)} onClick={() => handleGuardarEstado(p)}>
                            {guardandoEstado ? 'Guardando...' : 'Guardar estado'}
                          </Button>
                        </div>
                      </div>
                    )}

                    {!editando && p.estado === 'Seleccionado' && (
                      <div className="ml-14 mr-2 pb-2">
                        {vinculacionExistente ? (
                          <button
                            type="button"
                            onClick={() => navigate('/tech-leap/vinculaciones')}
                            className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 hover:underline dark:text-emerald-400"
                          >
                            <UserCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            Vinculación en proceso <ArrowRight className="h-3 w-3" aria-hidden="true" />
                          </button>
                        ) : (
                          <Button
                            type="button"
                            size="sm"
                            className="h-7 gap-1.5 text-xs"
                            disabled={iniciandoVinculacionId === p.id}
                            onClick={() => handleIniciarVinculacion(p)}
                          >
                            <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                            {iniciandoVinculacionId === p.id ? 'Iniciando...' : 'Iniciar vinculación'}
                          </Button>
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <DialogFooter className="shrink-0 border-t border-border px-6 py-3">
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

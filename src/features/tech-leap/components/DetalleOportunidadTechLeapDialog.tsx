import { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { CurrencyInput } from '@/components/ui/CurrencyInput';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { CheckCircle2, Circle, User, Send, Briefcase, Plus, Eye, UserCheck, Mail } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { useData } from '@/contexts/DataContext';
import { HistorialTimeline } from './HistorialTimeline';
import { ActividadesTareasPanel } from './ActividadesTareasPanel';
import { DocumentosFormalizacionPanel } from './DocumentosFormalizacionPanel';
import { EnviarCorreoDialog } from './EnviarCorreoDialog';
import { registrarEventoHistorial } from '../data/historialStore';
import { ESTADOS_TECH_LEAP, ESTADO_TECH_LEAP_STYLES, EstadoTechLeap } from '@/types/techLeap';
import {
  OportunidadTechLeap,
  ETAPAS_OPORTUNIDAD_TECH_LEAP,
  MODALIDADES_VINCULACION,
  CANALES_PROSPECCION_TECH_LEAP,
  EtapaOportunidadTechLeap,
  ModalidadVinculacion,
  CanalProspeccionTechLeap,
  ETAPA_TECH_LEAP_COLOR,
  ETAPA_TECH_LEAP_COLOR_FALLBACK,
  formatMonedaCop,
} from '../data/oportunidadesData';
import {
  actualizarOportunidadTechLeap,
  cambiarEtapaOportunidadTechLeap,
  toggleChecklistItemTechLeap,
  agregarNotaBitacoraTechLeap,
} from '../data/oportunidadesStore';
import { Vacante, ESTADO_VACANTE_STYLES } from '../data/vacantesData';
import { useVacantesTechLeap } from '../data/vacantesStore';
import { ESTADO_VINCULACION_STYLES } from '../data/vinculacionesData';
import { useVinculacionesTechLeap } from '../data/vinculacionesStore';
import { VacanteDialog } from './VacanteDialog';
import { cn } from '@/lib/utils';
import { TEXT_LIMITS } from '@/lib/validation';
import { puedeVerValoresComercialesTechLeap } from '@/lib/permissions';

interface DetalleOportunidadTechLeapDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  oportunidad: OportunidadTechLeap | null;
}

export function DetalleOportunidadTechLeapDialog({ open, onOpenChange, oportunidad }: DetalleOportunidadTechLeapDialogProps) {
  const { currentUser, roles } = useAuth();
  const { allowedUsers } = useData();
  const responsable = currentUser?.email || 'Sistema';
  // Mismo criterio que TareaDialog.tsx / CrearOportunidadTechLeapDialog.tsx.
  const asignables = allowedUsers.filter((u) => u.roles.includes('tech-leap') || u.roles.some((r) => ['dev', 'ceo', 'coordinador-operaciones'].includes(r)));
  const miFuncion = allowedUsers.find((u) => u.email.toLowerCase() === responsable.toLowerCase())?.funcionTechLeap;
  const puedeVerValores = puedeVerValoresComercialesTechLeap(roles, miFuncion);
  // Mismo criterio que firestore.rules (oportunidadEstaCerrada): una vez Ganada/Perdida, el
  // valor estimado y la modalidad quedan bloqueados — la etapa en sí se puede seguir revirtiendo.
  const estaCerrada = oportunidad?.etapa === 'Ganada' || oportunidad?.etapa === 'Perdida';
  const [tab, setTab] = useState<'info' | 'checklist' | 'bitacora' | 'actividades' | 'documentos' | 'vacantes' | 'vinculaciones' | 'historial'>('info');
  const [nuevaNota, setNuevaNota] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  // Vacantes y Vinculaciones de ESTA oportunidad — se filtra en el cliente sobre el listener ya
  // suscrito, el mismo patrón que ya usan filterEstudiantesByScope/filterFormacionesByScope en
  // IA Academy: el volumen de Tech Leap es pequeño, no justifica una query aparte por
  // oportunidadId. La ficha de Empresa (apartado general) NO debe reflejar estos datos — su
  // relación con Tech Leap vive aquí, en la Oportunidad.
  const vacantes = useVacantesTechLeap();
  const vacantesDeEstaOportunidad = oportunidad ? vacantes.filter((v) => v.oportunidadId === oportunidad.id) : [];
  const vinculaciones = useVinculacionesTechLeap();
  const vinculacionesDeEstaOportunidad = oportunidad ? vinculaciones.filter((v) => v.oportunidadId === oportunidad.id) : [];
  const [crearVacanteOpen, setCrearVacanteOpen] = useState(false);
  const [vacanteEditar, setVacanteEditar] = useState<Vacante | null>(null);
  const [enviarCorreoOpen, setEnviarCorreoOpen] = useState(false);

  const [valorEstimado, setValorEstimado] = useState(oportunidad?.valorEstimado || 0);
  const [etapa, setEtapa] = useState<EtapaOportunidadTechLeap>(oportunidad?.etapa || 'Identificada');
  const [modalidad, setModalidad] = useState<ModalidadVinculacion>(oportunidad?.modalidad || 'Staffing');
  const [estadoTechLeap, setEstadoTechLeap] = useState<EstadoTechLeap | 'none'>(oportunidad?.estadoTechLeap ?? 'none');
  const [observaciones, setObservaciones] = useState(oportunidad?.observaciones || '');
  const [responsableAsignado, setResponsableAsignado] = useState(oportunidad?.responsable || '');
  const [canalProspeccion, setCanalProspeccion] = useState<CanalProspeccionTechLeap | 'none'>(oportunidad?.canalProspeccion ?? 'none');

  useEffect(() => {
    if (oportunidad) {
      setValorEstimado(oportunidad.valorEstimado);
      setEtapa(oportunidad.etapa);
      setModalidad(oportunidad.modalidad);
      setEstadoTechLeap(oportunidad.estadoTechLeap ?? 'none');
      setObservaciones(oportunidad.observaciones || '');
      setResponsableAsignado(oportunidad.responsable || '');
      setCanalProspeccion(oportunidad.canalProspeccion ?? 'none');
    }
  }, [oportunidad]);

  if (!oportunidad) return null;

  const estiloEtapa = ETAPA_TECH_LEAP_COLOR[oportunidad.etapa] ?? ETAPA_TECH_LEAP_COLOR_FALLBACK;

  const handleGuardarCambios = async () => {
    try {
      setIsSaving(true);
      const nuevoEstadoTechLeap = estadoTechLeap === 'none' ? undefined : estadoTechLeap;
      await actualizarOportunidadTechLeap(oportunidad.id, {
        valorEstimado: Number(valorEstimado) || 0,
        modalidad,
        estadoTechLeap: nuevoEstadoTechLeap,
        observaciones: observaciones.trim(),
        responsable: responsableAsignado || oportunidad.responsable,
        canalProspeccion: canalProspeccion === 'none' ? undefined : canalProspeccion,
      });
      if (etapa !== oportunidad.etapa) {
        await cambiarEtapaOportunidadTechLeap(oportunidad, etapa, responsable);
      }
      if (nuevoEstadoTechLeap !== oportunidad.estadoTechLeap) {
        await registrarEventoHistorial({
          entidadTipo: 'Oportunidad',
          entidadId: oportunidad.id,
          accion: 'Cambio de estado Tech Leap',
          campo: 'estadoTechLeap',
          valorAnterior: oportunidad.estadoTechLeap ?? 'Sin estado',
          valorNuevo: nuevoEstadoTechLeap ?? 'Sin estado',
          responsable,
        });
      }
      toast.success('Oportunidad actualizada');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('Error al actualizar oportunidad', { description: message });
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleChecklist = async (itemId: string) => {
    try {
      await toggleChecklistItemTechLeap(oportunidad, itemId);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('Error al actualizar tarea', { description: message });
    }
  };

  const handleAgregarNota = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nuevaNota.trim()) return;
    try {
      await agregarNotaBitacoraTechLeap(oportunidad, nuevaNota.trim(), 'Comercial');
      setNuevaNota('');
      toast.success('Nota agregada a la bitácora');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('Error al agregar nota', { description: message });
    }
  };

  const checklistCompletados = oportunidad.checklist?.filter((c) => c.completada).length || 0;
  const checklistTotal = oportunidad.checklist?.length || 0;
  const pctChecklist = checklistTotal > 0 ? Math.round((checklistCompletados / checklistTotal) * 100) : 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          {/* pr-8 en la fila: el valor estimado queda justify-between al borde derecho, justo
              donde el DialogContent posiciona su X de cerrar (absolute right-4) — sin este
              padding un monto largo se solapa visualmente con la X. */}
          <div className="flex flex-wrap items-center justify-between gap-2 pr-8">
            <div className="flex items-center gap-2">
              <span className={cn('inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-bold', estiloEtapa.badge)}>
                {oportunidad.etapa}
              </span>
              <span className="text-xs text-muted-foreground">• {oportunidad.empresaNombre}</span>
            </div>
            <span className="text-base font-bold text-foreground">{puedeVerValores ? formatMonedaCop(oportunidad.valorEstimado) : '•••••'}</span>
          </div>
          <DialogTitle className="text-xl font-bold text-foreground mt-1">{oportunidad.nombre}</DialogTitle>
        </DialogHeader>

        <div className="flex border-b border-border text-xs font-semibold gap-4 mt-2">
          <button type="button" onClick={() => setTab('info')} className={cn('pb-2 border-b-2 transition-colors', tab === 'info' ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground')}>
            Información & Cierre
          </button>
          <button type="button" onClick={() => setTab('checklist')} className={cn('pb-2 border-b-2 flex items-center gap-1.5 transition-colors', tab === 'checklist' ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground')}>
            <span>Checklist</span>
            <span className="rounded-full bg-muted px-1.5 py-0.2 text-[10px] text-foreground font-bold">{pctChecklist}%</span>
          </button>
          <button type="button" onClick={() => setTab('bitacora')} className={cn('pb-2 border-b-2 flex items-center gap-1.5 transition-colors', tab === 'bitacora' ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground')}>
            <span>Bitácora</span>
            <span className="rounded-full bg-muted px-1.5 py-0.2 text-[10px] text-foreground font-bold">{oportunidad.bitacora?.length || 0}</span>
          </button>
          <button type="button" onClick={() => setTab('actividades')} className={cn('pb-2 border-b-2 transition-colors', tab === 'actividades' ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground')}>
            Actividades
          </button>
          <button type="button" onClick={() => setTab('documentos')} className={cn('pb-2 border-b-2 transition-colors', tab === 'documentos' ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground')}>
            Documentos
          </button>
          {oportunidad.etapa === 'Ganada' && (
            <button type="button" onClick={() => setTab('vacantes')} className={cn('pb-2 border-b-2 flex items-center gap-1.5 transition-colors', tab === 'vacantes' ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground')}>
              <span>Vacantes</span>
              <span className="rounded-full bg-muted px-1.5 py-0.2 text-[10px] text-foreground font-bold">{vacantesDeEstaOportunidad.length}</span>
            </button>
          )}
          {vinculacionesDeEstaOportunidad.length > 0 && (
            <button type="button" onClick={() => setTab('vinculaciones')} className={cn('pb-2 border-b-2 flex items-center gap-1.5 transition-colors', tab === 'vinculaciones' ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground')}>
              <span>Vinculaciones</span>
              <span className="rounded-full bg-muted px-1.5 py-0.2 text-[10px] text-foreground font-bold">{vinculacionesDeEstaOportunidad.length}</span>
            </button>
          )}
          <button type="button" onClick={() => setTab('historial')} className={cn('pb-2 border-b-2 transition-colors', tab === 'historial' ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground')}>
            Historial
          </button>
        </div>

        {tab === 'info' && (
          <div className="flex flex-col gap-4 mt-3 text-xs">
            <div className="rounded-lg border border-border bg-card p-3 shadow-sm">
              <p className="font-semibold text-foreground flex items-center gap-1.5 mb-2">
                <User className="h-3.5 w-3.5 text-primary" />
                Interlocutor
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-muted-foreground">
                <div><span className="block text-[10px] font-semibold text-foreground">Nombre</span><span>{oportunidad.contactoNombre}</span></div>
                <div>
                  <span className="block text-[10px] font-semibold text-foreground">Correo</span>
                  <span className="flex items-center gap-1.5">
                    {oportunidad.contactoEmail}
                    {oportunidad.contactoEmail && (
                      <button type="button" onClick={() => setEnviarCorreoOpen(true)} className="text-primary hover:text-primary/80 transition-colors" title="Enviar correo por Gmail">
                        <Mail className="h-3 w-3" />
                      </button>
                    )}
                  </span>
                </div>
                <div><span className="block text-[10px] font-semibold text-foreground">Teléfono</span><span>{oportunidad.contactoTelefono || '—'}</span></div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="font-semibold text-foreground">Etapa en Pipeline</label>
                <Select value={etapa} onValueChange={(v) => setEtapa(v as EtapaOportunidadTechLeap)}>
                  <SelectTrigger className="mt-1 h-8 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {ETAPAS_OPORTUNIDAD_TECH_LEAP.map((et) => <SelectItem key={et} value={et}>{et}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="font-semibold text-foreground">Modalidad</label>
                <Select value={modalidad} onValueChange={(v) => setModalidad(v as ModalidadVinculacion)} disabled={estaCerrada}>
                  <SelectTrigger className="mt-1 h-8 text-xs disabled:opacity-70"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {MODALIDADES_VINCULACION.map((m) => <SelectItem key={m} value={m}>{m}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="font-semibold text-foreground">Responsable</label>
                <Select value={responsableAsignado} onValueChange={setResponsableAsignado}>
                  <SelectTrigger className="mt-1 h-8 text-xs"><SelectValue placeholder="Sin asignar" /></SelectTrigger>
                  <SelectContent>
                    {asignables.map((u) => <SelectItem key={u.id} value={u.email}>{u.nombre || u.email}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="font-semibold text-foreground">Canal de prospección</label>
                <Select value={canalProspeccion} onValueChange={(v) => setCanalProspeccion(v as CanalProspeccionTechLeap | 'none')}>
                  <SelectTrigger className="mt-1 h-8 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Sin especificar</SelectItem>
                    {CANALES_PROSPECCION_TECH_LEAP.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="font-semibold text-foreground">Valor Estimado (COP)</label>
                {puedeVerValores ? (
                  <>
                    <CurrencyInput
                      value={valorEstimado}
                      onChange={setValorEstimado}
                      disabled={estaCerrada}
                      className="mt-1 h-8 text-xs font-bold disabled:opacity-70"
                    />
                    {estaCerrada && (
                      <p className="mt-1 text-[10px] text-muted-foreground">Bloqueado: la oportunidad ya está {oportunidad.etapa.toLowerCase()}.</p>
                    )}
                  </>
                ) : (
                  <p className="mt-1 flex h-8 items-center rounded-md border border-input bg-muted/40 px-3 text-xs font-bold text-muted-foreground">•••••</p>
                )}
              </div>
              <div>
                <label className="font-semibold text-foreground">Estado de la empresa con Tech Leap</label>
                <Select value={estadoTechLeap} onValueChange={(v) => setEstadoTechLeap(v as EstadoTechLeap | 'none')}>
                  <SelectTrigger
                    className={cn('mt-1 h-8 text-xs', estadoTechLeap !== 'none' && ESTADO_TECH_LEAP_STYLES[estadoTechLeap].badge)}
                  >
                    <SelectValue placeholder="Sin estado" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Sin estado</SelectItem>
                    {ESTADOS_TECH_LEAP.map((e) => <SelectItem key={e} value={e}>{e}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div>
              <label className="font-semibold text-foreground">Observaciones / Requerimientos</label>
              <Textarea value={observaciones} onChange={(e) => setObservaciones(e.target.value)} placeholder="Notas de negociación o acuerdos especiales..." maxLength={TEXT_LIMITS.comentarioLargo} className="mt-1 text-xs min-h-[60px]" />
            </div>
          </div>
        )}

        {tab === 'checklist' && (
          <div className="flex flex-col gap-3 mt-3 text-xs">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>{checklistCompletados} de {checklistTotal} tareas completadas</span>
              <span className="font-bold text-foreground">{pctChecklist}% avance</span>
            </div>
            <div className="flex flex-col gap-1.5">
              {oportunidad.checklist?.map((item) => (
                <div key={item.id} onClick={() => handleToggleChecklist(item.id)} className={cn('flex items-center justify-between gap-2 p-2.5 rounded-lg border cursor-pointer transition-colors', item.completada ? 'border-emerald-500/30 bg-emerald-500/5 text-muted-foreground' : 'border-border bg-card hover:bg-muted/30 text-foreground')}>
                  <div className="flex items-center gap-2.5 min-w-0">
                    {item.completada ? <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" /> : <Circle className="h-4 w-4 text-muted-foreground shrink-0" />}
                    <span className={cn('truncate font-medium', item.completada && 'line-through opacity-80')}>{item.tarea}</span>
                  </div>
                  <span className="text-[10px] font-semibold text-muted-foreground shrink-0 px-2 py-0.5 rounded-md bg-muted">{item.etapa}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'bitacora' && (
          <div className="flex flex-col gap-3 mt-3 text-xs">
            <form onSubmit={handleAgregarNota} className="flex gap-2">
              <Input value={nuevaNota} onChange={(e) => setNuevaNota(e.target.value)} placeholder="Registrar llamada, acuerdo o avance..." maxLength={TEXT_LIMITS.comentarioCorto} className="h-8 text-xs flex-1" />
              <Button type="submit" size="sm" className="h-8 gap-1 text-xs"><Send className="h-3 w-3" />Registrar</Button>
            </form>
            <div className="flex flex-col gap-2 mt-2 max-h-[250px] overflow-y-auto pr-1">
              {(!oportunidad.bitacora || oportunidad.bitacora.length === 0) ? (
                <p className="text-center py-6 text-muted-foreground text-xs">No hay notas en la bitácora aún.</p>
              ) : (
                oportunidad.bitacora.map((nota) => (
                  <div key={nota.id} className="rounded-lg border border-border bg-card p-2.5 shadow-sm text-xs">
                    <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                      <span className="font-bold text-foreground">{nota.usuario}</span>
                      <span>{new Date(nota.fecha).toLocaleString('es-CO')}</span>
                    </div>
                    <p className="mt-1 text-foreground">{nota.comentario}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {tab === 'vacantes' && (
          <div className="flex flex-col gap-3 mt-3 text-xs">
            <div className="flex items-center justify-between">
              <p className="text-muted-foreground">Requerimientos puntuales derivados de esta oportunidad.</p>
              <Button type="button" size="sm" className="h-7 gap-1.5 text-xs" onClick={() => setCrearVacanteOpen(true)}>
                <Plus className="h-3.5 w-3.5" />
                Nueva Vacante
              </Button>
            </div>

            {vacantesDeEstaOportunidad.length === 0 ? (
              <p className="text-center py-6 text-muted-foreground text-xs">Todavía no se ha registrado ninguna vacante para esta oportunidad.</p>
            ) : (
              <div className="flex flex-col gap-2 max-h-[280px] overflow-y-auto pr-1">
                {vacantesDeEstaOportunidad.map((v) => {
                  const estilo = ESTADO_VACANTE_STYLES[v.estado];
                  return (
                    <button
                      type="button"
                      key={v.id}
                      onClick={() => setVacanteEditar(v)}
                      className="flex items-center justify-between gap-2 rounded-lg border border-border bg-card p-2.5 text-left shadow-sm transition-colors hover:bg-muted/30"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-foreground truncate">{v.titulo}</p>
                        <p className="text-[10px] text-muted-foreground">{v.cantidadVacantes} vacante(s) · {v.modalidadTrabajo}</p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <span className={cn('inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold', estilo.badge)}>
                          {v.estado}
                        </span>
                        <Eye className="h-3.5 w-3.5 text-muted-foreground" />
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {tab === 'vinculaciones' && (
          <div className="flex flex-col gap-2 mt-3 max-h-[280px] overflow-y-auto pr-1 text-xs">
            {vinculacionesDeEstaOportunidad.map((v) => {
              const estilo = ESTADO_VINCULACION_STYLES[v.estado];
              return (
                <div key={v.id} className="flex items-center justify-between gap-2 rounded-lg border border-border bg-card p-2.5 shadow-sm">
                  <div className="min-w-0 flex items-center gap-2">
                    <UserCheck className="h-3.5 w-3.5 shrink-0 text-primary" />
                    <div className="min-w-0">
                      <p className="font-semibold text-foreground truncate">{v.candidatoNombre}</p>
                      <p className="text-[10px] text-muted-foreground truncate">{v.vacanteTitulo}</p>
                    </div>
                  </div>
                  <span className={cn('shrink-0 inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold', estilo.badge)}>{v.estado}</span>
                </div>
              );
            })}
          </div>
        )}

        {tab === 'actividades' && (
          <div className="mt-3">
            <ActividadesTareasPanel entidadTipo="Oportunidad" entidadId={oportunidad.id} entidadNombre={oportunidad.nombre} invitadoSugerido={oportunidad.contactoEmail} />
          </div>
        )}

        {tab === 'documentos' && (
          <div className="mt-3">
            <DocumentosFormalizacionPanel entidadTipo="Oportunidad" entidadId={oportunidad.id} entidadNombre={oportunidad.nombre} />
          </div>
        )}

        {tab === 'historial' && (
          <div className="mt-3">
            <HistorialTimeline entidadId={oportunidad.id} emptyMessage="Todavía no hay eventos de auditoría para esta oportunidad." />
          </div>
        )}

        <DialogFooter className="mt-4 gap-2">
          <Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>Cerrar</Button>
          {tab === 'info' && (
            <Button size="sm" disabled={isSaving} onClick={handleGuardarCambios}>{isSaving ? 'Guardando...' : 'Guardar Cambios'}</Button>
          )}
        </DialogFooter>
      </DialogContent>

      <VacanteDialog open={crearVacanteOpen} onOpenChange={setCrearVacanteOpen} oportunidadFija={oportunidad} />
      <VacanteDialog open={!!vacanteEditar} onOpenChange={(o) => { if (!o) setVacanteEditar(null); }} vacante={vacanteEditar} />
      {oportunidad.contactoEmail && (
        <EnviarCorreoDialog
          open={enviarCorreoOpen}
          onOpenChange={setEnviarCorreoOpen}
          entidadTipo="Oportunidad"
          entidadId={oportunidad.id}
          entidadNombre={oportunidad.nombre}
          destinatario={oportunidad.contactoEmail}
        />
      )}
    </Dialog>
  );
}

import { useEffect, useRef, useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { CurrencyInput } from '@/components/ui/CurrencyInput';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Check, ChevronRight, Handshake, Loader2, Lock, Mail, Phone, Plus, Send, User, UserCheck, type LucideIcon } from 'lucide-react';
import { toast } from '@/lib/toast';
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
import { useHorizontalSlidingIndicator } from '@/hooks/useHorizontalSlidingIndicator';
import { CampoFormulario, FilaFormulario, SelectorSegmentado } from '@/components/shared/formulario/FormularioDialogo';
import { CONTROL, CONTROL_AREA, CONTROL_SELECT } from '@/components/shared/formulario/estilos';
import { useRequisitosPendientes } from '../hooks/useRequisitosPendientes';
import { requisitosOportunidad, RequisitosPendientesError } from '../data/requisitosEtapaTechLeap';
import { usePermisosEscrituraTechLeap, textoSoloLectura } from '../hooks/usePermisosEscrituraTechLeap';

type PestanaOportunidad = 'info' | 'checklist' | 'bitacora' | 'actividades' | 'documentos' | 'vacantes' | 'vinculaciones' | 'historial';

/** Título de sección dentro de una pestaña (mismo estilo que SeccionFormulario). */
function TituloSeccion({ icon: Icon, children }: { icon?: LucideIcon; children: React.ReactNode }) {
  return (
    <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.06em] text-muted-foreground">
      {Icon && <Icon className="h-3.5 w-3.5" aria-hidden="true" />}
      {children}
    </h3>
  );
}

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
  const [tab, setTab] = useState<PestanaOportunidad>('info');
  // Fondo de la pestaña activa que se desliza (mismo patrón que las demás pestañas del CRM).
  const pestanasRef = useRef<HTMLDivElement>(null);
  const indicadorPestana = useHorizontalSlidingIndicator(pestanasRef, open ? tab : null);
  const [nuevaNota, setNuevaNota] = useState('');
  const { manejarRequisitos, dialogoRequisitos } = useRequisitosPendientes();
  const permisos = usePermisosEscrituraTechLeap();
  const soloLectura = !permisos.oportunidades;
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
  const [motivoCambio, setMotivoCambio] = useState('');
  const [intentadoMotivo, setIntentadoMotivo] = useState(false);
  const [modalidad, setModalidad] = useState<ModalidadVinculacion>(oportunidad?.modalidad || 'Staffing');
  const [estadoTechLeap, setEstadoTechLeap] = useState<EstadoTechLeap | 'none'>(oportunidad?.estadoTechLeap ?? 'none');
  const [observaciones, setObservaciones] = useState(oportunidad?.observaciones || '');
  const [responsableAsignado, setResponsableAsignado] = useState(oportunidad?.responsable || '');
  const [canalProspeccion, setCanalProspeccion] = useState<CanalProspeccionTechLeap | 'none'>(oportunidad?.canalProspeccion ?? 'none');

  // Cada vez que se abre, empieza en "Información" (antes quedaba en la última pestaña vista).
  useEffect(() => {
    if (open) setTab('info');
  }, [open, oportunidad?.id]);

  useEffect(() => {
    if (oportunidad) {
      setValorEstimado(oportunidad.valorEstimado);
      setEtapa(oportunidad.etapa);
      setMotivoCambio('');
      setIntentadoMotivo(false);
      setModalidad(oportunidad.modalidad);
      setEstadoTechLeap(oportunidad.estadoTechLeap ?? 'none');
      setObservaciones(oportunidad.observaciones || '');
      setResponsableAsignado(oportunidad.responsable || '');
      setCanalProspeccion(oportunidad.canalProspeccion ?? 'none');
    }
  }, [oportunidad]);

  if (!oportunidad) return null;

  const estiloEtapa = ETAPA_TECH_LEAP_COLOR[oportunidad.etapa] ?? ETAPA_TECH_LEAP_COLOR_FALLBACK;

  const nuevoEstadoTechLeapElegido = estadoTechLeap === 'none' ? undefined : estadoTechLeap;
  // Cambiar la etapa o el estado de la empresa exige un motivo (queda en el historial).
  const cambiaEstado = etapa !== oportunidad.etapa || nuevoEstadoTechLeapElegido !== oportunidad.estadoTechLeap;
  const faltaMotivo = cambiaEstado && !motivoCambio.trim();

  const handleGuardarCambios = async (omitir = false) => {
    setIntentadoMotivo(true);
    if (faltaMotivo) {
      toast.error('Escribe el motivo del cambio de estado.');
      return;
    }
    // Requisitos para avanzar de etapa, comprobados ANTES de guardar nada, con los valores que
    // se están editando en el formulario (no con los guardados).
    const oportunidadEditada = { ...oportunidad, valorEstimado: Number(valorEstimado) || 0, modalidad };
    if (!omitir && etapa !== oportunidad.etapa) {
      const faltantes = requisitosOportunidad(oportunidadEditada, etapa);
      if (faltantes.length > 0) {
        manejarRequisitos(new RequisitosPendientesError(faltantes), () => handleGuardarCambios(true));
        return;
      }
    }
    try {
      setIsSaving(true);
      const nuevoEstadoTechLeap = nuevoEstadoTechLeapElegido;
      await actualizarOportunidadTechLeap(oportunidad.id, {
        valorEstimado: Number(valorEstimado) || 0,
        modalidad,
        estadoTechLeap: nuevoEstadoTechLeap,
        observaciones: observaciones.trim(),
        responsable: responsableAsignado || oportunidad.responsable,
        canalProspeccion: canalProspeccion === 'none' ? undefined : canalProspeccion,
      });
      if (etapa !== oportunidad.etapa) {
        await cambiarEtapaOportunidadTechLeap(oportunidadEditada, etapa, responsable, motivoCambio.trim(), { omitirRequisitos: omitir });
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
          motivo: motivoCambio.trim(),
        });
      }
      setMotivoCambio('');
      setIntentadoMotivo(false);
      toast.success('Oportunidad actualizada');
    } catch (err) {
      if (manejarRequisitos(err, () => handleGuardarCambios(true))) return;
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

  // ¿Hay cambios sin guardar en la pestaña de información? (el pie lo indica).
  const hayCambios =
    cambiaEstado ||
    (Number(valorEstimado) || 0) !== (oportunidad.valorEstimado || 0) ||
    modalidad !== oportunidad.modalidad ||
    observaciones.trim() !== (oportunidad.observaciones || '').trim() ||
    (responsableAsignado || oportunidad.responsable) !== oportunidad.responsable ||
    (canalProspeccion === 'none' ? undefined : canalProspeccion) !== oportunidad.canalProspeccion;

  const nombreUsuario = (correo: string) => allowedUsers.find((u) => u.email.toLowerCase() === correo.toLowerCase())?.nombre || correo;

  const pestanas: { clave: PestanaOportunidad; etiqueta: string; contador?: string | number; visible: boolean }[] = [
    { clave: 'info', etiqueta: 'Información', visible: true },
    { clave: 'checklist', etiqueta: 'Checklist', contador: `${pctChecklist}%`, visible: true },
    { clave: 'bitacora', etiqueta: 'Bitácora', contador: oportunidad.bitacora?.length || 0, visible: true },
    { clave: 'actividades', etiqueta: 'Actividades', visible: true },
    { clave: 'documentos', etiqueta: 'Documentos', visible: true },
    { clave: 'vacantes', etiqueta: 'Vacantes', contador: vacantesDeEstaOportunidad.length, visible: oportunidad.etapa === 'Ganada' },
    { clave: 'vinculaciones', etiqueta: 'Vinculaciones', contador: vinculacionesDeEstaOportunidad.length, visible: vinculacionesDeEstaOportunidad.length > 0 },
    { clave: 'historial', etiqueta: 'Historial', visible: true },
  ];

  // Checklist agrupado por etapa, en el orden del pipeline.
  const checklistPorEtapa = ETAPAS_OPORTUNIDAD_TECH_LEAP
    .map((et) => ({ etapa: et, items: (oportunidad.checklist ?? []).filter((c) => c.etapa === et) }))
    .filter((g) => g.items.length > 0);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {dialogoRequisitos}
      <DialogContent className="flex h-[min(880px,92vh)] w-[calc(100vw-1.5rem)] max-w-3xl flex-col gap-0 overflow-hidden p-0">
        {/* Encabezado fijo: qué es, de qué empresa, en qué etapa y cuánto vale. */}
        <DialogHeader className="shrink-0 space-y-0 border-b border-border px-6 pb-0 pt-5 text-left">
          <div className="flex items-start gap-3 pr-8">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-inset ring-primary/15">
              <Handshake className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <DialogTitle className="truncate text-lg font-semibold leading-tight text-foreground" title={oportunidad.nombre}>
                {oportunidad.nombre}
              </DialogTitle>
              <DialogDescription asChild>
                <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[13px] text-muted-foreground">
                  <span className={cn('inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold', estiloEtapa.badge)}>
                    {oportunidad.etapa}
                  </span>
                  <span className="truncate">{oportunidad.empresaNombre}</span>
                  <span aria-hidden="true">·</span>
                  <span>{oportunidad.modalidad}</span>
                </div>
              </DialogDescription>
            </div>
            <div className="shrink-0 text-right">
              <p className="text-[11px] text-muted-foreground">Valor estimado</p>
              <p className="text-lg font-semibold tabular-nums text-foreground">{puedeVerValores ? formatMonedaCop(oportunidad.valorEstimado) : '•••••'}</p>
            </div>
          </div>

          {/* Pestañas: el fondo se desliza a la activa. */}
          <div className="-mx-6 mt-4 overflow-x-auto px-6 scrollbar-hide">
            <div ref={pestanasRef} role="tablist" aria-label="Secciones de la oportunidad" className="relative flex min-w-max gap-1 pb-2">
              <span
                aria-hidden="true"
                className="absolute bottom-2 top-0 rounded-md bg-primary/[0.08] transition-[left,width,opacity] duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] motion-reduce:transition-none"
                style={{ left: indicadorPestana.style.left, width: indicadorPestana.style.width, opacity: indicadorPestana.style.opacity }}
              >
                <span className="absolute inset-x-2 -bottom-2 h-0.5 rounded-full bg-primary" />
              </span>
              {pestanas.filter((p) => p.visible).map((p) => {
                const activa = tab === p.clave;
                return (
                  <button
                    key={p.clave}
                    ref={(el) => indicadorPestana.registerItem(p.clave, el)}
                    type="button"
                    role="tab"
                    aria-selected={activa}
                    onClick={() => setTab(p.clave)}
                    className={cn(
                      'relative z-10 flex h-8 items-center gap-1.5 whitespace-nowrap rounded-md px-3 text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      activa ? 'text-foreground' : 'text-muted-foreground hover:text-foreground',
                    )}
                  >
                    {p.etiqueta}
                    {p.contador !== undefined && (
                      <span className={cn('rounded-full px-1.5 text-[10px] font-semibold tabular-nums', activa ? 'bg-primary/15 text-primary' : 'bg-muted text-muted-foreground')}>
                        {p.contador}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </DialogHeader>

        {/* Cuerpo: solo esta parte desplaza. */}
        <div key={tab} className="min-h-0 flex-1 overflow-y-auto px-6 py-5 animate-in fade-in-0 duration-200 motion-reduce:animate-none">
          {tab === 'info' && (
            <div className="flex flex-col gap-6">
              {/* Interlocutor */}
              <section className="flex flex-col gap-3">
                <TituloSeccion icon={User}>Interlocutor</TituloSeccion>
                <div className="grid grid-cols-1 gap-3 rounded-xl border border-border bg-muted/20 p-4 sm:grid-cols-3">
                  <div className="min-w-0">
                    <p className="text-[11px] text-muted-foreground">Nombre</p>
                    <p className="truncate text-sm font-medium text-foreground">{oportunidad.contactoNombre || '—'}</p>
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] text-muted-foreground">Correo</p>
                    {oportunidad.contactoEmail ? (
                      <button
                        type="button"
                        onClick={() => setEnviarCorreoOpen(true)}
                        title="Enviar correo por Gmail"
                        className="group flex max-w-full items-center gap-1.5 text-sm font-medium text-foreground transition-colors hover:text-primary"
                      >
                        <span className="truncate">{oportunidad.contactoEmail}</span>
                        <Mail className="h-3.5 w-3.5 shrink-0 text-muted-foreground transition-colors group-hover:text-primary" aria-hidden="true" />
                      </button>
                    ) : (
                      <p className="text-sm text-muted-foreground">—</p>
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] text-muted-foreground">Teléfono</p>
                    <p className="flex items-center gap-1.5 text-sm font-medium tabular-nums text-foreground">
                      {oportunidad.contactoTelefono ? (
                        <>
                          <Phone className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                          {oportunidad.contactoTelefono}
                        </>
                      ) : '—'}
                    </p>
                  </div>
                </div>
              </section>

              {/* Seguimiento: etapa, estado de la empresa, responsable y canal */}
              <section className="flex flex-col gap-4 border-t border-border/70 pt-5">
                <TituloSeccion>Seguimiento</TituloSeccion>
                <FilaFormulario>
                  <CampoFormulario id="op-etapa" label="Etapa en el pipeline">
                    <Select value={etapa} onValueChange={(v) => setEtapa(v as EtapaOportunidadTechLeap)}>
                      <SelectTrigger id="op-etapa" className={CONTROL_SELECT}><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {ETAPAS_OPORTUNIDAD_TECH_LEAP.map((et) => <SelectItem key={et} value={et}>{et}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </CampoFormulario>
                  <CampoFormulario id="op-estado-empresa" label="Estado de la empresa con Tech Leap">
                    <Select value={estadoTechLeap} onValueChange={(v) => setEstadoTechLeap(v as EstadoTechLeap | 'none')}>
                      <SelectTrigger id="op-estado-empresa" className={CONTROL_SELECT}>
                        <SelectValue placeholder="Sin estado" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">Sin estado</SelectItem>
                        {ESTADOS_TECH_LEAP.map((e) => (
                          <SelectItem key={e} value={e}>
                            <span className={cn('inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold', ESTADO_TECH_LEAP_STYLES[e].badge)}>{e}</span>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </CampoFormulario>
                  <CampoFormulario id="op-responsable" label="Responsable">
                    <Select value={responsableAsignado} onValueChange={setResponsableAsignado}>
                      <SelectTrigger id="op-responsable" className={CONTROL_SELECT}><SelectValue placeholder="Sin asignar" /></SelectTrigger>
                      <SelectContent>
                        {asignables.map((u) => <SelectItem key={u.id} value={u.email}>{u.nombre || u.email}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </CampoFormulario>
                  <CampoFormulario id="op-canal" label="Canal de prospección">
                    <Select value={canalProspeccion} onValueChange={(v) => setCanalProspeccion(v as CanalProspeccionTechLeap | 'none')}>
                      <SelectTrigger id="op-canal" className={CONTROL_SELECT}><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">Sin especificar</SelectItem>
                        {CANALES_PROSPECCION_TECH_LEAP.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </CampoFormulario>
                </FilaFormulario>

                {cambiaEstado && (
                  <CampoFormulario
                    id="motivo-cambio-oportunidad"
                    label="Motivo del cambio de estado"
                    requerido
                    ayuda="Queda en el historial con tu nombre y la fecha."
                    error={intentadoMotivo && faltaMotivo && 'El motivo es obligatorio para cambiar el estado.'}
                    className="animate-in fade-in-0 slide-in-from-top-1 duration-200"
                  >
                    <Textarea
                      id="motivo-cambio-oportunidad"
                      value={motivoCambio}
                      onChange={(e) => setMotivoCambio(e.target.value)}
                      placeholder={etapa === 'Perdida' ? 'Por qué se perdió la oportunidad…' : 'Por qué cambia la etapa o el estado de la empresa…'}
                      maxLength={TEXT_LIMITS.comentarioCorto}
                      aria-invalid={intentadoMotivo && faltaMotivo}
                      className={cn(CONTROL_AREA, 'min-h-[72px]')}
                    />
                  </CampoFormulario>
                )}
              </section>

              {/* Condiciones comerciales */}
              <section className="flex flex-col gap-4 border-t border-border/70 pt-5">
                <div className="flex items-center justify-between gap-2">
                  <TituloSeccion>Condiciones comerciales</TituloSeccion>
                  {estaCerrada && (
                    <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                      <Lock className="h-3 w-3" aria-hidden="true" />
                      Bloqueadas: la oportunidad está {oportunidad.etapa.toLowerCase()}
                    </span>
                  )}
                </div>
                <FilaFormulario>
                  <CampoFormulario id="op-modalidad" label="Modalidad de vinculación">
                    {estaCerrada ? (
                      <p className="flex h-10 items-center rounded-md border border-input bg-muted/40 px-3 text-sm text-muted-foreground">{modalidad}</p>
                    ) : (
                      <SelectorSegmentado<ModalidadVinculacion> id="op-modalidad" etiqueta="Modalidad de vinculación" opciones={MODALIDADES_VINCULACION} valor={modalidad} onChange={setModalidad} />
                    )}
                  </CampoFormulario>
                  <CampoFormulario id="op-valor" label="Valor estimado (COP)">
                    {puedeVerValores ? (
                      <CurrencyInput
                        id="op-valor"
                        value={valorEstimado}
                        onChange={setValorEstimado}
                        disabled={estaCerrada}
                        className={cn(CONTROL, 'font-semibold tabular-nums disabled:opacity-70')}
                      />
                    ) : (
                      <p className="flex h-10 items-center rounded-md border border-input bg-muted/40 px-3 text-sm font-semibold text-muted-foreground" title="Solo Comercial y Líderes ven los valores">•••••</p>
                    )}
                  </CampoFormulario>
                </FilaFormulario>
              </section>

              {/* Observaciones */}
              <section className="flex flex-col gap-3 border-t border-border/70 pt-5">
                <CampoFormulario
                  id="op-observaciones"
                  label="Observaciones y requerimientos"
                  accionLabel={
                    <span className="text-[11px] tabular-nums text-muted-foreground">
                      {observaciones.length.toLocaleString('es-CO')} / {TEXT_LIMITS.comentarioLargo.toLocaleString('es-CO')}
                    </span>
                  }
                >
                  <Textarea
                    id="op-observaciones"
                    value={observaciones}
                    onChange={(e) => setObservaciones(e.target.value)}
                    placeholder="Notas de negociación, acuerdos especiales o detalles del requerimiento…"
                    maxLength={TEXT_LIMITS.comentarioLargo}
                    className={cn(CONTROL_AREA, 'min-h-[96px]')}
                  />
                </CampoFormulario>
              </section>
            </div>
          )}

          {tab === 'checklist' && (
            <div className="flex flex-col gap-5">
              <div className="flex flex-col gap-2">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="text-sm text-muted-foreground">
                    <span className="font-semibold text-foreground">{checklistCompletados}</span> de {checklistTotal} tareas completadas
                  </p>
                  <span className="text-sm font-semibold tabular-nums text-primary">{pctChecklist}%</span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
                  <div className="h-full rounded-full bg-primary transition-[width] duration-500 ease-out" style={{ width: `${pctChecklist}%` }} />
                </div>
              </div>
              {checklistPorEtapa.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted-foreground">Esta oportunidad no tiene tareas de checklist.</p>
              ) : (
                checklistPorEtapa.map((grupo) => {
                  const hechas = grupo.items.filter((i) => i.completada).length;
                  const esActual = grupo.etapa === oportunidad.etapa;
                  return (
                    <section key={grupo.etapa} className="flex flex-col gap-1.5">
                      <div className="flex items-center justify-between gap-2 px-1">
                        <p className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
                          {grupo.etapa}
                          {esActual && <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">Etapa actual</span>}
                        </p>
                        <span className="text-[11px] tabular-nums text-muted-foreground">{hechas}/{grupo.items.length}</span>
                      </div>
                      <ul className="overflow-hidden rounded-xl border border-border divide-y divide-border/70">
                        {grupo.items.map((item) => (
                          <li key={item.id}>
                            <button
                              type="button"
                              onClick={() => handleToggleChecklist(item.id)}
                              aria-pressed={item.completada}
                              className={cn(
                                'flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
                                item.completada ? 'bg-muted/20' : 'hover:bg-muted/30',
                              )}
                            >
                              <span
                                aria-hidden="true"
                                className={cn(
                                  'flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors duration-200',
                                  item.completada ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card',
                                )}
                              >
                                {item.completada && <Check className="h-3.5 w-3.5 animate-in zoom-in-50 duration-150" strokeWidth={3} />}
                              </span>
                              <span className={cn('min-w-0 flex-1 truncate transition-colors', item.completada ? 'text-muted-foreground line-through' : 'font-medium text-foreground')}>
                                {item.tarea}
                              </span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    </section>
                  );
                })
              )}
            </div>
          )}

          {tab === 'bitacora' && (
            <div className="flex flex-col gap-5">
              <form onSubmit={handleAgregarNota} className="flex gap-2">
                <Input
                  value={nuevaNota}
                  onChange={(e) => setNuevaNota(e.target.value)}
                  placeholder="Registrar llamada, acuerdo o avance…"
                  maxLength={TEXT_LIMITS.comentarioCorto}
                  aria-label="Nueva nota de bitácora"
                  className={cn(CONTROL, 'flex-1')}
                />
                <Button type="submit" disabled={!nuevaNota.trim()} className="h-10 gap-2"><Send className="h-4 w-4" />Registrar</Button>
              </form>
              {(!oportunidad.bitacora || oportunidad.bitacora.length === 0) ? (
                <p className="py-8 text-center text-sm text-muted-foreground">No hay notas en la bitácora aún.</p>
              ) : (
                <ol className="relative ml-3 border-l border-border">
                  {[...oportunidad.bitacora]
                    .sort((x, y) => new Date(y.fecha).getTime() - new Date(x.fecha).getTime())
                    .map((nota, indice) => (
                      <li key={nota.id} className="relative pb-4 pl-6 last:pb-0 animate-in fade-in-0 slide-in-from-bottom-1 fill-mode-backwards" style={{ animationDelay: `${Math.min(indice, 8) * 30}ms` }}>
                        <span className="absolute -left-[5px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-card bg-primary" aria-hidden="true" />
                        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                          <span className="text-sm font-medium text-foreground">{nombreUsuario(nota.usuario)}</span>
                          <time className="text-[11px] tabular-nums text-muted-foreground" dateTime={nota.fecha}>
                            {new Date(nota.fecha).toLocaleString('es-CO', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })}
                          </time>
                        </div>
                        <p className="mt-0.5 whitespace-pre-line text-sm text-muted-foreground">{nota.comentario}</p>
                      </li>
                    ))}
                </ol>
              )}
            </div>
          )}

          {tab === 'vacantes' && (
            <div className="flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm text-muted-foreground">Requerimientos puntuales derivados de esta oportunidad.</p>
                <Button type="button" className="h-9 gap-1.5" onClick={() => setCrearVacanteOpen(true)}>
                  <Plus className="h-4 w-4" />
                  Nueva vacante
                </Button>
              </div>
              {vacantesDeEstaOportunidad.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted-foreground">Todavía no se ha registrado ninguna vacante para esta oportunidad.</p>
              ) : (
                <ul className="overflow-hidden rounded-xl border border-border divide-y divide-border/70">
                  {vacantesDeEstaOportunidad.map((v) => (
                    <li key={v.id}>
                      <button
                        type="button"
                        onClick={() => setVacanteEditar(v)}
                        className="group flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/30"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-foreground">{v.titulo}</p>
                          <p className="text-xs text-muted-foreground">{v.cantidadVacantes} {v.cantidadVacantes === 1 ? 'vacante' : 'vacantes'} · {v.modalidadTrabajo}</p>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <span className={cn('inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold', ESTADO_VACANTE_STYLES[v.estado].badge)}>{v.estado}</span>
                          <ChevronRight className="h-4 w-4 text-transparent transition-colors group-hover:text-muted-foreground" aria-hidden="true" />
                        </div>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {tab === 'vinculaciones' && (
            <ul className="overflow-hidden rounded-xl border border-border divide-y divide-border/70">
              {vinculacionesDeEstaOportunidad.map((v) => (
                <li key={v.id} className="flex items-center justify-between gap-3 px-4 py-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <UserCheck className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-foreground">{v.candidatoNombre}</p>
                      <p className="truncate text-xs text-muted-foreground">{v.vacanteTitulo}</p>
                    </div>
                  </div>
                  <span className={cn('shrink-0 inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold', ESTADO_VINCULACION_STYLES[v.estado].badge)}>{v.estado}</span>
                </li>
              ))}
            </ul>
          )}

          {tab === 'actividades' && (
            <ActividadesTareasPanel entidadTipo="Oportunidad" entidadId={oportunidad.id} entidadNombre={oportunidad.nombre} invitadoSugerido={oportunidad.contactoEmail} />
          )}

          {tab === 'documentos' && (
            <DocumentosFormalizacionPanel entidadTipo="Oportunidad" entidadId={oportunidad.id} entidadNombre={oportunidad.nombre} />
          )}

          {tab === 'historial' && (
            <HistorialTimeline entidadId={oportunidad.id} emptyMessage="Todavía no hay eventos de auditoría para esta oportunidad." />
          )}
        </div>

        {/* Pie fijo */}
        <footer className="flex shrink-0 flex-col-reverse gap-3 border-t border-border bg-muted/30 px-6 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-muted-foreground">
            {tab === 'info'
              ? hayCambios
                ? <span className="font-medium text-foreground">Tienes cambios sin guardar</span>
                : soloLectura ? textoSoloLectura('oportunidades', permisos.funcion) : 'Sin cambios pendientes'
              : 'Los cambios de esta pestaña se guardan al instante'}
          </p>
          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)} className="h-10 px-4">Cerrar</Button>
            {tab === 'info' && (
              <Button type="button" disabled={isSaving || !hayCambios || soloLectura} onClick={() => handleGuardarCambios()} className="h-10 min-w-[150px] gap-2 shadow-sm">
                {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
                {isSaving ? 'Guardando…' : 'Guardar cambios'}
              </Button>
            )}
          </div>
        </footer>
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

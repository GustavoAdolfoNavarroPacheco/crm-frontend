import { useEffect, useRef, useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Handshake, Loader2 } from 'lucide-react';
import { toast } from '@/lib/toast';
import { useAuth } from '@/contexts/AuthContext';
import { useData } from '@/contexts/DataContext';
import { HistorialTimeline } from './HistorialTimeline';
import { ActividadesTareasPanel } from './ActividadesTareasPanel';
import { DocumentosFormalizacionPanel } from './DocumentosFormalizacionPanel';
import { EnviarCorreoDialog } from './EnviarCorreoDialog';
import { InformacionOportunidad } from './oportunidad/InformacionOportunidad';
import { BitacoraOportunidad, ChecklistOportunidad, VacantesOportunidad, VinculacionesOportunidad } from './oportunidad/PestanasSecundariasOportunidad';
import { registrarEventoHistorial } from '../data/historialStore';
import {
  OportunidadTechLeap,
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
import { Vacante } from '../data/vacantesData';
import { useVacantesTechLeap } from '../data/vacantesStore';
import { useVinculacionesTechLeap } from '../data/vinculacionesStore';
import { VacanteDialog } from './VacanteDialog';
import { cn } from '@/lib/utils';
import { puedeVerValoresComercialesTechLeap } from '@/lib/permissions';
import { useHorizontalSlidingIndicator } from '@/hooks/useHorizontalSlidingIndicator';
import { useRequisitosPendientes } from '../hooks/useRequisitosPendientes';
import { useFormularioOportunidad } from '../hooks/useFormularioOportunidad';
import { requisitosOportunidad, RequisitosPendientesError } from '../data/requisitosEtapaTechLeap';
import { usePermisosEscrituraTechLeap, textoSoloLectura } from '../hooks/usePermisosEscrituraTechLeap';

type PestanaOportunidad = 'info' | 'checklist' | 'bitacora' | 'actividades' | 'documentos' | 'vacantes' | 'vinculaciones' | 'historial';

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

  const form = useFormularioOportunidad(oportunidad);

  // Cada vez que se abre, empieza en "Información" (antes quedaba en la última pestaña vista).
  useEffect(() => {
    if (open) setTab('info');
  }, [open, oportunidad?.id]);

  if (!oportunidad) return null;

  const estiloEtapa = ETAPA_TECH_LEAP_COLOR[oportunidad.etapa] ?? ETAPA_TECH_LEAP_COLOR_FALLBACK;

  const handleGuardarCambios = async (omitir = false) => {
    form.setIntentadoMotivo(true);
    if (form.faltaMotivo) {
      toast.error('Escribe el motivo del cambio de estado.');
      return;
    }
    // Requisitos para avanzar de etapa, comprobados ANTES de guardar nada, con los valores que
    // se están editando en el formulario (no con los guardados).
    const oportunidadEditada = { ...oportunidad, valorEstimado: Number(form.valorEstimado) || 0, modalidad: form.modalidad };
    if (!omitir && form.etapa !== oportunidad.etapa) {
      const faltantes = requisitosOportunidad(oportunidadEditada, form.etapa);
      if (faltantes.length > 0) {
        manejarRequisitos(new RequisitosPendientesError(faltantes), () => handleGuardarCambios(true));
        return;
      }
    }
    try {
      setIsSaving(true);
      const nuevoEstadoTechLeap = form.nuevoEstadoTechLeap;
      await actualizarOportunidadTechLeap(oportunidad.id, {
        valorEstimado: Number(form.valorEstimado) || 0,
        modalidad: form.modalidad,
        estadoTechLeap: nuevoEstadoTechLeap,
        observaciones: form.observaciones.trim(),
        responsable: form.responsableAsignado || oportunidad.responsable,
        canalProspeccion: form.canalProspeccion === 'none' ? undefined : form.canalProspeccion,
      });
      if (form.etapa !== oportunidad.etapa) {
        await cambiarEtapaOportunidadTechLeap(oportunidadEditada, form.etapa, responsable, form.motivoCambio.trim(), { omitirRequisitos: omitir });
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
          motivo: form.motivoCambio.trim(),
        });
      }
      form.reiniciarMotivo();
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

  const handleAgregarNota = async (nota: string): Promise<boolean> => {
    try {
      await agregarNotaBitacoraTechLeap(oportunidad, nota, 'Comercial');
      toast.success('Nota agregada a la bitácora');
      return true;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('Error al agregar nota', { description: message });
      return false;
    }
  };

  const checklistTotal = oportunidad.checklist?.length || 0;
  const pctChecklist = checklistTotal > 0 ? Math.round(((oportunidad.checklist?.filter((c) => c.completada).length || 0) / checklistTotal) * 100) : 0;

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
                <div className="mt-1.5 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                  <span className={cn('inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold', estiloEtapa.badge)}>
                    {oportunidad.etapa}
                  </span>
                  <span className="truncate">{oportunidad.empresaNombre}</span>
                  <span aria-hidden="true">·</span>
                  <span>{oportunidad.modalidad}</span>
                </div>
              </DialogDescription>
            </div>
            <div className="shrink-0 text-right">
              <p className="text-xs text-muted-foreground">Valor estimado</p>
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
                      'relative z-10 flex h-8 items-center gap-1.5 whitespace-nowrap rounded-md px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      activa ? 'text-foreground' : 'text-muted-foreground hover:text-foreground',
                    )}
                  >
                    {p.etiqueta}
                    {p.contador !== undefined && (
                      <span className={cn('rounded-full px-1.5 text-xs font-semibold tabular-nums', activa ? 'bg-primary/15 text-primary' : 'bg-muted text-muted-foreground')}>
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
            <InformacionOportunidad
              oportunidad={oportunidad}
              form={form}
              asignables={asignables}
              puedeVerValores={puedeVerValores}
              estaCerrada={estaCerrada}
              onEnviarCorreo={() => setEnviarCorreoOpen(true)}
            />
          )}

          {tab === 'checklist' && <ChecklistOportunidad oportunidad={oportunidad} onAlternar={handleToggleChecklist} />}

          {tab === 'bitacora' && <BitacoraOportunidad oportunidad={oportunidad} nombreUsuario={nombreUsuario} onAgregar={handleAgregarNota} />}

          {tab === 'vacantes' && <VacantesOportunidad vacantes={vacantesDeEstaOportunidad} onCrear={() => setCrearVacanteOpen(true)} onEditar={setVacanteEditar} />}

          {tab === 'vinculaciones' && <VinculacionesOportunidad vinculaciones={vinculacionesDeEstaOportunidad} />}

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
              ? form.hayCambios
                ? <span className="font-medium text-foreground">Tienes cambios sin guardar</span>
                : soloLectura ? textoSoloLectura('oportunidades', permisos.funcion) : 'Sin cambios pendientes'
              : 'Los cambios de esta pestaña se guardan al instante'}
          </p>
          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)} className="h-10 px-4">Cerrar</Button>
            {tab === 'info' && (
              <Button type="button" disabled={isSaving || !form.hayCambios || soloLectura} onClick={() => handleGuardarCambios()} className="h-10 min-w-[150px] gap-2 shadow-sm">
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

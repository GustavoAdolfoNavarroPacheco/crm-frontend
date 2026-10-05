import { useEffect, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Loader2 } from 'lucide-react';
import { EtiquetaEstado } from './pagina/EtiquetaEstado';
import { PestanasDialogo, type PestanaDialogo } from '@/components/shared/formulario/PestanasDialogo';
import { FormularioDialogo } from '@/components/shared/formulario/FormularioDialogo';
import { MetaEncabezado, PESTANAS_BAJO_META } from '@/components/shared/formulario/MetaEncabezado';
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
import { puedeVerValoresComercialesTechLeap } from '@/lib/permissions';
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

  const pestanas: PestanaDialogo<PestanaOportunidad>[] = [
    { clave: 'info', etiqueta: 'Información', visible: true },
    { clave: 'checklist', etiqueta: 'Checklist', contador: `${pctChecklist}%`, visible: true },
    { clave: 'bitacora', etiqueta: 'Bitácora', contador: oportunidad.bitacora?.length || 0, visible: true },
    { clave: 'actividades', etiqueta: 'Actividades', visible: true },
    { clave: 'documentos', etiqueta: 'Documentos', visible: true },
    { clave: 'vacantes', etiqueta: 'Vacantes', contador: vacantesDeEstaOportunidad.length, visible: oportunidad.etapa === 'Ganada' },
    { clave: 'vinculaciones', etiqueta: 'Vinculaciones', contador: vinculacionesDeEstaOportunidad.length, visible: vinculacionesDeEstaOportunidad.length > 0 },
    { clave: 'historial', etiqueta: 'Historial', visible: true },
  ];

  // Enter dentro de un campo envía el formulario: solo guarda en «Información».
  const guardarDeshabilitado = isSaving || !form.hayCambios || soloLectura;
  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (tab === 'info' && !guardarDeshabilitado) void handleGuardarCambios();
  };

  const notaPie = tab === 'info'
    ? form.hayCambios ? 'Tienes cambios sin guardar' : soloLectura ? textoSoloLectura('oportunidades', permisos.funcion) : 'Sin cambios pendientes'
    : 'Los cambios de esta pestaña se guardan al instante';

  const botonCerrar = <Button key="cerrar" type="button" variant="ghost" onClick={() => onOpenChange(false)} className="h-10 px-4">Cerrar</Button>;
  const acciones = tab === 'info'
    ? (
      <>
        {botonCerrar}
        <Button key="guardar" type="submit" disabled={guardarDeshabilitado} className="h-10 min-w-[150px] gap-2 px-5 shadow-sm">
          {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
          {isSaving ? 'Guardando…' : 'Guardar cambios'}
        </Button>
      </>
    )
    : botonCerrar;

  return (
    <FormularioDialogo
      open={open}
      onOpenChange={onOpenChange}
      minimo
      sobretitulo="Oportunidad"
      titulo={oportunidad.nombre}
      descripcion={
        <MetaEncabezado
          estado={<EtiquetaEstado estilo={estiloEtapa.badge}>{oportunidad.etapa}</EtiquetaEstado>}
          empresa={oportunidad.empresaNombre}
        >
          <span>{oportunidad.modalidad}</span>
          <span className="font-medium tabular-nums text-foreground" title="Valor estimado">
            <span className="sr-only">Valor estimado: </span>
            {puedeVerValores ? formatMonedaCop(oportunidad.valorEstimado) : '•••••'}
          </span>
        </MetaEncabezado>
      }
      tamano="lg"
      altura="alta"
      pestanas={<PestanasDialogo pestanas={pestanas} activa={tab} onCambiar={setTab} etiqueta="Secciones de la oportunidad" className={PESTANAS_BAJO_META} />}
      onSubmit={handleSubmit}
      textoEnviar="Guardar cambios"
      acciones={acciones}
      notaPie={notaPie}
      extra={
        <>
          {dialogoRequisitos}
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
        </>
      }
    >
      <div key={tab} className="animate-in fade-in-0 duration-200 motion-reduce:animate-none">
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
    </FormularioDialogo>
  );
}

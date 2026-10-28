import { clienteEsFormal, faltaClienteFormal, motivoValido } from '../reglas/requisitos';
import { HistorialTimeline } from './HistorialTimeline';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { AlertTriangle, CheckCircle2, Loader2, Pencil, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CurrencyInput } from '@/components/ui/CurrencyInput';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { CampoFormulario, FilaFormulario, FormularioDialogo, SeccionFormulario } from '@/components/shared/formulario/FormularioDialogo';
import { CONTROL, CONTROL_AREA, CONTROL_SELECT } from '@/components/shared/formulario/estilos';
import { DatosLectura } from '@/components/shared/formulario/DatosLectura';
import { DetalleDosColumnas } from '@/components/shared/formulario/DetalleDosColumnas';
import { InputFecha } from '@/components/shared/formulario/InputFecha';
import { MetaEncabezado } from '@/components/shared/formulario/MetaEncabezado';
import { PestanasDialogo, type PestanaDialogo } from '@/components/shared/formulario/PestanasDialogo';
import { toast } from '@/lib/toast';
import { cn } from '@/lib/utils';
import { fechaLegible } from '@/lib/fechaLegible';
import { TEXT_LIMITS, dateInputMaxYearsFromNow } from '@/lib/validation';
import { useAuth } from '@/contexts/AuthContext';
import { useData } from '@/contexts/DataContext';
import { puedeEliminarTechLeap } from '@/lib/permissions';
import { ClienteDialog } from '@/features/clientes/components/ClienteDialog';
import { DIAS_ALERTA_FIN_VINCULACION } from '../data/alertasTechLeapData';
import { usePermisosSensiblesTechLeap } from '../hooks/usePermisosSensiblesTechLeap';
import {
  Vinculacion,
  EstadoVinculacion,
  ESTADOS_VINCULACION,
  ESTADO_VINCULACION_STYLES,
  PERIODICIDADES_FACTURACION,
  PeriodicidadFacturacion,
} from '../data/vinculacionesData';
import { actualizarVinculacionTechLeap, cambiarEstadoVinculacionTechLeap, eliminarVinculacionTechLeap, useVinculacionesTechLeap } from '../data/vinculacionesStore';
import { formatMonedaCop } from '../data/oportunidadesData';
import { EtiquetaEstado } from './pagina/EtiquetaEstado';
import { ActividadesTareasPanel } from './ActividadesTareasPanel';
import { DocumentosFormalizacionPanel } from './DocumentosFormalizacionPanel';
import { FacturacionVinculacionPanel } from './FacturacionVinculacionPanel';
import { AvisoSoloLectura } from './AvisoSoloLectura';
import { useRequisitosPendientes } from '../hooks/useRequisitosPendientes';
import { usePermisosEscrituraTechLeap, textoSoloLectura } from '../hooks/usePermisosEscrituraTechLeap';

type PestanaVinculacion = 'detalles' | 'facturacion' | 'actividades' | 'documentos' | 'historial';

interface VinculacionDetalleDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  vinculacion: Vinculacion | null;
}

/** Valores del formulario a partir de lo guardado. */
function formDeVinculacion(v: Vinculacion) {
  return {
    estado: v.estado,
    valorAcordado: v.valorAcordado || 0,
    fechaInicioFacturacion: v.fechaInicioFacturacion || '',
    periodicidad: (v.periodicidadFacturacion || 'Mensual') as PeriodicidadFacturacion,
    fechaFin: v.fechaFin || '',
    observaciones: v.observaciones || '',
  };
}
type FormVinculacion = ReturnType<typeof formDeVinculacion>;

const FORM_VACIO: FormVinculacion = { estado: 'Pendiente de documentos', valorAcordado: 0, fechaInicioFacturacion: '', periodicidad: 'Mensual', fechaFin: '', observaciones: '' };

export function VinculacionDetalleDialog({ open, onOpenChange, vinculacion }: VinculacionDetalleDialogProps) {
  const { currentUser, roles } = useAuth();
  const { getClientesByEmpresa, allowedUsers } = useData();
  const responsable = currentUser?.email || 'Sistema';
  const miFuncion = allowedUsers.find((u) => u.email.toLowerCase() === responsable.toLowerCase())?.funcionTechLeap;
  const puedeEliminar = puedeEliminarTechLeap(roles, miFuncion);
  // Valor acordado, periodicidad e inicio de facturación: Comercial, Líderes, Financiera y Administrativa/Jurídica.
  const puedeVerValores = usePermisosSensiblesTechLeap().valoresVinculacion;
  const nombreDe = (correo: string) => allowedUsers.find((u) => u.email.toLowerCase() === correo.toLowerCase())?.nombre?.trim() || correo;

  // Al guardar el diálogo sigue abierto: se lee la vinculación en vivo para mostrar lo recién guardado.
  const vinculacionesVivas = useVinculacionesTechLeap(open && !!vinculacion);
  const actual = vinculacion ? (vinculacionesVivas.find((v) => v.id === vinculacion.id) ?? vinculacion) : null;

  const [tab, setTab] = useState<PestanaVinculacion>('detalles');
  const [editando, setEditando] = useState(false);
  const [pestanaPendiente, setPestanaPendiente] = useState<PestanaVinculacion | null>(null);
  const [form, setForm] = useState<FormVinculacion>(FORM_VACIO);
  // Motivo del cambio de estado (solo si el estado cambia) — va al historial.
  const [motivo, setMotivo] = useState('');
  const [intentadoMotivo, setIntentadoMotivo] = useState(false);
  const { manejarRequisitos, dialogoRequisitos } = useRequisitosPendientes();
  const permisos = usePermisosEscrituraTechLeap();
  const [guardando, setGuardando] = useState(false);
  // Diálogo del cliente: crearlo, o completar su RUT y Cámara de Comercio (G-10).
  const [clienteDialogo, setClienteDialogo] = useState<'crear' | 'completar' | null>(null);
  const [eliminarOpen, setEliminarOpen] = useState(false);
  const contenidoRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open || !vinculacion) return;
    setForm(formDeVinculacion(vinculacion));
    setMotivo('');
    setIntentadoMotivo(false);
    setTab('detalles');
    setEditando(false);
    setPestanaPendiente(null);
  }, [open, vinculacion]);

  // Al pasar a editar, el primer campo recibe el foco.
  useEffect(() => {
    if (!editando) return;
    const id = requestAnimationFrame(() => {
      contenidoRef.current?.querySelector<HTMLElement>('input:not([disabled]):not([type=hidden]), textarea:not([disabled]), button[role=combobox]:not([disabled])')?.focus();
    });
    return () => cancelAnimationFrame(id);
  }, [editando, tab]);

  // El Cliente formal es el que tiene el RUT y la Cámara de Comercio adjuntos (clienteEsFormal). Si la empresa tiene un Cliente pero sin ellos,
  // se le pide completarlos en vez de crear otro.
  const clientesDeLaEmpresa = useMemo(
    () => (actual ? getClientesByEmpresa(actual.empresaId) : []),
    [actual, getClientesByEmpresa],
  );
  const clienteFormal = clientesDeLaEmpresa.find((c) => clienteEsFormal(c));
  const clienteDeLaEmpresa = clienteFormal ?? clientesDeLaEmpresa[0];

  if (!vinculacion || !actual) return null;

  const esStaffing = actual.modalidad === 'Staffing';
  // Mismo criterio que firestore.rules (vinculacionEstaCerrada): una vez Vinculado/Finalizado,
  // las condiciones de facturación quedan bloqueadas — el estado en sí se puede seguir cambiando.
  const estaCerrada = actual.estado === 'Vinculado' || actual.estado === 'Finalizado';
  const cambioDeEstadoPendiente = form.estado !== actual.estado;
  // "Listo para vinculación" exige que la empresa ya tenga un Cliente formal (RUT / Cámara de
  // Comercio) — ver especificación §5.6/§6.2. Se bloquea el guardado en vez de crear el
  // Cliente automáticamente, porque `addCliente()` requiere datos de contacto (nombre, cédula,
  // celular) que esta pantalla no captura.
  const requiereClienteYNoExiste = faltaClienteFormal(form.estado, !!clienteFormal);
  const faltaMotivo = cambioDeEstadoPendiente && !motivoValido(motivo);

  const hayCambiosSinGuardar = (() => {
    if (!editando) return false;
    const guardado = formDeVinculacion(actual);
    return (Object.keys(guardado) as (keyof FormVinculacion)[]).some((k) => form[k] !== guardado[k]) || motivo.trim() !== '';
  })();

  /** Deja el formulario como está guardado y sale del modo edición. */
  const descartarCambios = () => {
    setForm(formDeVinculacion(actual));
    setMotivo('');
    setIntentadoMotivo(false);
    setEditando(false);
  };

  const iniciarEdicion = () => {
    descartarCambios();
    setEditando(true);
  };

  const cambiarPestana = (nueva: PestanaVinculacion) => {
    if (nueva === tab) return;
    if (hayCambiosSinGuardar) {
      setPestanaPendiente(nueva);
      return;
    }
    descartarCambios();
    setTab(nueva);
  };

  const handleGuardarCambios = async (omitir = false) => {
    if (requiereClienteYNoExiste) {
      toast.error(clienteDeLaEmpresa ? 'El Cliente de esta empresa todavía no tiene el RUT y la Cámara de Comercio adjuntos.' : 'Esta empresa todavía no tiene un Cliente formal registrado.', {
        description: clienteDeLaEmpresa
          ? 'Adjúntalos en el Cliente para poder avanzar a "Listo para vinculación".'
          : 'Créalo primero, con su RUT y su Cámara de Comercio, para poder avanzar a "Listo para vinculación".',
      });
      return;
    }
    if (faltaMotivo) {
      setIntentadoMotivo(true);
      toast.error('Escribe el motivo del cambio de estado (mínimo 3 caracteres).');
      return;
    }

    setGuardando(true);
    try {
      const camposFormulario: Partial<Vinculacion> = {
        observaciones: form.observaciones.trim() || undefined,
        fechaFin: form.fechaFin || undefined,
        clienteId: clienteFormal?.id ?? clienteDeLaEmpresa?.id ?? actual.clienteId,
        // Las condiciones económicas solo se envían a quien puede verlas: viven en un documento de valores aparte.
        ...(esStaffing && puedeVerValores
          ? {
              valorAcordado: Number(form.valorAcordado) || 0,
              fechaInicioFacturacion: form.fechaInicioFacturacion || undefined,
              periodicidadFacturacion: form.periodicidad,
            }
          : {}),
      };

      if (cambioDeEstadoPendiente) {
        // Una sola escritura a Firestore: el cambio de estado y los campos del formulario
        // van en el mismo updateItem (ver cambiarEstadoVinculacionTechLeap).
        await cambiarEstadoVinculacionTechLeap(actual, form.estado, responsable, motivo, camposFormulario, { omitirRequisitos: omitir });
      } else {
        await actualizarVinculacionTechLeap(actual, camposFormulario, responsable);
      }

      toast.success('Vinculación actualizada');
      setMotivo('');
      setIntentadoMotivo(false);
      setEditando(false);
    } catch (err) {
      if (manejarRequisitos(err, () => handleGuardarCambios(true))) return;
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('Error al actualizar la vinculación', { description: message });
    } finally {
      setGuardando(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (tab === 'detalles' && editando) void handleGuardarCambios();
  };

  const confirmEliminar = async () => {
    try {
      await eliminarVinculacionTechLeap(actual, responsable);
      toast.success('Proceso de vinculación eliminado');
      onOpenChange(false);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('Error al eliminar la vinculación', { description: message });
      throw err;
    }
  };

  // ── Campos ──
  const fEstado = (
    <CampoFormulario id="vin-estado" label="Estado" error={requiereClienteYNoExiste && (clienteDeLaEmpresa ? 'No se puede guardar hasta adjuntar el RUT y la Cámara de Comercio al Cliente de esta empresa.' : 'No se puede guardar hasta crear el Cliente de esta empresa.')}>
      <Select value={form.estado} onValueChange={(v) => setForm((f) => ({ ...f, estado: v as EstadoVinculacion }))}>
        <SelectTrigger id="vin-estado" className={CONTROL_SELECT}><SelectValue /></SelectTrigger>
        <SelectContent>
          {ESTADOS_VINCULACION.map((e) => <SelectItem key={e} value={e}>{e}</SelectItem>)}
        </SelectContent>
      </Select>
    </CampoFormulario>
  );

  const fMotivo = cambioDeEstadoPendiente && !requiereClienteYNoExiste && (
    <CampoFormulario
      id="vin-motivo"
      label={`Motivo del cambio a «${form.estado}»`}
      requerido
      error={intentadoMotivo && faltaMotivo && 'El motivo es obligatorio para cambiar el estado (mínimo 3 caracteres).'}
      className="animate-in fade-in-0 slide-in-from-top-1 duration-200"
    >
      <Textarea
        id="vin-motivo"
        value={motivo}
        onChange={(e) => setMotivo(e.target.value)}
        placeholder="Por qué cambia; queda en el historial con tu nombre y la fecha."
        maxLength={TEXT_LIMITS.comentarioCorto}
        aria-invalid={intentadoMotivo && faltaMotivo}
        className={cn(CONTROL_AREA, 'min-h-[72px]')}
      />
    </CampoFormulario>
  );

  const fFechaFin = (
    <CampoFormulario id="vin-fin" label="Finalización prevista" ayuda={`Opcional. Avisa a Comercial, líderes y Jurídica ${DIAS_ALERTA_FIN_VINCULACION} días antes.`}>
      <InputFecha id="vin-fin" value={form.fechaFin} onChange={(e) => setForm((f) => ({ ...f, fechaFin: e.target.value }))} />
    </CampoFormulario>
  );

  const fObservaciones = (
    <CampoFormulario id="vin-observaciones" label="Observaciones">
      <Textarea
        id="vin-observaciones"
        value={form.observaciones}
        onChange={(e) => setForm((f) => ({ ...f, observaciones: e.target.value }))}
        placeholder="Notas de formalización, acuerdos o pendientes…"
        maxLength={TEXT_LIMITS.comentarioLargo}
        className={cn(CONTROL_AREA, 'min-h-[112px]')}
      />
    </CampoFormulario>
  );

  const fValor = (
    <CampoFormulario id="vin-valor" label="Valor acordado (COP)">
      <CurrencyInput
        id="vin-valor"
        value={form.valorAcordado}
        onChange={(val) => setForm((f) => ({ ...f, valorAcordado: val }))}
        disabled={estaCerrada}
        className={cn(CONTROL, 'font-semibold tabular-nums disabled:opacity-70')}
      />
    </CampoFormulario>
  );

  const fInicioFacturacion = (
    <CampoFormulario id="vin-inicio" label="Inicio de facturación">
      <InputFecha
        id="vin-inicio"
        value={form.fechaInicioFacturacion}
        onChange={(e) => setForm((f) => ({ ...f, fechaInicioFacturacion: e.target.value }))}
        max={dateInputMaxYearsFromNow(3)}
        disabled={estaCerrada}
      />
    </CampoFormulario>
  );

  const fPeriodicidad = (
    <CampoFormulario id="vin-periodicidad" label="Periodicidad">
      <Select value={form.periodicidad} onValueChange={(v) => setForm((f) => ({ ...f, periodicidad: v as PeriodicidadFacturacion }))} disabled={estaCerrada}>
        <SelectTrigger id="vin-periodicidad" className={cn(CONTROL_SELECT, 'disabled:opacity-70')}><SelectValue /></SelectTrigger>
        <SelectContent>
          {PERIODICIDADES_FACTURACION.map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}
        </SelectContent>
      </Select>
    </CampoFormulario>
  );

  // ── «Detalles»: seguimiento y notas a la izquierda; cliente formal y condiciones de facturación en la ficha lateral ──
  const guardado = formDeVinculacion(actual);
  const textoLectura = (texto: string) => (
    texto.trim() ? <p className="whitespace-pre-wrap wrap-break-word text-sm leading-relaxed text-foreground">{texto}</p> : <p className="text-sm text-muted-foreground">—</p>
  );

  const columnaPrincipal = (
    <>
      <SeccionFormulario titulo="Seguimiento">
        {editando ? (
          <>
            {fEstado}
            {fMotivo}
            <FilaFormulario>{fFechaFin}</FilaFormulario>
          </>
        ) : (
          <DatosLectura
            apilado
            columnas={2}
            datos={[
              { etiqueta: 'Estado', valor: <EtiquetaEstado estilo={ESTADO_VINCULACION_STYLES[actual.estado].badge}>{actual.estado}</EtiquetaEstado> },
              { etiqueta: 'Finalización prevista', valor: guardado.fechaFin ? fechaLegible(guardado.fechaFin) : null },
            ]}
          />
        )}
      </SeccionFormulario>
      <SeccionFormulario titulo="Notas">
        {editando ? fObservaciones : textoLectura(guardado.observaciones)}
      </SeccionFormulario>
    </>
  );

  const columnaLateral = (
    <>
      <SeccionFormulario titulo="Cliente formal">
        {clienteFormal ? (
          <p className="flex items-start gap-2 text-sm text-muted-foreground">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            <span>
              <span className="font-medium text-foreground">{actual.empresaNombre}</span> ya tiene un Cliente formal, con RUT y Cámara de Comercio
              (contacto: {clienteFormal.nombre || clienteFormal.contacto || '—'}).
            </span>
          </p>
        ) : clienteDeLaEmpresa ? (
          <>
            <p className="flex items-start gap-2 text-sm text-amber-700 dark:text-amber-400">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              El Cliente de esta empresa (contacto: {clienteDeLaEmpresa.nombre || clienteDeLaEmpresa.contacto || '—'}) aún no tiene el RUT y la Cámara de Comercio adjuntos.
            </p>
            {permisos.vinculaciones && (
              <Button type="button" variant="outline" size="sm" className="h-8 self-start text-xs" onClick={() => setClienteDialogo('completar')}>
                Adjuntar documentos
              </Button>
            )}
          </>
        ) : (
          <>
            <p className="flex items-start gap-2 text-sm text-amber-700 dark:text-amber-400">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              Esta empresa aún no tiene Cliente (RUT / Cámara de Comercio) registrado.
            </p>
            {permisos.vinculaciones && (
              <Button type="button" variant="outline" size="sm" className="h-8 self-start text-xs" onClick={() => setClienteDialogo('crear')}>
                Crear Cliente
              </Button>
            )}
          </>
        )}
      </SeccionFormulario>
      {esStaffing && puedeVerValores && (
        <SeccionFormulario
          titulo="Facturación (Staffing)"
          descripcion={estaCerrada
            ? `Bloqueadas: el proceso ya está ${actual.estado.toLowerCase()}.`
            : 'Se usan para generar la factura al pasar a «Vinculado».'}
        >
          {editando ? (
            <>
              {fValor}
              <FilaFormulario>{fInicioFacturacion}{fPeriodicidad}</FilaFormulario>
            </>
          ) : (
            <DatosLectura
              apilado
              columnas={2}
              datos={[
                { etiqueta: 'Valor acordado', valor: guardado.valorAcordado ? formatMonedaCop(guardado.valorAcordado) : null, completo: true },
                { etiqueta: 'Inicio de facturación', valor: guardado.fechaInicioFacturacion ? fechaLegible(guardado.fechaInicioFacturacion) : null },
                { etiqueta: 'Periodicidad', valor: guardado.periodicidad },
              ]}
            />
          )}
        </SeccionFormulario>
      )}
    </>
  );

  const pestanas: PestanaDialogo<PestanaVinculacion>[] = [
    { clave: 'detalles', etiqueta: 'Detalles' },
    { clave: 'facturacion', etiqueta: 'Facturación', visible: esStaffing && puedeVerValores },
    { clave: 'actividades', etiqueta: 'Actividades' },
    { clave: 'documentos', etiqueta: 'Documentos' },
    { clave: 'historial', etiqueta: 'Historial', contador: actual.historialEstados?.length || 0 },
  ];

  const contenido = (
    <div ref={contenidoRef} key={`${tab}-${editando}`} className="flex flex-col gap-4 animate-in fade-in-0 duration-200 motion-reduce:animate-none">
      {tab === 'detalles' && (
        <>
          {!permisos.vinculaciones && <AvisoSoloLectura texto={textoSoloLectura('vinculaciones', permisos.funcion)} />}
          <DetalleDosColumnas principal={columnaPrincipal} lateral={columnaLateral} etiquetaLateral="Cliente formal y facturación" />
        </>
      )}

      {tab === 'facturacion' && esStaffing && puedeVerValores && (
        <FacturacionVinculacionPanel vinculacion={actual} soloLectura={!permisos.facturacion} avisoSoloLectura={textoSoloLectura('la facturación', permisos.funcion)} />
      )}

      {tab === 'actividades' && <ActividadesTareasPanel entidadTipo="Vinculacion" entidadId={actual.id} entidadNombre={actual.candidatoNombre} />}

      {tab === 'documentos' && <DocumentosFormalizacionPanel entidadTipo="Vinculacion" entidadId={actual.id} entidadNombre={actual.candidatoNombre} />}

      {tab === 'historial' && (
        actual.historialEstados?.length ? (
          <ol className="flex flex-col gap-2">
            {actual.historialEstados.map((evt) => (
              <li key={evt.id} className="rounded-lg border border-border bg-card px-3.5 py-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <EtiquetaEstado estilo={ESTADO_VINCULACION_STYLES[evt.estado].badge}>{evt.estado}</EtiquetaEstado>
                  <time className="text-xs tabular-nums text-muted-foreground" dateTime={evt.fecha}>
                    {new Date(evt.fecha).toLocaleString('es-CO', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })}
                  </time>
                </div>
                <p className="mt-2 text-sm text-muted-foreground">
                  <span className="font-medium text-foreground">{nombreDe(evt.responsable)}</span>
                  {evt.motivo ? ` — ${evt.motivo}` : ''}
                </p>
              </li>
            ))}
          </ol>
        ) : (
          <p className="py-8 text-center text-sm text-muted-foreground">Todavía no hay cambios de estado registrados.</p>
        )
      )}
      {/* G-05: los cambios de datos (condiciones de facturación, fecha de fin, observaciones) quedan en el historial general, junto a los de estado. */}
      {tab === 'historial' && (
        <section aria-label="Cambios de datos">
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Cambios de datos</h3>
          <HistorialTimeline entidadId={actual.id} emptyMessage="Todavía no hay cambios de datos registrados." />
        </section>
      )}
    </div>
  );

  const botonCerrar = <Button key="cerrar" type="button" variant="ghost" onClick={() => onOpenChange(false)} className="h-10 px-4">Cerrar</Button>;
  // Los `key` distintos hacen que «Editar» (type=button) y «Guardar» (type=submit) sean botones distintos:
  // si React reutilizara el mismo, el clic en «Editar» enviaría el formulario al cambiar su tipo.
  const acciones = tab !== 'detalles'
    ? botonCerrar
    : editando
      ? (
        <>
          <Button key="cancelar" type="button" variant="ghost" onClick={descartarCambios} disabled={guardando} className="h-10 px-4">Cancelar</Button>
          <Button key="guardar" type="submit" disabled={guardando || requiereClienteYNoExiste || !permisos.vinculaciones} className="h-10 min-w-[140px] gap-2 px-5 shadow-xs">
            {guardando && <Loader2 className="h-4 w-4 animate-spin" />}
            {guardando ? 'Guardando…' : 'Guardar cambios'}
          </Button>
        </>
      )
      : (
        <>
          {botonCerrar}
          {permisos.vinculaciones && (
            <Button key="editar" type="button" variant="outline" onClick={iniciarEdicion} className="h-10 gap-2 px-4">
              <Pencil className="h-4 w-4" aria-hidden="true" /> Editar
            </Button>
          )}
        </>
      );
  const notaPie = tab === 'detalles'
    ? editando ? (hayCambiosSinGuardar ? 'Tienes cambios sin guardar' : 'Editando: los cambios se aplican al guardar') : undefined
    : tab === 'historial' ? '' : 'Los cambios de esta pestaña se guardan al instante';

  return (
    <>
      <FormularioDialogo
        open={open}
        onOpenChange={onOpenChange}
        minimo
        sobretitulo="Editar vinculación"
        titulo={actual.candidatoNombre}
        descripcion={
          <MetaEncabezado
            estado={<EtiquetaEstado estilo={ESTADO_VINCULACION_STYLES[actual.estado].badge}>{actual.estado}</EtiquetaEstado>}
            empresa={actual.empresaNombre}
          >
            <span className="min-w-0 truncate">{actual.vacanteTitulo}</span>
            <span>{actual.modalidad}</span>
          </MetaEncabezado>
        }
        accionesEncabezado={puedeEliminar ? (
          <button
            type="button"
            onClick={() => setEliminarOpen(true)}
            className="flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground outline-hidden transition-colors hover:bg-muted hover:text-destructive focus-visible:ring-2 focus-visible:ring-ring"
            title="Eliminar proceso de vinculación"
            aria-label="Eliminar proceso de vinculación"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        ) : undefined}
        tamano="lg"
        altura="alta"
        pestanas={<PestanasDialogo pestanas={pestanas} activa={tab} onCambiar={cambiarPestana} etiqueta="Secciones de la vinculación" />}
        onSubmit={handleSubmit}
        textoEnviar="Guardar cambios"
        acciones={acciones}
        notaPie={notaPie}
        extra={
          <>
            {dialogoRequisitos}
            <ConfirmDialog
              open={pestanaPendiente !== null}
              onOpenChange={(o) => { if (!o) setPestanaPendiente(null); }}
              title="Hay cambios sin guardar"
              description="Si cambias de pestaña ahora, lo que editaste se descartará."
              confirmLabel="Descartar cambios"
              cancelLabel="Seguir editando"
              onConfirm={() => {
                descartarCambios();
                if (pestanaPendiente) setTab(pestanaPendiente);
                setPestanaPendiente(null);
              }}
            />
            <ConfirmDialog
              open={eliminarOpen}
              onOpenChange={(o) => { if (!o) setEliminarOpen(false); }}
              title="Eliminar proceso de vinculación"
              description={`¿Estás seguro de eliminar el proceso de vinculación de "${actual.candidatoNombre}"? Esta acción no se puede deshacer.`}
              confirmLabel="Eliminar"
              onConfirm={confirmEliminar}
            />
          </>
        }
      >
        {contenido}
      </FormularioDialogo>

      {/* Fuera del diálogo: tiene su propio formulario y, anidado, su envío se propagaría al formulario de este. */}
      <ClienteDialog open={clienteDialogo !== null} onClose={() => setClienteDialogo(null)} cliente={clienteDialogo === 'completar' ? clienteDeLaEmpresa ?? null : null} empresaId={actual.empresaId} />
    </>
  );
}

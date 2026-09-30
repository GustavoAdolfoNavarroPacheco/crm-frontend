import { useEffect, useMemo, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { DIAS_ALERTA_FIN_VINCULACION } from '../data/alertasTechLeapData';
import { CurrencyInput } from '@/components/ui/CurrencyInput';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { AlertTriangle, Building2, Trash2, UserCheck } from 'lucide-react';
import { toast } from '@/lib/toast';
import { cn } from '@/lib/utils';
import { TEXT_LIMITS, dateInputMaxYearsFromNow } from '@/lib/validation';
import { useAuth } from '@/contexts/AuthContext';
import { useData } from '@/contexts/DataContext';
import { puedeEliminarTechLeap, puedeVerValoresVinculacionTechLeap } from '@/lib/permissions';
import {
  Vinculacion,
  EstadoVinculacion,
  ESTADOS_VINCULACION,
  ESTADO_VINCULACION_STYLES,
  PERIODICIDADES_FACTURACION,
  PeriodicidadFacturacion,
} from '../data/vinculacionesData';
import { actualizarVinculacionTechLeap, cambiarEstadoVinculacionTechLeap, eliminarVinculacionTechLeap } from '../data/vinculacionesStore';
import { ClienteDialog } from '@/features/clientes/components/ClienteDialog';
import { ActividadesTareasPanel } from './ActividadesTareasPanel';
import { DocumentosFormalizacionPanel } from './DocumentosFormalizacionPanel';
import { FacturacionVinculacionPanel } from './FacturacionVinculacionPanel';
import { useRequisitosPendientes } from '../hooks/useRequisitosPendientes';
import { usePermisosEscrituraTechLeap, textoSoloLectura } from '../hooks/usePermisosEscrituraTechLeap';

interface VinculacionDetalleDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  vinculacion: Vinculacion | null;
}

export function VinculacionDetalleDialog({ open, onOpenChange, vinculacion }: VinculacionDetalleDialogProps) {
  const { currentUser, roles } = useAuth();
  const { getClientesByEmpresa, allowedUsers } = useData();
  const responsable = currentUser?.email || 'Sistema';
  const miFuncion = allowedUsers.find((u) => u.email.toLowerCase() === responsable.toLowerCase())?.funcionTechLeap;
  const puedeEliminar = puedeEliminarTechLeap(roles, miFuncion);
  // Valor acordado y facturación: todas las funciones menos Operativo (Financiera los necesita).
  const puedeVerValores = puedeVerValoresVinculacionTechLeap(roles, miFuncion);

  const [tab, setTab] = useState<'info' | 'facturacion' | 'actividades' | 'documentos' | 'historial'>('info');
  const [nuevoEstado, setNuevoEstado] = useState<EstadoVinculacion>('Pendiente de documentos');
  const [motivo, setMotivo] = useState('');
  const [intentadoMotivo, setIntentadoMotivo] = useState(false);
  const [valorAcordado, setValorAcordado] = useState(0);
  const [fechaInicioFacturacion, setFechaInicioFacturacion] = useState('');
  const [periodicidad, setPeriodicidad] = useState<PeriodicidadFacturacion>('Mensual');
  const [fechaFin, setFechaFin] = useState('');
  const [observaciones, setObservaciones] = useState('');
  const { manejarRequisitos, dialogoRequisitos } = useRequisitosPendientes();
  const permisos = usePermisosEscrituraTechLeap();
  const [guardando, setGuardando] = useState(false);
  const [crearClienteOpen, setCrearClienteOpen] = useState(false);
  const [eliminarOpen, setEliminarOpen] = useState(false);

  useEffect(() => {
    if (!vinculacion) return;
    setNuevoEstado(vinculacion.estado);
    setMotivo('');
    setValorAcordado(vinculacion.valorAcordado || 0);
    setFechaInicioFacturacion(vinculacion.fechaInicioFacturacion || '');
    setPeriodicidad(vinculacion.periodicidadFacturacion || 'Mensual');
    setFechaFin(vinculacion.fechaFin || '');
    setObservaciones(vinculacion.observaciones || '');
  }, [vinculacion]);

  const clienteDeLaEmpresa = useMemo(
    () => (vinculacion ? getClientesByEmpresa(vinculacion.empresaId)[0] : undefined),
    [vinculacion, getClientesByEmpresa],
  );

  if (!vinculacion) return null;

  const esStaffing = vinculacion.modalidad === 'Staffing';
  // Mismo criterio que firestore.rules (vinculacionEstaCerrada): una vez Vinculado/Finalizado,
  // las condiciones de facturación quedan bloqueadas — el estado en sí se puede seguir cambiando.
  const estaCerrada = vinculacion.estado === 'Vinculado' || vinculacion.estado === 'Finalizado';
  const estilo = ESTADO_VINCULACION_STYLES[vinculacion.estado];
  const cambioDeEstadoPendiente = nuevoEstado !== vinculacion.estado;
  // "Listo para vinculación" exige que la empresa ya tenga un Cliente formal (RUT / Cámara de
  // Comercio) — ver especificación §5.6/§6.2. Se bloquea el guardado en vez de crear el
  // Cliente automáticamente, porque `addCliente()` requiere datos de contacto (nombre, cédula,
  // celular) que esta pantalla no captura.
  const requiereClienteYNoExiste = nuevoEstado === 'Listo para vinculación' && !clienteDeLaEmpresa;

  const handleGuardarCambios = async (omitir = false) => {
    if (requiereClienteYNoExiste) {
      toast.error('Esta empresa todavía no tiene un Cliente formal registrado.', {
        description: 'Créalo primero (RUT / Cámara de Comercio) para poder avanzar a "Listo para vinculación".',
      });
      return;
    }
    if (cambioDeEstadoPendiente && !motivo.trim()) {
      setIntentadoMotivo(true);
      toast.error('Escribe el motivo del cambio de estado.');
      return;
    }

    setGuardando(true);
    try {
      const camposFormulario: Partial<Vinculacion> = {
        observaciones: observaciones.trim() || undefined,
        fechaFin: fechaFin || undefined,
        clienteId: clienteDeLaEmpresa?.id ?? vinculacion.clienteId,
        ...(esStaffing
          ? {
              valorAcordado: Number(valorAcordado) || 0,
              fechaInicioFacturacion: fechaInicioFacturacion || undefined,
              periodicidadFacturacion: periodicidad,
            }
          : {}),
      };

      if (cambioDeEstadoPendiente) {
        // Una sola escritura a Firestore: el cambio de estado y los campos del formulario
        // van en el mismo updateItem (ver cambiarEstadoVinculacionTechLeap).
        await cambiarEstadoVinculacionTechLeap(vinculacion, nuevoEstado, responsable, motivo, camposFormulario, { omitirRequisitos: omitir });
        setMotivo('');
        setIntentadoMotivo(false);
      } else {
        await actualizarVinculacionTechLeap(vinculacion.id, camposFormulario);
      }

      toast.success('Vinculación actualizada');
    } catch (err) {
      if (manejarRequisitos(err, () => handleGuardarCambios(true))) return;
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('Error al actualizar la vinculación', { description: message });
    } finally {
      setGuardando(false);
    }
  };

  const confirmEliminar = async () => {
    try {
      await eliminarVinculacionTechLeap(vinculacion.id);
      toast.success('Proceso de vinculación eliminado');
      onOpenChange(false);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('Error al eliminar la vinculación', { description: message });
      throw err;
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {dialogoRequisitos}
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          {/* El botón "Eliminar" se posiciona absolute (mismo top-6 que el X de cerrar del
              DialogContent, ver dialog.tsx) para quedar perfectamente alineado con la misma
              altura de 16px (h-4) — puesto en el flujo normal dentro de un flex `items-center`,
              su caja de 28px (h-7) quedaba centrada contra la caja de 16px del X y los dos
              parecían desalineados (encontrado en vivo). Va DENTRO de esta fila (no como
              hermano directo de DialogHeader) a propósito: DialogHeader tiene `space-y-1.5`, que
              le agrega un margin-top de 6px a cualquier hijo directo que no sea el primero —
              incluso siendo `absolute`, ese margin lo desplazaba 6px de más (otro desalineado
              distinto, encontrado al medir en vivo). Anidado un nivel más adentro, esa regla de
              `space-y` no lo alcanza. pr-16 en la fila reserva espacio para ambos botones (X en
              right-4, Eliminar en right-10) sin que el texto se les monte encima. */}
          <div className="relative flex flex-wrap items-center justify-between gap-2 pr-16">
            <div className="flex items-center gap-2">
              <span className={cn('inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-bold', estilo.badge)}>
                {vinculacion.estado}
              </span>
              <span className="text-xs text-muted-foreground">• {vinculacion.modalidad}</span>
            </div>
            {puedeEliminar && (
              <button type="button" onClick={() => setEliminarOpen(true)} className="absolute right-10 top-0 flex h-4 w-4 items-center justify-center rounded-sm text-muted-foreground hover:text-destructive transition-colors" title="Eliminar proceso de vinculación">
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          <DialogTitle className="text-xl font-bold text-foreground mt-1 flex items-center gap-2">
            <UserCheck className="h-5 w-5 text-primary shrink-0" />
            {vinculacion.candidatoNombre}
          </DialogTitle>
          <p className="text-xs text-muted-foreground">{vinculacion.vacanteTitulo} · {vinculacion.empresaNombre}</p>
        </DialogHeader>

        <div className="flex border-b border-border text-xs font-semibold gap-4 mt-2">
          <button type="button" onClick={() => setTab('info')} className={cn('pb-2 border-b-2 transition-colors', tab === 'info' ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground')}>
            Información & Estado
          </button>
          {esStaffing && (
            <button type="button" onClick={() => setTab('facturacion')} className={cn('pb-2 border-b-2 transition-colors', tab === 'facturacion' ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground')}>
              Facturación
            </button>
          )}
          <button type="button" onClick={() => setTab('actividades')} className={cn('pb-2 border-b-2 transition-colors', tab === 'actividades' ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground')}>
            Actividades
          </button>
          <button type="button" onClick={() => setTab('documentos')} className={cn('pb-2 border-b-2 transition-colors', tab === 'documentos' ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground')}>
            Documentos
          </button>
          <button type="button" onClick={() => setTab('historial')} className={cn('pb-2 border-b-2 flex items-center gap-1.5 transition-colors', tab === 'historial' ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground')}>
            <span>Historial</span>
            <span className="rounded-full bg-muted px-1.5 py-0.2 text-[10px] text-foreground font-bold">{vinculacion.historialEstados?.length || 0}</span>
          </button>
        </div>

        {tab === 'info' && (
          <div className="flex flex-col gap-4 mt-3 text-xs">
            <div className="rounded-lg border border-border bg-card p-3 shadow-sm">
              <p className="font-semibold text-foreground flex items-center gap-1.5 mb-2">
                <Building2 className="h-3.5 w-3.5 text-primary" />
                Cliente formal
              </p>
              {clienteDeLaEmpresa ? (
                <p className="text-muted-foreground">
                  <span className="font-semibold text-foreground">{vinculacion.empresaNombre}</span> ya tiene un Cliente registrado
                  (contacto: {clienteDeLaEmpresa.nombre || clienteDeLaEmpresa.contacto || '—'}).
                </p>
              ) : (
                <div className="flex items-center justify-between gap-2">
                  <p className="flex items-center gap-1.5 text-amber-700 dark:text-amber-400">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                    Esta empresa aún no tiene Cliente (RUT / Cámara de Comercio) registrado.
                  </p>
                  <Button type="button" size="sm" variant="outline" className="h-7 shrink-0 gap-1.5 text-xs" onClick={() => setCrearClienteOpen(true)}>
                    Crear Cliente
                  </Button>
                </div>
              )}
            </div>

            <div>
              <Label className="font-semibold text-foreground">Cambiar estado</Label>
              <Select value={nuevoEstado} onValueChange={(v) => setNuevoEstado(v as EstadoVinculacion)}>
                <SelectTrigger className="mt-1 h-8 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {ESTADOS_VINCULACION.map((e) => <SelectItem key={e} value={e}>{e}</SelectItem>)}
                </SelectContent>
              </Select>
              {requiereClienteYNoExiste && (
                <p className="mt-1.5 flex items-center gap-1 text-[11px] text-destructive">
                  <AlertTriangle className="h-3 w-3 shrink-0" />
                  No se puede guardar hasta crear el Cliente de esta empresa.
                </p>
              )}
              {cambioDeEstadoPendiente && !requiereClienteYNoExiste && (
                <>
                  <Textarea
                    value={motivo}
                    onChange={(e) => setMotivo(e.target.value)}
                    placeholder="Motivo del cambio de estado (obligatorio): queda en el historial."
                    maxLength={TEXT_LIMITS.comentarioCorto}
                    aria-label="Motivo del cambio de estado"
                    aria-invalid={intentadoMotivo && !motivo.trim()}
                    className="mt-2 text-xs min-h-[50px] aria-[invalid=true]:border-destructive"
                  />
                  {intentadoMotivo && !motivo.trim() && (
                    <p role="alert" className="mt-1 text-[11px] text-destructive">El motivo es obligatorio para cambiar el estado.</p>
                  )}
                </>
              )}
            </div>

            {esStaffing && (
              <div className="rounded-lg border border-border bg-card p-3 shadow-sm">
                <p className="font-semibold text-foreground mb-2">Datos de facturación (Staffing)</p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <Label className="font-semibold text-foreground">Valor acordado (COP)</Label>
                    {puedeVerValores ? (
                      <>
                        <CurrencyInput
                          value={valorAcordado}
                          onChange={setValorAcordado}
                          disabled={estaCerrada}
                          className="mt-1 h-8 text-xs font-bold disabled:opacity-70"
                        />
                        {estaCerrada && (
                          <p className="mt-1 text-[10px] text-muted-foreground">Bloqueado: el proceso ya está {vinculacion.estado.toLowerCase()}.</p>
                        )}
                      </>
                    ) : (
                      <p className="mt-1 flex h-8 items-center rounded-md border border-input bg-muted/40 px-3 text-xs font-bold text-muted-foreground">•••••</p>
                    )}
                  </div>
                  <div>
                    <Label className="font-semibold text-foreground">Fecha de inicio</Label>
                    <Input
                      type="date"
                      value={fechaInicioFacturacion}
                      onChange={(e) => setFechaInicioFacturacion(e.target.value)}
                      max={dateInputMaxYearsFromNow(3)}
                      disabled={estaCerrada}
                      className="mt-1 h-8 text-xs disabled:opacity-70"
                    />
                  </div>
                  <div>
                    <Label className="font-semibold text-foreground">Periodicidad</Label>
                    <Select value={periodicidad} onValueChange={(v) => setPeriodicidad(v as PeriodicidadFacturacion)} disabled={estaCerrada}>
                      <SelectTrigger className="mt-1 h-8 text-xs disabled:opacity-70"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {PERIODICIDADES_FACTURACION.map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <p className="mt-2 text-[11px] text-muted-foreground italic">
                  Estas son las condiciones negociadas. Al pasar a &quot;Vinculado&quot; se usan para generar la
                  Factura de Tech Leap — ver la pestaña &quot;Facturación&quot;.
                </p>
              </div>
            )}

            <div>
              <Label className="font-semibold text-foreground">Fecha de finalización prevista</Label>
              <Input type="date" value={fechaFin} onChange={(e) => setFechaFin(e.target.value)} className="mt-1 h-8 text-xs sm:max-w-[200px]" />
              <p className="mt-1 text-[11px] text-muted-foreground">Opcional. Avisa a Comercial, líderes y Jurídica {DIAS_ALERTA_FIN_VINCULACION} días antes de que termine.</p>
            </div>

            <div>
              <Label className="font-semibold text-foreground">Observaciones</Label>
              <Textarea value={observaciones} onChange={(e) => setObservaciones(e.target.value)} placeholder="Notas de formalización, acuerdos o pendientes..." maxLength={TEXT_LIMITS.comentarioLargo} className="mt-1 text-xs min-h-[60px]" />
            </div>
          </div>
        )}

        {tab === 'facturacion' && esStaffing && (
          <div className="mt-3">
            {puedeVerValores ? (
              <FacturacionVinculacionPanel vinculacion={vinculacion} soloLectura={!permisos.facturacion} avisoSoloLectura={textoSoloLectura('la facturación', permisos.funcion)} />
            ) : (
              <p className="rounded-lg border border-dashed border-border px-4 py-8 text-center text-xs text-muted-foreground">
                La facturación y los pagos de esta vinculación solo los ven Comercial, Líderes, Administrativa/Jurídica y Financiera.
              </p>
            )}
          </div>
        )}

        {tab === 'actividades' && (
          <div className="mt-3">
            <ActividadesTareasPanel entidadTipo="Vinculacion" entidadId={vinculacion.id} entidadNombre={vinculacion.candidatoNombre} />
          </div>
        )}

        {tab === 'documentos' && (
          <div className="mt-3">
            <DocumentosFormalizacionPanel entidadTipo="Vinculacion" entidadId={vinculacion.id} entidadNombre={vinculacion.candidatoNombre} />
          </div>
        )}

        {tab === 'historial' && (
          <div className="flex flex-col gap-2 mt-3 max-h-[320px] overflow-y-auto pr-1 text-xs">
            {vinculacion.historialEstados.map((evt) => (
              <div key={evt.id} className="rounded-lg border border-border bg-card p-2.5 shadow-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className={cn('inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold', ESTADO_VINCULACION_STYLES[evt.estado].badge)}>
                    {evt.estado}
                  </span>
                  <span className="text-[10px] text-muted-foreground">{new Date(evt.fecha).toLocaleString('es-CO')}</span>
                </div>
                <p className="mt-1.5 text-[11px] text-muted-foreground">
                  <span className="font-semibold text-foreground">{evt.responsable}</span>
                  {evt.motivo ? ` — ${evt.motivo}` : ''}
                </p>
              </div>
            ))}
          </div>
        )}

        <DialogFooter className="mt-4 gap-2">
          <Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>Cerrar</Button>
          {tab === 'info' && (
            <Button size="sm" disabled={guardando || requiereClienteYNoExiste || !permisos.vinculaciones} title={permisos.vinculaciones ? undefined : textoSoloLectura('vinculaciones', permisos.funcion)} onClick={() => handleGuardarCambios()}>
              {guardando ? 'Guardando...' : 'Guardar Cambios'}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>

      <ClienteDialog open={crearClienteOpen} onClose={() => setCrearClienteOpen(false)} cliente={null} empresaId={vinculacion.empresaId} />

      <ConfirmDialog
        open={eliminarOpen}
        onOpenChange={(o) => { if (!o) setEliminarOpen(false); }}
        title="Eliminar proceso de vinculación"
        description={`¿Estás seguro de eliminar el proceso de vinculación de "${vinculacion.candidatoNombre}"? Esta acción no se puede deshacer.`}
        confirmLabel="Eliminar"
        onConfirm={confirmEliminar}
      />
    </Dialog>
  );
}

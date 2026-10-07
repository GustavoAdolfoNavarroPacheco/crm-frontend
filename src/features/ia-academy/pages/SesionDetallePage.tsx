import { useMemo, useRef, useState, type ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Star,
  Users,
  Info,
  CalendarDays,
  UserRound,
  Clock,
  MapPin,
  ClipboardCheck,
  BarChart3,
  Download,
  FileText,
  Paperclip,
  UploadCloud,
  Flag,
  ExternalLink,
  Trash2,
  Loader2,
  Video,
  RefreshCw,
  Plug,
  QrCode,
  type LucideIcon,
} from 'lucide-react';
import { toast } from '@/lib/toast';
import { useAuth } from '@/contexts/AuthContext';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { EtiquetaEstado } from '@/components/shared/EtiquetaEstado';
import { BuscadorFiltro } from '@/components/shared/filtros/ControlesFiltro';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { useFormaciones } from '../data/formacionesStore';
import { useSesiones, updateSesion, sincronizarSesionConOutlook } from '../data/sesionesStore';
import { useEstudiantes } from '../data/estudiantesStore';
import { useAsistencia } from '../data/asistenciaStore';
import {
  esEventoSimulado,
  teamsUrlReal,
  MicrosoftAuthExpiredError,
} from '../data/microsoftGraphService';
import { useEncuestas } from '../data/encuestasStore';
import { calcularMetricasSatisfaccion } from '../data/encuestasData';
import { EstadoSesion, ESTADOS_SESION_LIST, ESTADO_SESION_SUAVE, TIPO_ORGANIZACION_SUAVE } from '../data/formacionesData';
import { TomarAsistenciaDialog } from '../components/formaciones/TomarAsistenciaDialog';
import { AsistenciaQrDialog } from '../components/formaciones/AsistenciaQrDialog';

function formatDuracion(horaInicio: string, horaFin: string): string {
  const toMin = (h: string) => {
    const [hh, mm] = h.split(':').map(Number);
    return hh * 60 + mm;
  };
  const minutos = Math.max(0, toMin(horaFin) - toMin(horaInicio));
  const horas = Math.floor(minutos / 60);
  const mins = minutos % 60;
  return `${horas}h ${String(mins).padStart(2, '0')}m`;
}

// Ventanas bajas (alto ≤ 860 px) en pantallas anchas: el panel lateral pasa a dos columnas y omite los textos de ayuda, para que
// todo quepa sin desplazarse. Va como variante de CSS (por alto de ventana) y no medida en JS: así cambiar el diseño no cambia
// la medida y no hay bucles. Las clases se escriben completas para que Tailwind las genere.

const CHIP_PRESENTE = 'border-emerald-500/20 bg-emerald-500/5 text-emerald-700 dark:text-emerald-300';
const CHIP_AUSENTE = 'border-rose-500/20 bg-rose-500/5 text-rose-700 dark:text-rose-300';

/** Tarjeta del panel lateral: franja de título de 48 px (ícono + texto, y una acción opcional a la derecha) separada del contenido por una línea fina. */
function TarjetaLateral({
  icono: Icono,
  titulo,
  accion,
  children,
}: {
  icono: LucideIcon;
  titulo: string;
  accion?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className={cn('shrink-0 break-inside-avoid rounded-lg border border-border bg-card shadow-xs', 'lg:[@media(max-height:860px)]:mb-3')}>
      <header className="flex h-12 items-center justify-between gap-2 border-b border-border px-4">
        <h2 className="flex items-center gap-2 text-base font-medium text-foreground">
          <Icono className="h-4 w-4 text-primary" aria-hidden="true" />
          {titulo}
        </h2>
        {accion}
      </header>
      <div className="p-4">{children}</div>
    </section>
  );
}

/** Fila «ícono + dato» del resumen de la sesión. */
function DatoSesion({ icono: Icono, children }: { icono: LucideIcon; children: ReactNode }) {
  return (
    <div className="flex items-start gap-2.5 text-sm text-foreground">
      <Icono className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      <span className="min-w-0">{children}</span>
    </div>
  );
}

function csvSafe(value: string): string {
  return /^[=+\-@]/.test(value) ? `'${value}` : value;
}

export default function SesionDetallePage() {
  const { formacionId, sesionId } = useParams<{ formacionId: string; sesionId: string }>();
  const navigate = useNavigate();
  const formaciones = useFormaciones();
  const formacion = useMemo(() => formaciones.find((f) => f.id === formacionId), [formaciones, formacionId]);

  const todasLasSesiones = useSesiones();
  const sesion = useMemo(() => todasLasSesiones.find((s) => s.id === sesionId), [todasLasSesiones, sesionId]);

  const todosLosEstudiantes = useEstudiantes();
  const estudiantesVinculados = useMemo(
    () =>
      formacion
        ? todosLosEstudiantes.filter((e) =>
            e.formacionId ? e.formacionId === formacion.id : e.formacionNombre === formacion.nombre,
          )
        : [],
    [todosLosEstudiantes, formacion],
  );

  const asistencia = useAsistencia();
  const asistenciaSesion = useMemo(
    () => (sesionId ? asistencia.filter((r) => r.sesionId === sesionId) : []),
    [asistencia, sesionId],
  );

  const [busqueda, setBusqueda] = useState('');
  const [asistenciaOpen, setAsistenciaOpen] = useState(false);
  const [asistenciaQrOpen, setAsistenciaQrOpen] = useState(false);
  const [archivoSeleccionado, setArchivoSeleccionado] = useState<File | null>(null);
  const [isUploadingDoc, setIsUploadingDoc] = useState(false);
  const [isDeletingDoc, setIsDeletingDoc] = useState(false);
  const [isSyncingOutlook, setIsSyncingOutlook] = useState(false);
  const [confirmarSyncOpen, setConfirmarSyncOpen] = useState(false);
  const { microsoftAccessToken, connectMicrosoftGraph, disconnectMicrosoftGraph } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const todasLasEncuestas = useEncuestas();
  const metricasEncuesta = useMemo(() => {
    const encuestasSesion = todasLasEncuestas.filter((e) => e.sesionId === sesion?.id);
    return calcularMetricasSatisfaccion(encuestasSesion);
  }, [todasLasEncuestas, sesion?.id]);

  const estudiantesFiltrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    if (!q) return estudiantesVinculados;
    return estudiantesVinculados.filter((e) => e.nombre.toLowerCase().includes(q));
  }, [estudiantesVinculados, busqueda]);

  if (!formacion || !sesion || sesion.formacionId !== formacion.id) {
    return (
      <div className="flex flex-col items-center gap-4 py-16 text-center">
        <p className="text-sm text-muted-foreground">No se encontró la sesión solicitada.</p>
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="bg-card shadow-xs"
          onClick={() => navigate(formacionId ? `/ia-academy/formaciones/${formacionId}` : '/ia-academy/formaciones')}
          aria-label="Volver"
        >
          <ArrowLeft className="h-4 w-4" />
        </Button>
      </div>
    );
  }

  const total = estudiantesVinculados.length;
  const presentes = asistenciaSesion.filter((r) => r.presente).length;
  const ausentes = asistenciaSesion.filter((r) => !r.presente).length;
  const porcentajeAsistencia = total > 0 ? Math.round((presentes / total) * 100) : 0;

  const handleSeleccionarArchivo = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) setArchivoSeleccionado(file);
    e.target.value = '';
  };

  const handleSubirDocumento = async () => {
    if (!archivoSeleccionado) return;
    try {
      setIsUploadingDoc(true);
      await updateSesion(
        sesion.id,
        { formacionId: formacion.id },
        {
          newFile: archivoSeleccionado,
          oldDocUrl: sesion.documentoPlaneacionUrl,
        },
      );
      toast.success('Documento de planeación cargado', {
        description: `"${archivoSeleccionado.name}" se guardó correctamente.`,
      });
      setArchivoSeleccionado(null);
    } catch (err) {
      console.error('Error al subir planeación:', err);
      const message = err instanceof Error ? err.message : 'No se pudo subir el archivo.';
      toast.error('Error al subir documento', { description: message });
    } finally {
      setIsUploadingDoc(false);
    }
  };

  const handleEliminarDocumento = async () => {
    if (!sesion.documentoPlaneacionUrl && !sesion.documentoPlaneacion) return;
    try {
      setIsDeletingDoc(true);
      await updateSesion(
        sesion.id,
        { formacionId: formacion.id },
        {
          removeOldFile: true,
          oldDocUrl: sesion.documentoPlaneacionUrl,
        },
      );
      toast.success('Documento de planeación eliminado');
    } catch (err) {
      console.error('Error al eliminar planeación:', err);
      const message = err instanceof Error ? err.message : 'No se pudo eliminar el documento.';
      toast.error('Error al eliminar documento', { description: message });
    } finally {
      setIsDeletingDoc(false);
    }
  };

  const handleCambiarEstado = async (nuevoEstado: EstadoSesion) => {
    try {
      await updateSesion(sesion.id, { estado: nuevoEstado, formacionId: formacion.id });
      toast.success(`Estado actualizado a "${nuevoEstado}"`, {
        description: 'Las métricas de la formación se sincronizaron automáticamente.',
      });
    } catch (err) {
      console.error('Error al actualizar estado:', err);
      const message = err instanceof Error ? err.message : 'No se pudo actualizar el estado.';
      toast.error('Error al actualizar estado', { description: message });
    }
  };

  const correosDeEstudiantes = estudiantesVinculados.map((e) => e.correo).filter(Boolean);
  // Los ids/enlaces del antiguo modo de demostración no corresponden a ningún evento real.
  const eventoReal = Boolean(sesion.outlookEventId) && !esEventoSimulado(sesion.outlookEventId);
  const teamsUrl = teamsUrlReal(sesion.teamsMeetingUrl);

  /** Con estudiantes de por medio se pide confirmación: la invitación sale a sus correos reales. */
  const handleSolicitarSync = () => {
    if (correosDeEstudiantes.length > 0) setConfirmarSyncOpen(true);
    else void handleSyncManualOutlook();
  };

  const handleSyncManualOutlook = async () => {
    try {
      setIsSyncingOutlook(true);
      if (!microsoftAccessToken) await connectMicrosoftGraph();
      await sincronizarSesionConOutlook(sesion, formacion.nombre, correosDeEstudiantes);
      toast.success(eventoReal ? 'Evento de Outlook actualizado' : 'Sesión agendada en Outlook', {
        description: sesion.modalidad === 'Presencial' ? undefined : 'La reunión de Teams ya está disponible en la sesión.',
      });
    } catch (err) {
      const codigo = typeof err === 'object' && err !== null && 'code' in err ? String((err as { code: unknown }).code) : '';
      if (codigo === 'auth/popup-closed-by-user' || codigo === 'auth/cancelled-popup-request') return;
      console.error('Error al sincronizar con Outlook:', err);
      if (err instanceof MicrosoftAuthExpiredError) {
        disconnectMicrosoftGraph();
        toast.error('La conexión con Microsoft expiró', { description: 'Pulsa «Sincronizar» otra vez para reconectar.' });
      } else {
        const message = err instanceof Error ? err.message : 'No se pudo sincronizar.';
        toast.error('Error al sincronizar con Outlook', { description: message });
      }
    } finally {
      setIsSyncingOutlook(false);
    }
  };

  const handleExportarEstadisticas = () => {
    const header = ['Estudiante', 'Correo', 'Presente'];
    const rows = estudiantesVinculados.map((e) => {
      const registro = asistenciaSesion.find((r) => r.estudianteId === e.id);
      return [csvSafe(e.nombre), e.correo, registro?.presente ? 'Sí' : 'No'];
    });
    const csv = [header, ...rows].map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `asistencia_${sesion.nombre.toLowerCase().replace(/\s+/g, '_')}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const conCalificacion = metricasEncuesta.totalRespuestas > 0;
  const hayDocumento = Boolean(sesion.documentoPlaneacionUrl || sesion.documentoPlaneacion);

  return (
    <div className="flex flex-col gap-4 lg:min-h-0 lg:flex-1">
      <header className="flex shrink-0 flex-wrap items-center gap-3">
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="bg-card shadow-xs"
          onClick={() => navigate(`/ia-academy/formaciones/${formacion.id}`)}
          aria-label="Volver a la formación"
          title="Volver a la formación"
        >
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <h1 className="text-xl font-semibold leading-tight text-foreground">{sesion.nombre}</h1>
        <EtiquetaEstado estilo={ESTADO_SESION_SUAVE[sesion.estado]}>{sesion.estado}</EtiquetaEstado>
        <EtiquetaEstado estilo={TIPO_ORGANIZACION_SUAVE} punto={false} className="gap-1">
          <Star className={cn('h-3 w-3', conCalificacion && 'fill-amber-400 text-amber-400')} aria-hidden="true" />
          {conCalificacion ? `${metricasEncuesta.promedioGeneral.toFixed(1)} (${metricasEncuesta.totalRespuestas})` : 'Sin calificación'}
        </EtiquetaEstado>
      </header>

      <div className={cn('grid grid-cols-1 gap-4 lg:min-h-0 lg:flex-1 lg:grid-cols-[minmax(0,1fr)_360px]', 'lg:[@media(max-height:860px)]:grid-cols-[minmax(0,1fr)_640px]')}>
        {/* Estudiantes: la lista ocupa el alto disponible y es lo único que desplaza su contenido. */}
        <section className="flex min-h-0 flex-col rounded-lg border border-border bg-card shadow-xs">
          <header className="flex min-h-16 shrink-0 flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3">
            <h2 className="flex items-center gap-2 text-lg font-medium text-foreground">
              <Users className="h-5 w-5 text-primary" aria-hidden="true" />
              Estudiantes vinculados
              <EtiquetaEstado estilo={TIPO_ORGANIZACION_SUAVE} punto={false}>
                {total} {total === 1 ? 'estudiante' : 'estudiantes'}
              </EtiquetaEstado>
            </h2>
            <BuscadorFiltro valor={busqueda} onChange={setBusqueda} placeholder="Buscar estudiante" ancho="compacto" />
          </header>

          {estudiantesFiltrados.length === 0 ? (
            <p className="p-4 text-sm text-muted-foreground">
              {total === 0 ? 'No hay estudiantes registrados.' : 'Ningún estudiante coincide con la búsqueda.'}
            </p>
          ) : (
            <ul className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-4">
              {estudiantesFiltrados.map((e) => {
                const registro = asistenciaSesion.find((r) => r.estudianteId === e.id);
                return (
                  <li key={e.id} className="flex shrink-0 items-center justify-between gap-3 rounded-lg border border-border px-4 py-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-foreground">{e.nombre}</p>
                      <p className="truncate text-xs text-muted-foreground">{e.correo}</p>
                    </div>
                    <EtiquetaEstado
                      className="w-28 shrink-0 justify-center"
                      estilo={registro ? (registro.presente ? CHIP_PRESENTE : CHIP_AUSENTE) : TIPO_ORGANIZACION_SUAVE}
                    >
                      {registro ? (registro.presente ? 'Presente' : 'Ausente') : 'Sin registrar'}
                    </EtiquetaEstado>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Panel lateral: en ventanas bajas pasa a dos columnas; como último recurso, esta columna se desplaza. */}
        <div className={cn('flex min-h-0 flex-col gap-3 lg:overflow-y-auto', 'lg:[@media(max-height:860px)]:block lg:[@media(max-height:860px)]:columns-2 lg:[@media(max-height:860px)]:gap-3')}>
          <TarjetaLateral icono={Info} titulo="Resumen de la sesión">
            <div className="flex flex-col gap-2">
              <DatoSesion icono={CalendarDays}>{sesion.fecha}</DatoSesion>
              <DatoSesion icono={UserRound}>{sesion.responsable}</DatoSesion>
              <DatoSesion icono={Clock}>
                {sesion.horaInicio}–{sesion.horaFin} · {formatDuracion(sesion.horaInicio, sesion.horaFin)}
              </DatoSesion>
              <DatoSesion icono={MapPin}>{sesion.ubicacion}</DatoSesion>
            </div>

            {/* Reunión real de Microsoft Teams, creada por Microsoft Graph al sincronizar */}
            {teamsUrl && (
              <Button asChild className="mt-3 w-full bg-teams text-white hover:bg-teams/90">
                <a href={teamsUrl} target="_blank" rel="noopener noreferrer">
                  <Video className="h-4 w-4" />
                  Unirse a Microsoft Teams
                </a>
              </Button>
            )}

            {/* Estado de sincronización con Outlook */}
            <div className="mt-3 flex items-center justify-between gap-2 border-t border-border pt-3">
              <div className="flex min-w-0 items-center gap-2 text-xs">
                <Plug className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                <span className={cn('truncate', eventoReal && sesion.outlookSincronizado ? 'font-medium text-emerald-700 dark:text-emerald-300' : 'text-muted-foreground')}>
                  {!eventoReal ? 'Sin sincronizar' : sesion.outlookSincronizado ? 'Sincronizado con Outlook' : 'Evento desactualizado'}
                </span>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isSyncingOutlook}
                onClick={handleSolicitarSync}
                className="shrink-0 bg-card shadow-xs hover:border-primary/30 hover:text-primary"
              >
                {isSyncingOutlook ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                {eventoReal ? 'Actualizar' : 'Sincronizar'}
              </Button>
            </div>
          </TarjetaLateral>

          <TarjetaLateral icono={ClipboardCheck} titulo="Tomar asistencia">
            <div className="grid grid-cols-2 gap-2">
              <Button type="button" onClick={() => setAsistenciaOpen(true)} title="Tomar asistencia manualmente">
                <ClipboardCheck className="h-4 w-4" />
                Manual
              </Button>
              <Button
                type="button"
                variant="outline"
                className="bg-card shadow-xs hover:border-primary/30 hover:text-primary"
                onClick={() => setAsistenciaQrOpen(true)}
                title="Generar código QR de asistencia"
              >
                <QrCode className="h-4 w-4" />
                Código QR
              </Button>
            </div>
            <p className={cn('mt-2 text-xs text-muted-foreground', 'lg:[@media(max-height:860px)]:hidden')}>
              Marca manualmente o genera un QR para que los estudiantes confirmen su propia asistencia.
            </p>
          </TarjetaLateral>

          <TarjetaLateral
            icono={BarChart3}
            titulo="Estadísticas"
            accion={
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleExportarEstadisticas}
                title="Exportar estadísticas"
                className="bg-card shadow-xs hover:border-primary/30 hover:text-primary"
              >
                <Download className="h-4 w-4" />
                Exportar
              </Button>
            }
          >
            <dl className="grid grid-cols-4 gap-px overflow-hidden rounded-lg border border-border bg-border lg:[@media(max-height:860px)]:grid-cols-2">
              {[
                { etiqueta: 'Total', valor: String(total), color: 'text-foreground' },
                { etiqueta: 'Presentes', valor: String(presentes), color: 'text-emerald-700 dark:text-emerald-300' },
                { etiqueta: 'Ausentes', valor: String(ausentes), color: 'text-rose-700 dark:text-rose-300' },
                { etiqueta: 'Asistencia', valor: `${porcentajeAsistencia}%`, color: 'text-foreground' },
              ].map((dato) => (
                <div key={dato.etiqueta} className="min-w-0 bg-card px-2 py-2.5 text-center">
                  <dd className={cn('text-base font-semibold tabular-nums', dato.color)}>{dato.valor}</dd>
                  <dt className="mt-0.5 truncate text-xs text-muted-foreground">{dato.etiqueta}</dt>
                </div>
              ))}
            </dl>
          </TarjetaLateral>

          <TarjetaLateral icono={FileText} titulo="Documento de planeación">
            <div className="flex flex-col gap-2">
              {/* Documento existente si existe */}
              {hayDocumento && (
                <div className="flex items-center justify-between gap-2 rounded-lg border border-primary/20 bg-primary/5 py-1.5 pl-3 pr-1.5">
                  <div className="flex min-w-0 items-center gap-2 text-sm">
                    <FileText className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                    {sesion.documentoPlaneacionUrl ? (
                      <a
                        href={sesion.documentoPlaneacionUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="truncate font-medium text-primary hover:underline"
                        title="Ver documento"
                      >
                        {sesion.documentoPlaneacionNombre || sesion.documentoPlaneacion}
                      </a>
                    ) : (
                      <span className="truncate font-medium text-foreground">{sesion.documentoPlaneacion}</span>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    {sesion.documentoPlaneacionUrl && (
                      <Button asChild variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground" title="Abrir en nueva pestaña">
                        <a href={sesion.documentoPlaneacionUrl} target="_blank" rel="noreferrer" aria-label="Abrir en nueva pestaña">
                          <ExternalLink className="h-4 w-4" />
                        </a>
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      disabled={isDeletingDoc}
                      onClick={handleEliminarDocumento}
                      className="h-8 w-8 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                      title="Eliminar documento"
                      aria-label="Eliminar documento"
                    >
                      {isDeletingDoc ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                    </Button>
                  </div>
                </div>
              )}

              {/* Zona para adjuntar un archivo nuevo: se pulsa o se arrastra el archivo encima. */}
              <button
                type="button"
                disabled={isUploadingDoc}
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const file = e.dataTransfer.files?.[0];
                  if (file) setArchivoSeleccionado(file);
                }}
                className={cn(
                  'flex w-full items-center gap-3 rounded-lg border border-dashed p-3 text-left transition-colors hover:border-primary/40 hover:bg-primary/5 disabled:opacity-50',
                  archivoSeleccionado ? 'border-primary/40 bg-primary/5' : 'border-border bg-muted/20',
                )}
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border bg-card text-primary">
                  <Paperclip className="h-4 w-4" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-foreground">
                    {archivoSeleccionado ? archivoSeleccionado.name : 'Adjuntar documento'}
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {archivoSeleccionado ? 'Pulsa para elegir otro archivo' : 'Clic o arrastra el archivo aquí'}
                  </span>
                </span>
              </button>
              <input ref={fileInputRef} type="file" className="hidden" onChange={handleSeleccionarArchivo} />

              {archivoSeleccionado && (
                <Button type="button" disabled={isUploadingDoc} className="w-full" onClick={handleSubirDocumento}>
                  {isUploadingDoc ? <Loader2 className="h-4 w-4 animate-spin" /> : <UploadCloud className="h-4 w-4" />}
                  Subir documento
                </Button>
              )}
            </div>
          </TarjetaLateral>

          <TarjetaLateral icono={Flag} titulo="Estado de la sesión">
            <Select value={sesion.estado} onValueChange={(v) => handleCambiarEstado(v as EstadoSesion)}>
              <SelectTrigger className="h-10 bg-card text-sm" aria-label="Estado de la sesión">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ESTADOS_SESION_LIST.map((estado) => (
                  <SelectItem key={estado} value={estado}>
                    {estado}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </TarjetaLateral>
        </div>
      </div>

      <TomarAsistenciaDialog
        open={asistenciaOpen}
        onOpenChange={setAsistenciaOpen}
        sesionId={sesion.id}
        sesionNombre={sesion.nombre}
        estudiantesVinculados={estudiantesVinculados}
      />

      <AsistenciaQrDialog
        open={asistenciaQrOpen}
        onOpenChange={setAsistenciaQrOpen}
        sesionId={sesion.id}
        sesionNombre={sesion.nombre}
      />

      <ConfirmDialog
        open={confirmarSyncOpen}
        onOpenChange={setConfirmarSyncOpen}
        title={eventoReal ? 'Actualizar el evento de Outlook' : 'Agendar la sesión en Outlook'}
        description={`Se ${eventoReal ? 'actualizará' : 'creará'} el evento en tu calendario de Microsoft y se enviará la invitación a ${correosDeEstudiantes.length} ${correosDeEstudiantes.length === 1 ? 'estudiante' : 'estudiantes'} de la formación desde tu cuenta.`}
        confirmLabel={eventoReal ? 'Actualizar y enviar' : 'Agendar y enviar'}
        destructive={false}
        onConfirm={handleSyncManualOutlook}
      />
    </div>
  );
}

import { useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Star,
  Users,
  Search,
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
  FlaskConical,
} from 'lucide-react';
import { toast } from 'sonner';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { useFormaciones } from '../data/formacionesStore';
import { useSesiones, updateSesion, sincronizarSesionConOutlook } from '../data/sesionesStore';
import { useEstudiantes } from '../data/estudiantesStore';
import { useAsistencia } from '../data/asistenciaStore';
import { useEncuestas } from '../data/encuestasStore';
import { calcularMetricasSatisfaccion } from '../data/encuestasData';
import { EstadoSesion, ESTADOS_SESION_LIST } from '../data/formacionesData';
import { TomarAsistenciaDialog } from '../components/formaciones/TomarAsistenciaDialog';
import { AsistenciaQrDialog } from '../components/formaciones/AsistenciaQrDialog';
import { EncuestaQrDialog } from '../components/encuestas/EncuestaQrDialog';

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
  const [qrEncuestaOpen, setQrEncuestaOpen] = useState(false);
  const [archivoSeleccionado, setArchivoSeleccionado] = useState<File | null>(null);
  const [isUploadingDoc, setIsUploadingDoc] = useState(false);
  const [isDeletingDoc, setIsDeletingDoc] = useState(false);
  const [isSyncingOutlook, setIsSyncingOutlook] = useState(false);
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
        <button
          type="button"
          onClick={() => navigate(formacionId ? `/ia-academy/formaciones/${formacionId}` : '/ia-academy/formaciones')}
          className="flex h-9 w-9 items-center justify-center rounded-full border bg-card text-foreground shadow-sm transition-colors hover:bg-accent"
          aria-label="Volver"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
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

  const handleSyncManualOutlook = async () => {
    try {
      setIsSyncingOutlook(true);
      const studentEmails = estudiantesVinculados.map((e) => e.correo).filter(Boolean);
      await sincronizarSesionConOutlook(sesion, formacion.nombre, studentEmails);
      toast.success('Sincronización simulada', {
        description: 'Modo de demostración: no se actualizó ningún evento real en Microsoft 365 ni Teams.',
      });
    } catch (err) {
      console.error('Error al sincronizar con Outlook:', err);
      const message = err instanceof Error ? err.message : 'No se pudo sincronizar.';
      toast.error('Error al sincronizar con Outlook', { description: message });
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

  return (
    <div className="flex flex-col gap-4">
      <header className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => navigate(`/ia-academy/formaciones/${formacion.id}`)}
          aria-label="Volver a la formación"
          title="Volver a la formación"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border bg-card text-foreground shadow-sm transition-colors hover:bg-accent"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <h1 className="text-2xl font-bold tracking-tight leading-tight text-foreground">{sesion.nombre}</h1>
        <span className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
          <Star
            className={cn(
              'h-3 w-3',
              metricasEncuesta.totalRespuestas > 0 ? 'fill-amber-400 text-amber-400' : '',
            )}
          />
          {metricasEncuesta.totalRespuestas > 0
            ? `${metricasEncuesta.promedioGeneral.toFixed(1)} (${metricasEncuesta.totalRespuestas})`
            : 'Sin calificación'}
        </span>
      </header>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_340px]">
        <div className="rounded-lg border border-border bg-card p-4 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <p className="flex items-center gap-1.5 text-sm font-bold text-foreground">
              <Users className="h-4 w-4 text-primary" />
              Estudiantes Vinculados
            </p>
            <span className="inline-flex items-center rounded-full border border-emerald-400/40 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
              {total} estudiante{total === 1 ? '' : 's'}
            </span>
          </div>

          {estudiantesFiltrados.length === 0 ? (
            <p className="mt-3 text-sm text-muted-foreground">
              {total === 0 ? 'No hay estudiantes registrados.' : 'Ningún estudiante coincide con la búsqueda.'}
            </p>
          ) : (
            <div className="mt-3 flex flex-col gap-1.5">
              {estudiantesFiltrados.map((e) => {
                const registro = asistenciaSesion.find((r) => r.estudianteId === e.id);
                return (
                  <div key={e.id} className="flex items-center justify-between gap-2 rounded-md border border-border px-3 py-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-foreground">{e.nombre}</p>
                      <p className="truncate text-xs text-muted-foreground">{e.correo}</p>
                    </div>
                    {registro && (
                      <span
                        className={cn(
                          'shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold',
                          registro.presente
                            ? 'border-emerald-400/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                            : 'border-rose-400/40 bg-rose-500/10 text-rose-700 dark:text-rose-300',
                        )}
                      >
                        {registro.presente ? 'Presente' : 'Ausente'}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex flex-col gap-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar estudiante"
              className="h-9 pl-9 text-xs shadow-sm bg-card border-border"
            />
          </div>

          <div className="rounded-lg border border-border bg-card p-3 shadow-sm">
            <p className="flex items-center gap-1.5 text-sm font-bold text-foreground">
              <Info className="h-4 w-4 text-primary" />
              Resumen de la Sesión
            </p>
            <div className="mt-2.5 flex flex-col gap-1.5 text-xs text-muted-foreground">
              <div className="flex items-center gap-2">
                <CalendarDays className="h-3.5 w-3.5 shrink-0" />
                <span className="text-foreground">{sesion.fecha}</span>
              </div>
              <div className="flex items-center gap-2">
                <UserRound className="h-3.5 w-3.5 shrink-0" />
                <span className="text-foreground">{sesion.responsable}</span>
              </div>
              <div className="flex items-center gap-2">
                <Clock className="h-3.5 w-3.5 shrink-0" />
                <span className="text-foreground">{formatDuracion(sesion.horaInicio, sesion.horaFin)}</span>
              </div>
              <div className="flex items-start gap-2">
                <MapPin className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                <span className="text-foreground">{sesion.ubicacion}</span>
              </div>

              {/* Botón de Teams para sesiones virtuales o con link — el enlace es simulado
                  (ver microsoftGraphService.ts), así que no navega a ninguna reunión real. */}
              {sesion.teamsMeetingUrl && (
                <button
                  type="button"
                  title="Enlace simulado — la integración con Microsoft Teams aún no está conectada a una cuenta real."
                  onClick={() =>
                    toast.info('Enlace de Teams simulado', {
                      description: 'Esta integración funciona en modo de demostración: aún no hay una reunión real de Microsoft Teams.',
                    })
                  }
                  className="mt-2 flex items-center justify-center gap-2 rounded-md bg-[#464EB8] px-3 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-[#3b429f] transition-colors"
                >
                  <Video className="h-4 w-4" />
                  Unirse a Microsoft Teams
                  <FlaskConical className="h-3 w-3 opacity-70" />
                </button>
              )}

              {/* Estado de sincronización con Outlook (simulada) */}
              <div className="mt-2 pt-2 border-t border-border flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-[11px]">
                  <Plug className="h-3.5 w-3.5 text-cyan-500 shrink-0" />
                  <span className={sesion.outlookSincronizado ? 'text-emerald-600 dark:text-emerald-400 font-medium' : 'text-muted-foreground'}>
                    {sesion.outlookSincronizado ? 'Sincronizado con Outlook (simulado)' : 'Sin sincronizar'}
                  </span>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={isSyncingOutlook}
                  onClick={handleSyncManualOutlook}
                  className="h-7 text-[11px] gap-1 px-2 text-primary hover:bg-primary/10"
                >
                  {isSyncingOutlook ? <Loader2 className="h-3 w-3 animate-spin" /> : <RefreshCw className="h-3 w-3" />}
                  Sincronizar
                </Button>
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-border bg-card p-3 shadow-sm">
            <p className="flex items-center gap-1.5 text-sm font-bold text-foreground">
              <ClipboardCheck className="h-4 w-4 text-primary" />
              Tomar Asistencia
            </p>
            <div className="mt-2.5 flex justify-center gap-2">
              <button
                type="button"
                onClick={() => setAsistenciaOpen(true)}
                aria-label="Tomar asistencia manualmente"
                title="Tomar asistencia manualmente"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm transition-colors hover:bg-primary/90"
              >
                <ClipboardCheck className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setAsistenciaQrOpen(true)}
                aria-label="Generar código QR de asistencia"
                title="Generar código QR de asistencia"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-primary bg-card text-primary shadow-sm transition-colors hover:bg-primary/10"
              >
                <QrCode className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-2 text-center text-[11px] text-muted-foreground">
              Marca manualmente o genera un QR para que los estudiantes confirmen su propia asistencia.
            </p>
          </div>

          <div className="rounded-lg border border-border bg-card p-3 shadow-sm">
            <p className="flex items-center gap-1.5 text-sm font-bold text-foreground">
              <BarChart3 className="h-4 w-4 text-primary" />
              Estadísticas
            </p>
            <div className="mt-2.5 flex flex-col gap-1 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Total:</span>
                <span className="font-semibold text-foreground">{total}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Presentes:</span>
                <span className="font-semibold text-emerald-600 dark:text-emerald-400">{presentes}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Ausentes:</span>
                <span className="font-semibold text-rose-600 dark:text-rose-400">{ausentes}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">% Asistencia:</span>
                <span className="font-semibold text-foreground">{porcentajeAsistencia}%</span>
              </div>
            </div>
            <div className="mt-2.5 flex justify-center">
              <button
                type="button"
                onClick={handleExportarEstadisticas}
                aria-label="Exportar estadísticas"
                title="Exportar estadísticas"
                className="flex h-9 w-9 items-center justify-center rounded-full border bg-card text-foreground shadow-sm transition-colors hover:bg-accent"
              >
                <Download className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="rounded-lg border border-border bg-card p-3 shadow-sm">
            <p className="flex items-center gap-1.5 text-sm font-bold text-foreground">
              <FileText className="h-4 w-4 text-primary" />
              Documento de Planeación
            </p>
            <div className="mt-2.5 flex flex-col gap-2.5">
              {/* Documento existente si existe */}
              {(sesion.documentoPlaneacionUrl || sesion.documentoPlaneacion) && (
                <div className="flex items-center justify-between gap-2 rounded-md border border-primary/20 bg-primary/5 p-2 text-xs">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <FileText className="h-3.5 w-3.5 text-primary shrink-0" />
                    {sesion.documentoPlaneacionUrl ? (
                      <a
                        href={sesion.documentoPlaneacionUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="truncate font-semibold text-primary hover:underline"
                        title="Ver documento"
                      >
                        {sesion.documentoPlaneacionNombre || sesion.documentoPlaneacion}
                      </a>
                    ) : (
                      <span className="truncate font-medium text-foreground">{sesion.documentoPlaneacion}</span>
                    )}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {sesion.documentoPlaneacionUrl && (
                      <a
                        href={sesion.documentoPlaneacionUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
                        title="Abrir en nueva pestaña"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                    <button
                      type="button"
                      disabled={isDeletingDoc}
                      onClick={handleEliminarDocumento}
                      className="flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors disabled:opacity-50"
                      title="Eliminar documento"
                    >
                      {isDeletingDoc ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                </div>
              )}

              {/* Selector de nuevo archivo */}
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isUploadingDoc}
                  className="h-8 gap-1.5 text-xs shrink-0"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Paperclip className="h-3.5 w-3.5" />
                  {archivoSeleccionado ? 'Cambiar' : 'Seleccionar'}
                </Button>
                <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">
                  {archivoSeleccionado ? archivoSeleccionado.name : 'Ningún archivo nuevo'}
                </span>
                <input ref={fileInputRef} type="file" className="hidden" onChange={handleSeleccionarArchivo} />
              </div>

              {archivoSeleccionado && (
                <Button
                  type="button"
                  variant="default"
                  size="sm"
                  disabled={isUploadingDoc}
                  className="h-8 w-full gap-1.5 text-xs"
                  onClick={handleSubirDocumento}
                >
                  {isUploadingDoc ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <UploadCloud className="h-3.5 w-3.5" />}
                  Subir a Firebase Storage
                </Button>
              )}
            </div>
          </div>

          <div className="rounded-lg border border-border bg-card p-3 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="flex items-center gap-1.5 text-sm font-bold text-foreground">
                <QrCode className="h-4 w-4 text-primary" />
                Encuesta de Satisfacción
              </p>
              {metricasEncuesta.totalRespuestas > 0 && (
                <span className="text-[10px] font-bold text-amber-600 bg-amber-500/10 px-2 py-0.5 rounded-full border border-amber-500/20">
                  {metricasEncuesta.promedioGeneral.toFixed(1)} ★
                </span>
              )}
            </div>
            <p className="text-[11px] text-muted-foreground mt-1">
              {metricasEncuesta.totalRespuestas} evaluaciones recibidas
            </p>
            <div className="mt-2.5 flex justify-center">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setQrEncuestaOpen(true)}
                className="w-full gap-1.5 text-xs h-8"
              >
                <QrCode className="h-3.5 w-3.5 text-primary" />
                Proyectar Código QR
              </Button>
            </div>
          </div>

          <div className="rounded-lg border border-border bg-card p-3 shadow-sm">
            <p className="flex items-center gap-1.5 text-sm font-bold text-foreground">
              <Flag className="h-4 w-4 text-primary" />
              Estado de la Sesión
            </p>
            <div className="mt-2.5">
              <Select value={sesion.estado} onValueChange={(v) => handleCambiarEstado(v as EstadoSesion)}>
                <SelectTrigger className="h-9 text-xs">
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
            </div>
          </div>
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

      <EncuestaQrDialog
        open={qrEncuestaOpen}
        onOpenChange={setQrEncuestaOpen}
        formacionId={formacion.id}
        formacionNombre={formacion.nombre}
        sesionId={sesion.id}
        sesionNombre={sesion.nombre}
      />
    </div>
  );
}

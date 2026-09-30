import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Settings2,
  Users as UsersIcon,
  Plus,
  Star,
  FileText,
  ExternalLink,
  Building2,
  Clock,
  CalendarDays,
  Award,
  GraduationCap,
  MessageSquare,
} from 'lucide-react';
import { toast } from '@/lib/toast';
import { Checkbox } from '@/components/ui/checkbox';
import { PaginationBar } from '@/components/ui/pagination-bar';
import { SesionCard } from '../components/formaciones/SesionCard';
import { CrearSesionFormacionDialog } from '../components/formaciones/CrearSesionFormacionDialog';
import { BulkSesionesActionsBar } from '../components/formaciones/BulkSesionesActionsBar';
import { MatrizAsistenciaFormacion } from '../components/formaciones/MatrizAsistenciaFormacion';
import { GeneradorCertificadosDialog } from '../components/certificados/GeneradorCertificadosDialog';
import { EncuestasAnalyticsView } from '../components/encuestas/EncuestasAnalyticsView';
import { useFormaciones } from '../data/formacionesStore';
import { useSesiones } from '../data/sesionesStore';
import { useEstudiantes } from '../data/estudiantesStore';
import { useAsistencia, calcularMetricasFormacion } from '../data/asistenciaStore';
import { useEncuestas } from '../data/encuestasStore';
import { calcularMetricasSatisfaccion } from '../data/encuestasData';
import { Sesion, ESTADO_FORMACION_COLOR, formatDinero } from '../data/formacionesData';
import { cn } from '@/lib/utils';

const PAGE_SIZE = 6;

export default function FormacionDetallePage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const formaciones = useFormaciones();
  const formacion = useMemo(() => formaciones.find((f) => f.id === id), [formaciones, id]);

  const todasLasSesiones = useSesiones();
  const sesiones = useMemo(() => todasLasSesiones.filter((s) => s.formacionId === id), [todasLasSesiones, id]);

  const todosLosEstudiantes = useEstudiantes();
  const estudiantesFormacion = useMemo(
    () =>
      formacion
        ? todosLosEstudiantes.filter((e) =>
            e.formacionId ? e.formacionId === formacion.id : e.formacionNombre === formacion.nombre,
          )
        : [],
    [todosLosEstudiantes, formacion],
  );

  const asistencia = useAsistencia();
  const metricasAsistencia = useMemo(
    () => calcularMetricasFormacion(estudiantesFormacion, sesiones, asistencia),
    [estudiantesFormacion, sesiones, asistencia],
  );

  const todasLasEncuestas = useEncuestas();
  const metricasSatisfaccion = useMemo(() => {
    const encuestasF = todasLasEncuestas.filter((e) => e.formacionId === id);
    return calcularMetricasSatisfaccion(encuestasF);
  }, [todasLasEncuestas, id]);

  const [activeTab, setActiveTab] = useState<'sesiones' | 'asistencia' | 'satisfaccion'>('sesiones');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [page, setPage] = useState(1);
  const [crearSesionOpen, setCrearSesionOpen] = useState(false);
  const [certificadosOpen, setCertificadosOpen] = useState(false);
  const [editingSesion, setEditingSesion] = useState<Sesion | undefined>(undefined);

  const handleCopyRegistroLink = async () => {
    if (!formacion) return;
    const url = `${window.location.origin}/registro/${formacion.id}`;
    try {
      await navigator.clipboard.writeText(url);
      toast.success('Enlace copiado', {
        description: 'Compártelo con los asistentes para que se registren en la formación.',
      });
    } catch {
      toast.error('No se pudo copiar el enlace', { description: url });
    }
  };

  const abrirEditarSesion = (s: Sesion) => {
    setEditingSesion(s);
    setCrearSesionOpen(true);
  };

  useEffect(() => {
    setSelected(new Set());
    setPage(1);
  }, [id]);

  const totalPages = Math.max(1, Math.ceil(sesiones.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const startIndex = (currentPage - 1) * PAGE_SIZE;
  const endIndex = Math.min(startIndex + PAGE_SIZE, sesiones.length);
  const pageItems = sesiones.slice(startIndex, endIndex);

  const allSelected = sesiones.length > 0 && selected.size === sesiones.length;

  const toggleAll = (checked: boolean) => {
    setSelected(checked ? new Set(sesiones.map((s) => s.id)) : new Set());
  };

  const toggleOne = (sesionId: string, checked: boolean) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (checked) next.add(sesionId);
      else next.delete(sesionId);
      return next;
    });
  };

  if (!formacion) {
    return (
      <div className="flex flex-col items-center gap-4 py-16 text-center">
        <p className="text-sm text-muted-foreground">No se encontró la formación solicitada.</p>
        <button
          type="button"
          onClick={() => navigate('/ia-academy/formaciones')}
          className="flex h-9 w-9 items-center justify-center rounded-full border bg-card text-foreground shadow-sm transition-colors hover:bg-accent"
          aria-label="Volver a Formaciones"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Cabecera */}
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <button
            type="button"
            onClick={() => navigate('/ia-academy/formaciones')}
            aria-label="Volver a Formaciones"
            title="Volver a Formaciones"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border bg-card text-foreground shadow-sm transition-colors hover:bg-accent"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold tracking-tight leading-tight text-foreground truncate">
                {formacion.nombre}
              </h1>
              <span
                className={cn(
                  'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold',
                  ESTADO_FORMACION_COLOR[formacion.estado],
                )}
              >
                {formacion.estado}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
                <Star
                  className={cn(
                    'h-3 w-3',
                    metricasSatisfaccion.totalRespuestas > 0 ? 'fill-amber-400 text-amber-400' : '',
                  )}
                />
                {metricasSatisfaccion.totalRespuestas > 0
                  ? `${metricasSatisfaccion.promedioGeneral.toFixed(1)} (${metricasSatisfaccion.totalRespuestas})`
                  : 'Sin calificación'}
              </span>
            </div>
            <p className="text-muted-foreground text-sm mt-0.5">{formacion.descripcion || 'Sin descripción.'}</p>

            {/* Metadatos rápidos */}
            <div className="flex flex-wrap items-center gap-3 mt-2.5 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1">
                <Building2 className="h-3.5 w-3.5 text-primary" />
                <strong className="text-foreground">{formacion.empresa ?? formacion.tipoOrganizacion}</strong>
              </span>
              <span>·</span>
              <span>
                Plan: <strong className="text-foreground">{formacion.plan}</strong>
              </span>
              <span>·</span>
              <span>
                Valor: <strong className="text-foreground">{formatDinero(formacion.dinero)}</strong>
              </span>
              <span>·</span>
              <span>
                Trainer: <strong className="text-foreground">{formacion.trainer ?? 'Sin asignar'}</strong>
              </span>
              <span>·</span>
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                {formacion.horasRealizadas}/{formacion.horasTotales}h
              </span>
              {estudiantesFormacion.length > 0 && (
                <>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1">
                    <Award className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                    Asistencia: <strong className="text-foreground">{metricasAsistencia.porcentajePromedio}%</strong>
                  </span>
                </>
              )}
              {formacion.propuestaUrl && (
                <>
                  <span>·</span>
                  <a
                    href={formacion.propuestaUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-primary font-semibold hover:underline"
                  >
                    <FileText className="h-3.5 w-3.5" />
                    Propuesta adjunta
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => setCertificadosOpen(true)}
            aria-label="Generador masivo de certificados"
            title="Generador masivo de certificados"
            className="flex h-9 w-9 items-center justify-center rounded-full border bg-card text-foreground shadow-sm transition-colors hover:bg-accent hover:text-primary"
          >
            <GraduationCap className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => navigate(`/ia-academy/formaciones/${formacion.id}/editar`)}
            aria-label="Editar formación"
            title="Editar formación"
            className="flex h-9 w-9 items-center justify-center rounded-full border bg-card text-foreground shadow-sm transition-colors hover:bg-accent"
          >
            <Settings2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={handleCopyRegistroLink}
            aria-label="Copiar enlace de registro de asistentes"
            title="Copiar enlace de registro de asistentes"
            className="flex h-9 w-9 items-center justify-center rounded-full border bg-card text-foreground shadow-sm transition-colors hover:bg-accent"
          >
            <UsersIcon className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingSesion(undefined);
              setCrearSesionOpen(true);
            }}
            aria-label="Nueva sesión"
            title="Nueva sesión"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm transition-colors hover:bg-primary/90"
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Pestañas de Vista: Sesiones / Matriz de Asistencia / Satisfacción */}
      <div className="flex items-center gap-1 border-b border-border pb-1">
        <button
          type="button"
          onClick={() => setActiveTab('sesiones')}
          className={cn(
            'flex items-center gap-2 border-b-2 px-3.5 py-2 text-xs font-semibold transition-colors',
            activeTab === 'sesiones'
              ? 'border-primary text-primary'
              : 'border-transparent text-muted-foreground hover:text-foreground',
          )}
        >
          <CalendarDays className="h-4 w-4" />
          Sesiones ({sesiones.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('asistencia')}
          className={cn(
            'flex items-center gap-2 border-b-2 px-3.5 py-2 text-xs font-semibold transition-colors',
            activeTab === 'asistencia'
              ? 'border-primary text-primary'
              : 'border-transparent text-muted-foreground hover:text-foreground',
          )}
        >
          <Award className="h-4 w-4" />
          Matriz de Asistencia ({estudiantesFormacion.length} estudiantes)
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('satisfaccion')}
          className={cn(
            'flex items-center gap-2 border-b-2 px-3.5 py-2 text-xs font-semibold transition-colors',
            activeTab === 'satisfaccion'
              ? 'border-primary text-primary'
              : 'border-transparent text-muted-foreground hover:text-foreground',
          )}
        >
          <MessageSquare className="h-4 w-4" />
          Satisfacción ({metricasSatisfaccion.totalRespuestas})
        </button>
      </div>

      {activeTab === 'sesiones' ? (
        <>
          <div className="flex items-center gap-2.5 rounded-lg border border-border bg-card px-4 py-2.5 shadow-sm">
            <Checkbox
              checked={allSelected}
              onCheckedChange={(checked) => toggleAll(checked === true)}
              aria-label="Seleccionar todo"
              disabled={sesiones.length === 0}
            />
            <span className="text-sm font-medium text-foreground">Seleccionar todo</span>
            <span className="ml-auto text-xs text-muted-foreground">
              {selected.size} / {sesiones.length}
            </span>
          </div>

          {sesiones.length === 0 ? (
            <div className="rounded-lg border border-border bg-card py-16 text-center text-sm text-muted-foreground shadow-sm">
              Esta formación aún no tiene sesiones programadas.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {pageItems.map((s) => (
                <SesionCard
                  key={s.id}
                  sesion={s}
                  selected={selected.has(s.id)}
                  onToggle={(checked) => toggleOne(s.id, checked)}
                  onEdit={abrirEditarSesion}
                />
              ))}
            </div>
          )}

          <PaginationBar
            page={currentPage}
            totalPages={totalPages}
            totalItems={sesiones.length}
            startIndex={startIndex}
            endIndex={endIndex}
            onPageChange={setPage}
            itemLabel="sesiones"
            className="rounded-lg border border-border shadow-sm"
          />

          <BulkSesionesActionsBar
            selectedIds={selected}
            sesiones={sesiones}
            formacionId={formacion.id}
            onClearSelection={() => setSelected(new Set())}
          />
        </>
      ) : activeTab === 'asistencia' ? (
        <MatrizAsistenciaFormacion
          formacion={formacion}
          sesiones={sesiones}
          estudiantes={estudiantesFormacion}
        />
      ) : (
        <EncuestasAnalyticsView
          formacion={formacion}
          sesiones={sesiones}
        />
      )}

      <CrearSesionFormacionDialog
        open={crearSesionOpen}
        onOpenChange={(o) => {
          setCrearSesionOpen(o);
          if (!o) setEditingSesion(undefined);
        }}
        formacion={formacion}
        sesion={editingSesion}
      />

      <GeneradorCertificadosDialog
        open={certificadosOpen}
        onOpenChange={setCertificadosOpen}
        formacion={formacion}
        estudiantes={estudiantesFormacion}
        sesiones={sesiones}
      />
    </div>
  );
}


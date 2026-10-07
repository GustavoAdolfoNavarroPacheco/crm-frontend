import { useEffect, useMemo, useState, type ReactNode } from 'react';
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
  Layers,
  Wallet,
  UserRound,
  Clock,
  CalendarDays,
  Award,
  GraduationCap,
  MessageSquare,
  ListChecks,
  Info,
  type LucideIcon,
} from 'lucide-react';
import { toast } from '@/lib/toast';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { PaginationBar } from '@/components/ui/pagination-bar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { EtiquetaEstado } from '@/components/shared/EtiquetaEstado';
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
import { Sesion, ESTADO_FORMACION_SUAVE, TIPO_ORGANIZACION_SUAVE, formatDinero } from '../data/formacionesData';
import { cn } from '@/lib/utils';

const PAGE_SIZE = 6;

/** Fila del panel de información: ícono y rótulo a la izquierda, valor a la derecha. */
function FilaInfo({ icono: Icono, etiqueta, children }: { icono: LucideIcon; etiqueta: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 py-2 text-sm">
      <dt className="flex shrink-0 items-center gap-2 text-muted-foreground">
        <Icono className="h-4 w-4" aria-hidden="true" />
        {etiqueta}
      </dt>
      <dd className="min-w-0 truncate text-right font-medium text-foreground">{children}</dd>
    </div>
  );
}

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
  const [modoSeleccion, setModoSeleccion] = useState(false);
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
    setModoSeleccion(false);
    setPage(1);
  }, [id]);

  const salirDeSeleccion = () => {
    setSelected(new Set());
    setModoSeleccion(false);
  };

  const cambiarPestana = (pestana: typeof activeTab) => {
    if (pestana !== 'sesiones') salirDeSeleccion();
    setActiveTab(pestana);
  };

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
        <Button type="button" variant="outline" size="icon" className="bg-card shadow-xs" onClick={() => navigate('/ia-academy/formaciones')} aria-label="Volver a Formaciones">
          <ArrowLeft className="h-4 w-4" />
        </Button>
      </div>
    );
  }

  const conCalificacion = metricasSatisfaccion.totalRespuestas > 0;
  const quien = formacion.empresa ?? 'Particular';

  const pestanas = [
    { id: 'sesiones', etiqueta: 'Sesiones', icono: CalendarDays },
    { id: 'asistencia', etiqueta: 'Matriz de asistencia', icono: Award },
    { id: 'satisfaccion', etiqueta: 'Satisfacción', icono: MessageSquare },
  ] as const satisfies readonly { id: typeof activeTab; etiqueta: string; icono: LucideIcon }[];

  return (
    <div className="flex flex-col gap-4">
      {/* Cabecera compacta: qué formación es y sus acciones. El detalle completo vive en el botón «Información». */}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="bg-card shadow-xs"
            onClick={() => navigate('/ia-academy/formaciones')}
            aria-label="Volver a Formaciones"
            title="Volver a Formaciones"
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">Formación</span>
              <EtiquetaEstado estilo={ESTADO_FORMACION_SUAVE[formacion.estado]}>{formacion.estado}</EtiquetaEstado>
              <EtiquetaEstado estilo={TIPO_ORGANIZACION_SUAVE} punto={false}>{formacion.tipoOrganizacion}</EtiquetaEstado>
            </div>
            <h1 className="mt-1 truncate text-xl font-semibold leading-tight text-foreground" title={formacion.nombre}>{formacion.nombre}</h1>
            <p className="mt-0.5 truncate text-sm text-muted-foreground">
              {quien} · {formacion.trainer ?? 'Sin trainer'}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <Popover>
            <PopoverTrigger asChild>
              <Button type="button" variant="outline" className="bg-card shadow-xs hover:border-primary/30 hover:text-primary data-[state=open]:border-primary/30 data-[state=open]:text-primary">
                <Info className="h-4 w-4" />
                Información
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-[380px] max-w-[calc(100vw-2rem)] p-4">
              <p className="text-sm font-semibold text-foreground">Información de la formación</p>
              <p className="mt-1 text-sm text-muted-foreground">{formacion.descripcion || 'Sin descripción.'}</p>
              <dl className="mt-3 divide-y divide-border border-t border-border">
                <FilaInfo icono={Building2} etiqueta="Cliente">{quien}</FilaInfo>
                <FilaInfo icono={UserRound} etiqueta="Trainer">{formacion.trainer ?? 'Sin asignar'}</FilaInfo>
                <FilaInfo icono={Layers} etiqueta="Plan">{formacion.plan}</FilaInfo>
                <FilaInfo icono={Wallet} etiqueta="Valor">{formatDinero(formacion.dinero)}</FilaInfo>
                <FilaInfo icono={Clock} etiqueta="Horas">{formacion.horasRealizadas}/{formacion.horasTotales} h</FilaInfo>
                <FilaInfo icono={Award} etiqueta="Asistencia">
                  {estudiantesFormacion.length > 0 ? `${metricasAsistencia.porcentajePromedio}%` : <span className="font-normal text-muted-foreground">Sin estudiantes</span>}
                </FilaInfo>
                <FilaInfo icono={Star} etiqueta="Calificación">
                  {conCalificacion ? (
                    `${metricasSatisfaccion.promedioGeneral.toFixed(1)} (${metricasSatisfaccion.totalRespuestas})`
                  ) : (
                    <span className="font-normal text-muted-foreground">Sin calificación</span>
                  )}
                </FilaInfo>
                <FilaInfo icono={FileText} etiqueta="Propuesta">
                  {formacion.propuestaUrl ? (
                    <a href={formacion.propuestaUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-primary hover:underline">
                      Ver adjunta
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  ) : (
                    <span className="font-normal text-muted-foreground">Sin adjuntar</span>
                  )}
                </FilaInfo>
              </dl>
            </PopoverContent>
          </Popover>
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="bg-card shadow-xs hover:border-primary/30 hover:text-primary"
            onClick={() => setCertificadosOpen(true)}
            aria-label="Generador masivo de certificados"
            title="Generador masivo de certificados"
          >
            <GraduationCap className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="bg-card shadow-xs hover:border-primary/30 hover:text-primary"
            onClick={handleCopyRegistroLink}
            aria-label="Copiar enlace de registro de asistentes"
            title="Copiar enlace de registro de asistentes"
          >
            <UsersIcon className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="bg-card shadow-xs hover:border-primary/30 hover:text-primary"
            onClick={() => navigate(`/ia-academy/formaciones/${formacion.id}/editar`)}
            aria-label="Editar formación"
            title="Editar formación"
          >
            <Settings2 className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            onClick={() => {
              setEditingSesion(undefined);
              setCrearSesionOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Nueva sesión
          </Button>
        </div>
      </header>

      {/* Pestañas de vista; a la derecha, el control de selección de las sesiones. */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border">
        <div role="tablist" className="flex items-center gap-1">
          {pestanas.map(({ id: pestana, etiqueta, icono: Icono }) => (
            <button
              key={pestana}
              type="button"
              role="tab"
              aria-selected={activeTab === pestana}
              onClick={() => cambiarPestana(pestana)}
              className={cn(
                '-mb-px flex items-center gap-2 border-b-2 px-3.5 py-2.5 text-sm font-semibold transition-colors',
                activeTab === pestana
                  ? 'border-primary text-primary'
                  : 'border-transparent text-muted-foreground hover:text-foreground',
              )}
            >
              <Icono className="h-4 w-4" />
              {etiqueta}
            </button>
          ))}
        </div>

        {activeTab === 'sesiones' && sesiones.length > 0 &&
          (modoSeleccion ? (
            <div className="flex items-center gap-3 pb-1.5">
              <label className="flex items-center gap-2 text-xs font-medium text-foreground">
                <Checkbox checked={allSelected} onCheckedChange={(checked) => toggleAll(checked === true)} aria-label="Seleccionar todas las sesiones" />
                Todas
                <span className="font-normal tabular-nums text-muted-foreground">
                  {selected.size}/{sesiones.length}
                </span>
              </label>
              <Button type="button" variant="ghost" size="sm" className="h-8 px-2.5 text-xs" onClick={salirDeSeleccion}>
                Cancelar
              </Button>
            </div>
          ) : (
            <Button type="button" variant="outline" size="sm" className="mb-1.5 h-8 gap-1.5 bg-card px-2.5 text-xs shadow-xs" onClick={() => setModoSeleccion(true)}>
              <ListChecks className="h-3.5 w-3.5" />
              Seleccionar
            </Button>
          ))}
      </div>

      {activeTab === 'sesiones' ? (
        <>
          {sesiones.length === 0 ? (
            <div className="rounded-lg border border-border bg-card py-16 text-center text-sm text-muted-foreground shadow-xs">
              Esta formación aún no tiene sesiones programadas.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {pageItems.map((s) => (
                <SesionCard
                  key={s.id}
                  sesion={s}
                  selected={selected.has(s.id)}
                  modoSeleccion={modoSeleccion}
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
            className="rounded-lg border border-border shadow-xs"
          />

          <BulkSesionesActionsBar
            selectedIds={selected}
            sesiones={sesiones}
            formacionId={formacion.id}
            onClearSelection={salirDeSeleccion}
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


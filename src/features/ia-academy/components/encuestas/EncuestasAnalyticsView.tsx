import { useMemo, useState } from 'react';
import {
  Star,
  Download,
  QrCode,
  Users,
  TrendingUp,
  AlertTriangle,
  MessageSquare,
  Sparkles,
  Award,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { BuscadorFiltro, CampoFiltro, FiltrosDesplegable, SelectorFiltro } from '@/components/shared/filtros/ControlesFiltro';
import { Formacion, Sesion } from '../../data/formacionesData';
import { useEncuestas, exportarEncuestasCSV } from '../../data/encuestasStore';
import { calcularMetricasSatisfaccion } from '../../data/encuestasData';
import { EtiquetaEstado } from '@/components/shared/EtiquetaEstado';
import { KpiCard } from '@/components/shared/metricas/KpiCard';
import { KpiGrid } from '@/components/shared/metricas/KpiGrid';
import { EncuestaQrDialog } from './EncuestaQrDialog';
import { cn } from '@/lib/utils';

interface EncuestasAnalyticsViewProps {
  formacion: Formacion;
  sesiones: Sesion[];
}

export function EncuestasAnalyticsView({ formacion, sesiones }: EncuestasAnalyticsViewProps) {
  const todasLasEncuestas = useEncuestas();
  const [selectedSesionId, setSelectedSesionId] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [qrOpen, setQrOpen] = useState(false);

  // Encuestas filtradas por esta formación
  const encuestasFormacion = useMemo(() => {
    return todasLasEncuestas.filter((e) => e.formacionId === formacion.id);
  }, [todasLasEncuestas, formacion.id]);

  // Filtradas por sesión y búsqueda
  const encuestasFiltradas = useMemo(() => {
    return encuestasFormacion.filter((e) => {
      const matchSesion = selectedSesionId === 'all' || e.sesionId === selectedSesionId;
      const matchSearch =
        searchTerm.trim() === '' ||
        (e.estudianteNombre && e.estudianteNombre.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (e.comentarios && e.comentarios.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (e.sesionNombre && e.sesionNombre.toLowerCase().includes(searchTerm.toLowerCase()));
      return matchSesion && matchSearch;
    });
  }, [encuestasFormacion, selectedSesionId, searchTerm]);

  // Métricas calculadas
  const metricas = useMemo(() => {
    return calcularMetricasSatisfaccion(encuestasFiltradas);
  }, [encuestasFiltradas]);

  const activos = (searchTerm.trim() ? 1 : 0) + (selectedSesionId !== 'all' ? 1 : 0);
  const limpiarFiltros = () => {
    setSearchTerm('');
    setSelectedSesionId('all');
  };

  const handleExportar = () => {
    exportarEncuestasCSV(encuestasFiltradas, formacion.nombre);
  };

  const hayRespuestas = metricas.totalRespuestas > 0;

  const dimensiones = [
    { label: 'Satisfacción general', score: metricas.promedioSatisfaccion, desc: 'Experiencia global del estudiante' },
    { label: 'Contenido', score: metricas.promedioContenido, desc: 'Temas claros, aplicables y actualizados' },
    { label: 'Trainer', score: metricas.promedioPedagogia, desc: 'Claridad explicativa y facilitación docente' },
    { label: 'Aplicabilidad', score: metricas.promedioAplicabilidad, desc: 'Utilidad en proyectos reales y laborales' },
  ];

  const renderStars = (score: number) => {
    return (
      <div className="flex items-center gap-0.5 text-amber-500">
        {[1, 2, 3, 4, 5].map((s) => (
          <Star
            key={s}
            className={cn(
              'h-3.5 w-3.5',
              s <= Math.round(score) ? 'fill-amber-400 text-amber-400' : 'text-muted-foreground/30',
            )}
          />
        ))}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* 4 KPIs de Satisfacción */}
      <KpiGrid>
        <KpiCard
          indice={0}
          icon={Star}
          label="CSAT promedio"
          value={metricas.totalRespuestas > 0 ? metricas.promedioGeneral : '—'}
          formato={(v) => `${v.toFixed(1)} / 5`}
          contexto={`${metricas.totalRespuestas} ${metricas.totalRespuestas === 1 ? 'respuesta' : 'respuestas'}`}
        />
        <KpiCard
          indice={1}
          icon={TrendingUp}
          label="Net Promoter Score (NPS)"
          value={metricas.totalRespuestas > 0 ? metricas.npsScore : '—'}
          formato={(v) => (v > 0 ? `+${Math.round(v)}` : `${Math.round(v)}`)}
          contexto={`${metricas.porcentajePromotores}% promotores · ${metricas.porcentajeDetractores}% detractores`}
        />
        <KpiCard
          indice={2}
          icon={Users}
          label="Total evaluaciones"
          value={metricas.totalRespuestas}
          contexto={selectedSesionId === 'all' ? 'En toda la formación' : 'En la sesión seleccionada'}
        />
        <KpiCard
          indice={3}
          icon={AlertTriangle}
          label="Alertas de calidad"
          value={metricas.alertasBajas}
          contexto={metricas.alertasBajas > 0 ? 'Respuestas con calificación ≤ 2★' : 'Sin calificaciones críticas'}
        />
      </KpiGrid>

      {/* Barra de herramientas: «Filtros» a la izquierda, acciones a la derecha. */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <FiltrosDesplegable activos={activos} onLimpiar={limpiarFiltros}>
          <CampoFiltro etiqueta="Buscar">
            <BuscadorFiltro valor={searchTerm} onChange={setSearchTerm} placeholder="Comentario, estudiante o sesión…" ancho="completo" />
          </CampoFiltro>
          <CampoFiltro etiqueta="Sesión">
            <SelectorFiltro
              valor={selectedSesionId}
              onChange={setSelectedSesionId}
              valorTodos="all"
              todos={`Todas las sesiones (${encuestasFormacion.length})`}
              etiqueta="Filtrar por sesión"
              opciones={sesiones.map((s) => ({ value: s.id, label: s.nombre }))}
              ancho="w-full"
            />
          </CampoFiltro>
        </FiltrosDesplegable>

        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" onClick={() => setQrOpen(true)} className="bg-card shadow-xs hover:border-primary/30 hover:text-primary">
            <QrCode className="h-4 w-4" />
            Código QR de encuesta
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={encuestasFiltradas.length === 0}
            onClick={handleExportar}
            className="bg-card shadow-xs hover:border-primary/30 hover:text-primary"
          >
            <Download className="h-4 w-4" />
            Exportar CSV
          </Button>
        </div>
      </div>

      {/* Desglose: calidad por dimensión y distribución de las calificaciones */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <section className="rounded-lg border border-border bg-card p-5 shadow-xs lg:col-span-2">
          <header className="flex items-start justify-between gap-3">
            <div>
              <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <Award className="h-4 w-4 text-primary" aria-hidden="true" />
                Calidad por dimensión
              </h3>
              <p className="mt-0.5 text-xs text-muted-foreground">Promedio de 1 a 5 en cada aspecto evaluado</p>
            </div>
            <EtiquetaEstado estilo="border-border bg-muted/40 text-muted-foreground" punto={false}>
              {hayRespuestas ? `${metricas.totalRespuestas} ${metricas.totalRespuestas === 1 ? 'respuesta' : 'respuestas'}` : 'Sin respuestas'}
            </EtiquetaEstado>
          </header>

          <div className="mt-4 grid grid-cols-1 gap-x-8 gap-y-5 sm:grid-cols-2">
            {dimensiones.map((dim) => (
              <div key={dim.label}>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="truncate text-sm font-medium text-foreground">{dim.label}</span>
                  <span className="shrink-0 text-sm font-semibold tabular-nums text-foreground">
                    {dim.score > 0 ? dim.score.toFixed(1) : '—'}
                    <span className="font-normal text-muted-foreground"> / 5</span>
                  </span>
                </div>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted" role="presentation">
                  <div className="h-full rounded-full bg-primary transition-all duration-300" style={{ width: `${(dim.score / 5) * 100}%` }} />
                </div>
                <p className="mt-1.5 text-xs text-muted-foreground">{dim.desc}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="flex flex-col rounded-lg border border-border bg-card p-5 shadow-xs">
          <header>
            <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <Sparkles className="h-4 w-4 text-primary" aria-hidden="true" />
              Distribución de calificaciones
            </h3>
            <p className="mt-0.5 text-xs text-muted-foreground">Cuántas respuestas recibió cada puntuación</p>
          </header>

          <div className="mt-4 flex items-center gap-3">
            <span className="text-3xl font-semibold tabular-nums leading-none text-foreground">
              {hayRespuestas ? metricas.promedioGeneral.toFixed(1) : '—'}
            </span>
            <div>
              {renderStars(metricas.promedioGeneral)}
              <p className="mt-1 text-xs text-muted-foreground">
                {hayRespuestas ? 'Calificación promedio' : 'Aún no hay respuestas'}
              </p>
            </div>
          </div>

          <ul className="mt-4 flex flex-1 flex-col justify-end gap-2.5 border-t border-border pt-4">
            {[5, 4, 3, 2, 1].map((estrellas) => {
              const cantidad = metricas.distribucionEstrellas[estrellas] || 0;
              const porcentaje = hayRespuestas ? (cantidad / metricas.totalRespuestas) * 100 : 0;
              return (
                <li key={estrellas} className="flex items-center gap-3 text-xs">
                  <span className="flex w-7 shrink-0 items-center gap-1 font-medium text-foreground">
                    {estrellas}
                    <Star className="h-3 w-3 fill-amber-400 text-amber-400" aria-hidden="true" />
                  </span>
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted" role="presentation">
                    <div className="h-full rounded-full bg-primary transition-all duration-300" style={{ width: `${porcentaje}%` }} />
                  </div>
                  <span className="w-14 shrink-0 text-right tabular-nums text-muted-foreground">
                    {cantidad}
                    <span className="ml-1 opacity-70">({Math.round(porcentaje)}%)</span>
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      {/* Lista detallada de Comentarios y Evaluaciones */}
      <div className="rounded-xl border border-border bg-card overflow-hidden shadow-xs">
        <div className="flex items-center justify-between px-4 py-3 border-b border-border bg-muted/30">
          <h3 className="text-sm font-bold text-foreground flex items-center gap-1.5">
            <MessageSquare className="h-4 w-4 text-primary" />
            Comentarios y Retroalimentación ({encuestasFiltradas.length})
          </h3>
        </div>

        {encuestasFiltradas.length === 0 ? (
          <div className="p-8 text-center text-xs text-muted-foreground">
            No se han registrado encuestas de satisfacción para esta selección.
            <div className="mt-3">
              <Button size="sm" variant="outline" onClick={() => setQrOpen(true)} className="gap-1.5 text-xs">
                <QrCode className="h-3.5 w-3.5 text-primary" />
                Generar Código QR para recopilar respuestas
              </Button>
            </div>
          </div>
        ) : (
          <div className="divide-y divide-border max-h-[400px] overflow-y-auto">
            {encuestasFiltradas.map((encuesta) => (
              <div key={encuesta.id} className="p-4 hover:bg-muted/20 transition-colors space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-xs text-foreground">
                      {encuesta.estudianteNombre || 'Estudiante Anónimo'}
                    </span>
                    {encuesta.sesionNombre && (
                      <span className="rounded-md border bg-muted/60 px-1.5 py-0.5 text-[10px] text-muted-foreground">
                        {encuesta.sesionNombre}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    {renderStars(encuesta.puntuacionPromedio)}
                    <span className="text-xs font-bold text-foreground">
                      {encuesta.puntuacionPromedio.toFixed(1)}
                    </span>
                    <span className="text-[10px] text-muted-foreground">
                      {new Date(encuesta.fechaCreacion).toLocaleDateString('es-CO')}
                    </span>
                  </div>
                </div>

                {encuesta.comentarios ? (
                  <p className="text-xs text-foreground bg-muted/40 p-2.5 rounded-lg border border-border/60 italic">
                    "{encuesta.comentarios}"
                  </p>
                ) : (
                  <p className="text-[11px] text-muted-foreground italic">Sin comentarios adicionales.</p>
                )}

                {/* Subcalificaciones */}
                <div className="flex flex-wrap items-center gap-3 text-[10px] text-muted-foreground pt-0.5">
                  <span>General: <strong>{encuesta.q1SatisfaccionGeneral}★</strong></span>
                  <span>·</span>
                  <span>Contenido: <strong>{encuesta.q2RelevanciaContenido}★</strong></span>
                  <span>·</span>
                  <span>Trainer: <strong>{encuesta.q3EnfoquePedagogico}★</strong></span>
                  <span>·</span>
                  <span>Aplicabilidad: <strong>{encuesta.q4AplicabilidadPractica}★</strong></span>
                  <span>·</span>
                  <span>NPS: <strong>{encuesta.q5RecomendacionNps}/10</strong></span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Modal de Código QR */}
      <EncuestaQrDialog
        open={qrOpen}
        onOpenChange={setQrOpen}
        formacionId={formacion.id}
        formacionNombre={formacion.nombre}
        sesionId={selectedSesionId !== 'all' ? selectedSesionId : undefined}
        sesionNombre={
          selectedSesionId !== 'all'
            ? sesiones.find((s) => s.id === selectedSesionId)?.nombre
            : undefined
        }
      />
    </div>
  );
}

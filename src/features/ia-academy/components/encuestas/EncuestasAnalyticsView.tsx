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
  Search,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Formacion, Sesion } from '../../data/formacionesData';
import { useEncuestas, exportarEncuestasCSV } from '../../data/encuestasStore';
import { calcularMetricasSatisfaccion } from '../../data/encuestasData';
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

  const handleExportar = () => {
    exportarEncuestasCSV(encuestasFiltradas, formacion.nombre);
  };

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
      {/* Barra superior de acciones y filtros */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-3 shadow-sm">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[260px]">
          <div className="relative flex-1 min-w-[180px]">
            <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar en comentarios o estudiantes..."
              className="h-8 pl-8 text-xs bg-background"
            />
          </div>

          <Select value={selectedSesionId} onValueChange={setSelectedSesionId}>
            <SelectTrigger className="h-8 text-xs w-[180px] bg-background">
              <SelectValue placeholder="Todas las sesiones" />
            </SelectTrigger>
            <SelectContent className="text-xs">
              <SelectItem value="all">Todas las sesiones ({encuestasFormacion.length})</SelectItem>
              {sesiones.map((s) => (
                <SelectItem key={s.id} value={s.id}>
                  {s.nombre}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setQrOpen(true)}
            className="h-8 gap-1.5 text-xs"
          >
            <QrCode className="h-3.5 w-3.5 text-primary" />
            Código QR de Encuesta
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={encuestasFiltradas.length === 0}
            onClick={handleExportar}
            className="h-8 gap-1.5 text-xs"
          >
            <Download className="h-3.5 w-3.5" />
            Exportar CSV
          </Button>
        </div>
      </div>

      {/* 4 KPIs de Satisfacción */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {/* KPI 1: CSAT General */}
        <div className="rounded-xl border border-border bg-card p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">CSAT Promedio</span>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600">
              <Star className="h-4 w-4 fill-amber-500" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold tracking-tight text-foreground">
              {metricas.totalRespuestas > 0 ? metricas.promedioGeneral.toFixed(1) : '-'}
            </span>
            <span className="text-xs text-muted-foreground">/ 5.0</span>
          </div>
          <div className="mt-1 flex items-center gap-1.5">
            {renderStars(metricas.promedioGeneral)}
            <span className="text-[11px] text-muted-foreground font-medium">
              {metricas.totalRespuestas} respuestas
            </span>
          </div>
        </div>

        {/* KPI 2: Net Promoter Score (NPS) */}
        <div className="rounded-xl border border-border bg-card p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Net Promoter Score (NPS)</span>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600">
              <TrendingUp className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-1">
            <span
              className={cn(
                'text-2xl font-bold tracking-tight',
                metricas.npsScore > 0 ? 'text-emerald-600' : metricas.npsScore < 0 ? 'text-rose-600' : 'text-foreground',
              )}
            >
              {metricas.totalRespuestas > 0 ? (metricas.npsScore > 0 ? `+${metricas.npsScore}` : metricas.npsScore) : '-'}
            </span>
          </div>
          <p className="mt-1 text-[11px] text-muted-foreground">
            {metricas.porcentajePromotores}% Promotores · {metricas.porcentajeDetractores}% Detractores
          </p>
        </div>

        {/* KPI 3: Total Evaluaciones */}
        <div className="rounded-xl border border-border bg-card p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Total Evaluaciones</span>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Users className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2">
            <span className="text-2xl font-bold tracking-tight text-foreground">
              {metricas.totalRespuestas}
            </span>
          </div>
          <p className="mt-1 text-[11px] text-muted-foreground">
            {selectedSesionId === 'all' ? 'En toda la formación' : 'En la sesión seleccionada'}
          </p>
        </div>

        {/* KPI 4: Alertas de Calidad */}
        <div className="rounded-xl border border-border bg-card p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Alertas de Calidad</span>
            <div
              className={cn(
                'flex h-8 w-8 items-center justify-center rounded-lg',
                metricas.alertasBajas > 0
                  ? 'bg-rose-500/10 text-rose-600'
                  : 'bg-emerald-500/10 text-emerald-600',
              )}
            >
              <AlertTriangle className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2">
            <span
              className={cn(
                'text-2xl font-bold tracking-tight',
                metricas.alertasBajas > 0 ? 'text-rose-600' : 'text-foreground',
              )}
            >
              {metricas.alertasBajas}
            </span>
          </div>
          <p className="mt-1 text-[11px] text-muted-foreground">
            {metricas.alertasBajas > 0 ? 'Respuestas con calificación ≤ 2★' : 'Sin calificaciones críticas'}
          </p>
        </div>
      </div>

      {/* Desglose por dimensiones pedagógicas */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Dimensiones */}
        <div className="lg:col-span-2 rounded-xl border border-border bg-card p-4 shadow-sm space-y-3">
          <h3 className="text-sm font-bold text-foreground flex items-center gap-1.5">
            <Award className="h-4 w-4 text-primary" />
            Evaluación por Dimensiones de Calidad
          </h3>

          <div className="space-y-3 pt-1">
            {[
              {
                label: 'Satisfacción General',
                score: metricas.promedioSatisfaccion,
                desc: 'Experiencia global del estudiante',
              },
              {
                label: 'Calidad y Relevancia del Contenido',
                score: metricas.promedioContenido,
                desc: 'Temas claros, aplicables y actualizados',
              },
              {
                label: 'Metodología y Dominio del Trainer',
                score: metricas.promedioPedagogia,
                desc: 'Claridad explicativa y facilitación docente',
              },
              {
                label: 'Aplicabilidad Práctica en el Trabajo',
                score: metricas.promedioAplicabilidad,
                desc: 'Utilidad en proyectos reales y laborales',
              },
            ].map((dim, idx) => {
              const pct = (dim.score / 5) * 100;
              return (
                <div key={idx} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-foreground">{dim.label}</span>
                    <span className="font-bold text-foreground">
                      {dim.score > 0 ? `${dim.score.toFixed(1)} / 5.0` : '-'}
                    </span>
                  </div>
                  <div className="w-full bg-muted rounded-full h-2 overflow-hidden">
                    <div
                      className="bg-primary h-full rounded-full transition-all duration-300"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <p className="text-[10px] text-muted-foreground">{dim.desc}</p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Distribución de Estrellas */}
        <div className="rounded-xl border border-border bg-card p-4 shadow-sm space-y-3">
          <h3 className="text-sm font-bold text-foreground flex items-center gap-1.5">
            <Sparkles className="h-4 w-4 text-amber-500" />
            Distribución de Calificaciones
          </h3>

          <div className="space-y-2 pt-2">
            {[5, 4, 3, 2, 1].map((stars) => {
              const count = metricas.distribucionEstrellas[stars] || 0;
              const pct = metricas.totalRespuestas > 0 ? (count / metricas.totalRespuestas) * 100 : 0;
              return (
                <div key={stars} className="flex items-center gap-2 text-xs">
                  <span className="w-6 font-semibold text-foreground flex items-center gap-0.5">
                    {stars} <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                  </span>
                  <div className="flex-1 bg-muted rounded-full h-2 overflow-hidden">
                    <div
                      className="bg-amber-400 h-full rounded-full transition-all duration-300"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="w-8 text-right text-[11px] text-muted-foreground font-mono">
                    {count}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Lista detallada de Comentarios y Evaluaciones */}
      <div className="rounded-xl border border-border bg-card overflow-hidden shadow-sm">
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

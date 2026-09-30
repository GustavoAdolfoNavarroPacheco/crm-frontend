import { useMemo, useState } from 'react';
import {
  Search,
  Download,
  CheckCircle2,
  XCircle,
  Clock,
  Users,
  AlertTriangle,
  Award,
  Check,
  X,
  Minus,
  Sparkles,
} from 'lucide-react';
import { toast } from '@/lib/toast';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import { Formacion, Sesion } from '../../data/formacionesData';
import { Estudiante } from '../../data/estudiantesData';
import {
  useAsistencia,
  marcarAsistencia,
  marcarTodosSesion,
  marcarTodosEstudiante,
  calcularMetricasFormacion,
  calcularMetricasEstudiante,
  generarCSVMatrizAsistencia,
} from '../../data/asistenciaStore';

interface MatrizAsistenciaFormacionProps {
  formacion: Formacion;
  sesiones: Sesion[];
  estudiantes: Estudiante[];
}

type FiltroRendimiento = 'todos' | 'alto' | 'regular' | 'critico';

export function MatrizAsistenciaFormacion({
  formacion,
  sesiones,
  estudiantes,
}: MatrizAsistenciaFormacionProps) {
  const registros = useAsistencia();
  const [busqueda, setBusqueda] = useState('');
  const [filtroRendimiento, setFiltroRendimiento] = useState<FiltroRendimiento>('todos');

  // Sesiones ordenadas por fecha
  const sesionesOrdenadas = useMemo(() => {
    return [...sesiones].sort((a, b) => (a.fecha || '').localeCompare(b.fecha || ''));
  }, [sesiones]);

  const sesionIds = useMemo(() => sesionesOrdenadas.map((s) => s.id), [sesionesOrdenadas]);

  // Mapa rápido de asistencia: `${sesionId}_${estudianteId}` -> boolean
  const mapaAsistencia = useMemo(() => {
    const map = new Map<string, boolean>();
    registros.forEach((r) => {
      map.set(`${r.sesionId}_${r.estudianteId}`, r.presente);
    });
    return map;
  }, [registros]);

  // Métricas globales de la formación
  const metricasGlobales = useMemo(() => {
    return calcularMetricasFormacion(estudiantes, sesionesOrdenadas, registros);
  }, [estudiantes, sesionesOrdenadas, registros]);

  // Estudiantes con sus métricas calculadas y filtrados
  const estudiantesFiltrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();

    return estudiantes
      .map((e) => {
        const metricas = calcularMetricasEstudiante(e.id, sesionIds, registros);
        return { estudiante: e, metricas };
      })
      .filter(({ estudiante, metricas }) => {
        const matchText =
          !q ||
          estudiante.nombre.toLowerCase().includes(q) ||
          estudiante.correo.toLowerCase().includes(q) ||
          (estudiante.cedula ?? '').toLowerCase().includes(q);

        if (!matchText) return false;

        if (filtroRendimiento === 'alto') return metricas.porcentaje >= 80;
        if (filtroRendimiento === 'regular') return metricas.porcentaje >= 60 && metricas.porcentaje < 80;
        if (filtroRendimiento === 'critico') return metricas.porcentaje < 60;

        return true;
      });
  }, [estudiantes, busqueda, filtroRendimiento, sesionIds, registros]);

  // Alternar asistencia de una celda individual
  const handleToggleCelda = async (sesionId: string, estudianteId: string) => {
    const key = `${sesionId}_${estudianteId}`;
    const estadoActual = mapaAsistencia.get(key);

    let nuevoEstado: boolean;
    if (estadoActual === undefined) nuevoEstado = true;
    else if (estadoActual === true) nuevoEstado = false;
    else nuevoEstado = true;

    try {
      await marcarAsistencia(sesionId, estudianteId, nuevoEstado);
    } catch {
      toast.error('Error al actualizar asistencia');
    }
  };

  // Marcar todos presentes en una sesión
  const handleMarcarTodosSesion = async (sesion: Sesion, presente: boolean) => {
    const eIds = estudiantes.map((e) => e.id);
    try {
      await marcarTodosSesion(sesion.id, eIds, presente);
      toast.success(
        presente ? 'Todos marcados como Presentes' : 'Todos marcados como Ausentes',
        { description: `Sesión: ${sesion.nombre}` },
      );
    } catch {
      toast.error('Error al actualizar sesión');
    }
  };

  // Marcar todas las sesiones para un estudiante
  const handleMarcarTodosEstudiante = async (estudiante: Estudiante, presente: boolean) => {
    try {
      await marcarTodosEstudiante(estudiante.id, sesionIds, presente);
      toast.success(
        presente ? 'Todas las asistencias registradas' : 'Todas las inasistencias registradas',
        { description: estudiante.nombre },
      );
    } catch {
      toast.error('Error al actualizar estudiante');
    }
  };

  // Exportar matriz completa a CSV
  const handleExportarCSV = () => {
    if (estudiantes.length === 0 || sesiones.length === 0) {
      toast.error('No hay suficientes datos para exportar.');
      return;
    }

    try {
      const csv = generarCSVMatrizAsistencia(
        formacion.nombre,
        estudiantes,
        sesionesOrdenadas,
        registros,
      );
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute(
        'download',
        `matriz_asistencia_${formacion.nombre.replace(/[^a-zA-Z0-9]/g, '_')}.csv`,
      );
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      toast.success('Matriz exportada exitosamente a CSV');
    } catch {
      toast.error('Error al exportar matriz de asistencia');
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {/* 1. Tarjetas KPI de Asistencia */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-xl border border-border bg-card p-3.5 shadow-sm">
          <div className="flex items-center justify-between text-muted-foreground">
            <span className="text-xs font-semibold">Asistencia Promedio</span>
            <Award className="h-4 w-4 text-primary" />
          </div>
          <p className="mt-1.5 text-2xl font-bold text-foreground">
            {metricasGlobales.porcentajePromedio}%
          </p>
          <span
            className={cn(
              'inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold mt-1',
              metricasGlobales.porcentajePromedio >= 80
                ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                : metricasGlobales.porcentajePromedio >= 60
                  ? 'bg-amber-500/10 text-amber-700 dark:text-amber-300'
                  : 'bg-rose-500/10 text-rose-700 dark:text-rose-300',
            )}
          >
            {metricasGlobales.porcentajePromedio >= 80
              ? 'Excelente Quorum'
              : metricasGlobales.porcentajePromedio >= 60
                ? 'Quorum Aceptable'
                : 'Bajo Quorum'}
          </span>
        </div>

        <div className="rounded-xl border border-border bg-card p-3.5 shadow-sm">
          <div className="flex items-center justify-between text-muted-foreground">
            <span className="text-xs font-semibold">Estudiantes Inscritos</span>
            <Users className="h-4 w-4 text-sky-500" />
          </div>
          <p className="mt-1.5 text-2xl font-bold text-foreground">
            {metricasGlobales.totalEstudiantes}
          </p>
          <p className="text-[11px] text-muted-foreground mt-1">
            En la formación
          </p>
        </div>

        <div className="rounded-xl border border-border bg-card p-3.5 shadow-sm">
          <div className="flex items-center justify-between text-muted-foreground">
            <span className="text-xs font-semibold">Sesiones Programadas</span>
            <Clock className="h-4 w-4 text-indigo-500" />
          </div>
          <p className="mt-1.5 text-2xl font-bold text-foreground">
            {sesiones.length}
          </p>
          <p className="text-[11px] text-muted-foreground mt-1">
            {metricasGlobales.totalAsistenciasRegistradas} asistencias totales
          </p>
        </div>

        <div className="rounded-xl border border-border bg-card p-3.5 shadow-sm">
          <div className="flex items-center justify-between text-muted-foreground">
            <span className="text-xs font-semibold">Estudiantes en Riesgo</span>
            <AlertTriangle className="h-4 w-4 text-rose-500" />
          </div>
          <p className="mt-1.5 text-2xl font-bold text-rose-600 dark:text-rose-400">
            {metricasGlobales.estudiantesEnRiesgo}
          </p>
          <p className="text-[11px] text-muted-foreground mt-1">
            Asistencia &lt; 60%
          </p>
        </div>
      </div>

      {/* 2. Barra de Búsqueda, Filtros y Exportación */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card p-3 shadow-sm">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[260px]">
          <div className="relative flex-1 max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar por estudiante o correo..."
              className="h-8 pl-8 text-xs bg-background"
            />
          </div>

          <div className="flex items-center gap-1">
            {(
              [
                { id: 'todos', label: 'Todos' },
                { id: 'alto', label: '≥ 80%' },
                { id: 'regular', label: '60 - 79%' },
                { id: 'critico', label: '< 60%' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFiltroRendimiento(f.id)}
                className={cn(
                  'rounded-md px-2.5 py-1 text-xs font-medium transition-colors',
                  filtroRendimiento === f.id
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-muted/50 text-muted-foreground hover:bg-muted hover:text-foreground',
                )}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleExportarCSV}
            className="h-8 gap-1.5 text-xs shadow-sm"
          >
            <Download className="h-3.5 w-3.5 text-primary" />
            Exportar Matriz CSV
          </Button>
        </div>
      </div>

      {/* 3. Tabla Matricial */}
      {sesiones.length === 0 ? (
        <div className="rounded-lg border border-border bg-card py-16 text-center text-sm text-muted-foreground shadow-sm">
          No hay sesiones programadas en esta formación para registrar asistencia.
        </div>
      ) : estudiantes.length === 0 ? (
        <div className="rounded-lg border border-border bg-card py-16 text-center text-sm text-muted-foreground shadow-sm">
          No hay estudiantes inscritos en esta formación.
        </div>
      ) : (
        <div className="rounded-xl border border-border bg-card shadow-sm overflow-hidden">
          <div className="overflow-x-auto max-h-[600px] scrollbar-thin">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="sticky top-0 z-20 bg-muted border-b border-border">
                <tr>
                  <th className="sticky left-0 z-30 bg-muted px-4 py-3 font-semibold text-foreground min-w-[220px] max-w-[260px] border-r border-border">
                    Estudiante ({estudiantesFiltrados.length})
                  </th>
                  {sesionesOrdenadas.map((s, idx) => (
                    <th
                      key={s.id}
                      className="px-3 py-2.5 text-center min-w-[110px] max-w-[130px] border-r border-border font-medium"
                    >
                      <div className="flex flex-col items-center gap-1">
                        <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider">
                          S{idx + 1} · {s.fecha.split(' ')[0]} {s.fecha.split(' ')[1]}
                        </span>
                        <span className="truncate max-w-[100px] text-[11px] font-semibold text-foreground" title={s.nombre}>
                          {s.nombre}
                        </span>

                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <button
                              type="button"
                              className="text-[10px] text-primary hover:underline font-medium"
                            >
                              Acciones
                            </button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="center" className="text-xs">
                            <DropdownMenuItem onClick={() => handleMarcarTodosSesion(s, true)}>
                              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 mr-1.5" />
                              Marcar todos Presentes
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleMarcarTodosSesion(s, false)}>
                              <XCircle className="h-3.5 w-3.5 text-rose-600 mr-1.5" />
                              Marcar todos Ausentes
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </th>
                  ))}
                  <th className="sticky right-0 z-30 bg-muted px-4 py-3 text-center min-w-[140px] font-semibold text-foreground border-l border-border">
                    Cumplimiento
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {estudiantesFiltrados.map(({ estudiante, metricas }) => (
                  <tr
                    key={estudiante.id}
                    className="hover:bg-muted/30 transition-colors group"
                  >
                    {/* Columna fija de estudiante */}
                    <td className="sticky left-0 z-10 bg-card group-hover:[background-image:linear-gradient(hsl(var(--muted)/0.4),hsl(var(--muted)/0.4))] px-4 py-2.5 border-r border-border min-w-[220px]">
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-semibold text-foreground truncate">{estudiante.nombre}</p>
                          <p className="text-[11px] text-muted-foreground truncate">{estudiante.correo}</p>
                        </div>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <button
                              type="button"
                              title="Acciones para este estudiante"
                              className="opacity-0 group-hover:opacity-100 p-1 text-muted-foreground hover:text-foreground rounded transition-opacity"
                            >
                              <Sparkles className="h-3.5 w-3.5" />
                            </button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="start" className="text-xs">
                            <DropdownMenuItem onClick={() => handleMarcarTodosEstudiante(estudiante, true)}>
                              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 mr-1.5" />
                              Todas las sesiones Presente
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleMarcarTodosEstudiante(estudiante, false)}>
                              <XCircle className="h-3.5 w-3.5 text-rose-600 mr-1.5" />
                              Todas las sesiones Ausente
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </td>

                    {/* Celdas interactivas por sesión */}
                    {sesionesOrdenadas.map((s) => {
                      const key = `${s.id}_${estudiante.id}`;
                      const estado = mapaAsistencia.get(key);

                      return (
                        <td
                          key={s.id}
                          className="px-2 py-2 text-center border-r border-border/60"
                        >
                          <button
                            type="button"
                            onClick={() => handleToggleCelda(s.id, estudiante.id)}
                            title={`Clic para alternar asistencia (${estado === true ? 'Presente' : estado === false ? 'Ausente' : 'Sin registrar'})`}
                            className={cn(
                              'inline-flex h-7 w-7 items-center justify-center rounded-md border transition-all active:scale-95',
                              estado === true
                                ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/25'
                                : estado === false
                                  ? 'border-rose-500/40 bg-rose-500/15 text-rose-700 dark:text-rose-300 hover:bg-rose-500/25'
                                  : 'border-border bg-muted/40 text-muted-foreground hover:bg-muted',
                            )}
                          >
                            {estado === true ? (
                              <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                            ) : estado === false ? (
                              <X className="h-3.5 w-3.5 stroke-[2.5]" />
                            ) : (
                              <Minus className="h-3 w-3 opacity-40" />
                            )}
                          </button>
                        </td>
                      );
                    })}

                    {/* Columna de Resumen individual */}
                    <td className="sticky right-0 z-10 bg-card group-hover:[background-image:linear-gradient(hsl(var(--muted)/0.4),hsl(var(--muted)/0.4))] px-4 py-2.5 text-center border-l border-border min-w-[140px]">
                      <div className="flex flex-col items-center gap-1">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-foreground">
                            {metricas.asistencias}/{metricas.totalSesiones}
                          </span>
                          <span
                            className={cn(
                              'inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-bold',
                              metricas.porcentaje >= 80
                                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                : metricas.porcentaje >= 60
                                  ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                                  : 'bg-rose-500/15 text-rose-700 dark:text-rose-300',
                            )}
                          >
                            {metricas.porcentaje}%
                          </span>
                        </div>
                        <div className="w-full bg-muted rounded-full h-1.5 overflow-hidden">
                          <div
                            className={cn(
                              'h-full rounded-full transition-all',
                              metricas.porcentaje >= 80
                                ? 'bg-emerald-500'
                                : metricas.porcentaje >= 60
                                  ? 'bg-amber-500'
                                  : 'bg-rose-500',
                            )}
                            style={{ width: `${metricas.porcentaje}%` }}
                          />
                        </div>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

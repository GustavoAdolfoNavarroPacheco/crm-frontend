import { useMemo, useState } from 'react';
import {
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
  ListChecks,
} from 'lucide-react';
import { toast } from '@/lib/toast';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { ExcelTable } from '@/components/shared/ExcelTable';
import { MenuVistaTabla } from '@/components/shared/tabla/MenuVistaTabla';
import { usePreferenciasTabla } from '@/hooks/usePreferenciasTabla';
import { BuscadorFiltro, CampoFiltro, FiltrosDesplegable, SelectorFiltro } from '@/components/shared/filtros/ControlesFiltro';
import { KpiCard } from '@/components/shared/metricas/KpiCard';
import { KpiGrid } from '@/components/shared/metricas/KpiGrid';
import { ColumnConfig } from '@/types';
import { EtiquetaEstado } from '@/components/shared/EtiquetaEstado';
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
import type { MetricasAsistenciaEstudiante } from '../../data/asistenciaData';

interface MatrizAsistenciaFormacionProps {
  formacion: Formacion;
  sesiones: Sesion[];
  estudiantes: Estudiante[];
}

type FiltroRendimiento = 'todos' | 'alto' | 'regular' | 'critico';

const OPCIONES_RENDIMIENTO: { value: Exclude<FiltroRendimiento, 'todos'>; label: string }[] = [
  { value: 'alto', label: '80 % o más' },
  { value: 'regular', label: 'Entre 60 y 79 %' },
  { value: 'critico', label: 'Menos de 60 %' },
];

/** Fila de la tabla: un estudiante con sus métricas y, por cada sesión, su estado en texto (`s_<id>`) para ordenar y filtrar. */
type FilaMatriz = {
  id: string;
  estudiante: Estudiante;
  metricas: MetricasAsistenciaEstudiante;
  nombre: string;
  porcentaje: number;
} & Record<string, unknown>;

const ESTILO_PORCENTAJE = (porcentaje: number) =>
  porcentaje >= 80
    ? 'border-emerald-500/20 bg-emerald-500/5 text-emerald-700 dark:text-emerald-300'
    : porcentaje >= 60
      ? 'border-amber-500/20 bg-amber-500/5 text-amber-700 dark:text-amber-300'
      : 'border-rose-500/20 bg-rose-500/5 text-rose-700 dark:text-rose-300';

const COLOR_BARRA = (porcentaje: number) => (porcentaje >= 80 ? 'bg-emerald-500' : porcentaje >= 60 ? 'bg-amber-500' : 'bg-rose-500');

export function MatrizAsistenciaFormacion({
  formacion,
  sesiones,
  estudiantes,
}: MatrizAsistenciaFormacionProps) {
  const registros = useAsistencia();
  const vista = usePreferenciasTabla('ia-academy:tabla:matriz-asistencia');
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

  const quorum =
    metricasGlobales.porcentajePromedio >= 80
      ? 'Excelente quórum'
      : metricasGlobales.porcentajePromedio >= 60
        ? 'Quórum aceptable'
        : 'Bajo quórum';

  const activos = (busqueda.trim() ? 1 : 0) + (filtroRendimiento !== 'todos' ? 1 : 0);
  const limpiarFiltros = () => {
    setBusqueda('');
    setFiltroRendimiento('todos');
  };

  // Filas de la tabla: los datos planos permiten ordenar y filtrar por columna; el dibujo de cada celda va en `render`.
  const filas = useMemo<FilaMatriz[]>(
    () =>
      estudiantesFiltrados.map(({ estudiante, metricas }) => {
        const fila: FilaMatriz = { id: estudiante.id, estudiante, metricas, nombre: estudiante.nombre, porcentaje: metricas.porcentaje };
        sesionesOrdenadas.forEach((s) => {
          const estado = mapaAsistencia.get(`${s.id}_${estudiante.id}`);
          fila[`s_${s.id}`] = estado === true ? 'Presente' : estado === false ? 'Ausente' : 'Sin registrar';
        });
        return fila;
      }),
    [estudiantesFiltrados, sesionesOrdenadas, mapaAsistencia],
  );

  const columnas: ColumnConfig<FilaMatriz>[] = [
      {
        key: 'nombre',
        header: `Estudiante (${estudiantesFiltrados.length})`,
        width: '260px',
        render: (_v, fila) => (
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate font-semibold text-foreground">{fila.estudiante.nombre}</p>
              <p className="truncate text-xs text-muted-foreground">{fila.estudiante.correo}</p>
            </div>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  title="Acciones para este estudiante"
                  aria-label={`Acciones para ${fila.estudiante.nombre}`}
                  className="shrink-0 rounded-md p-1.5 text-muted-foreground opacity-0 transition-opacity hover:bg-accent hover:text-foreground focus-visible:opacity-100 group-hover:opacity-100 data-[state=open]:opacity-100"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="text-xs">
                <DropdownMenuItem onClick={() => handleMarcarTodosEstudiante(fila.estudiante, true)}>
                  <CheckCircle2 className="mr-1.5 h-3.5 w-3.5 text-emerald-600" />
                  Todas las sesiones presente
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleMarcarTodosEstudiante(fila.estudiante, false)}>
                  <XCircle className="mr-1.5 h-3.5 w-3.5 text-rose-600" />
                  Todas las sesiones ausente
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        ),
      },
      ...sesionesOrdenadas.map<ColumnConfig<FilaMatriz>>((sesion, idx) => ({
        key: `s_${sesion.id}`,
        headerLabel: `S${idx + 1} · ${sesion.nombre}`,
        header: (
          <span className="flex flex-col items-center leading-tight" title={sesion.nombre}>
            <span className="text-[10px] uppercase tracking-wider opacity-70">
              S{idx + 1} · {sesion.fecha.split(' ').slice(0, 2).join(' ')}
            </span>
            <span className="max-w-[110px] truncate text-xs">{sesion.nombre}</span>
          </span>
        ),
        width: '130px',
        className: 'text-center',
        render: (estado: string, fila) => (
          <button
            type="button"
            onClick={() => handleToggleCelda(sesion.id, fila.estudiante.id)}
            title={`Clic para alternar asistencia (${estado})`}
            className={cn(
              'inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border transition-all active:scale-95',
              estado === 'Presente'
                ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-700 hover:bg-emerald-500/25 dark:text-emerald-300'
                : estado === 'Ausente'
                  ? 'border-rose-500/40 bg-rose-500/15 text-rose-700 hover:bg-rose-500/25 dark:text-rose-300'
                  : 'border-border bg-muted/40 text-muted-foreground hover:bg-muted',
            )}
          >
            {estado === 'Presente' ? (
              <Check className="h-4 w-4 stroke-[2.5]" />
            ) : estado === 'Ausente' ? (
              <X className="h-4 w-4 stroke-[2.5]" />
            ) : (
              <Minus className="h-3.5 w-3.5 opacity-40" />
            )}
            <span className="sr-only">{estado}</span>
          </button>
        ),
      })),
      {
        key: 'porcentaje',
        header: 'Cumplimiento',
        width: '180px',
        render: (_v, fila) => (
          <div className="flex min-w-[130px] flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold tabular-nums text-foreground">
                {fila.metricas.asistencias}/{fila.metricas.totalSesiones}
              </span>
              <EtiquetaEstado estilo={ESTILO_PORCENTAJE(fila.metricas.porcentaje)} punto={false}>
                {fila.metricas.porcentaje}%
              </EtiquetaEstado>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted" role="presentation">
              <div className={cn('h-full rounded-full transition-all', COLOR_BARRA(fila.metricas.porcentaje))} style={{ width: `${fila.metricas.porcentaje}%` }} />
            </div>
          </div>
        ),
      },
  ];

  return (
    <div className="flex flex-col gap-4">
      {/* KPIs */}
      <KpiGrid>
        <KpiCard
          indice={0}
          icon={Award}
          label="Asistencia promedio"
          value={metricasGlobales.porcentajePromedio}
          formato={(v) => `${Math.round(v)} %`}
          progreso={{ porcentaje: metricasGlobales.porcentajePromedio, etiqueta: quorum }}
        />
        <KpiCard
          indice={1}
          icon={Users}
          label="Estudiantes inscritos"
          value={metricasGlobales.totalEstudiantes}
          contexto="En la formación"
        />
        <KpiCard
          indice={2}
          icon={Clock}
          label="Sesiones programadas"
          value={sesiones.length}
          contexto={`${metricasGlobales.totalAsistenciasRegistradas} asistencias registradas`}
        />
        <KpiCard
          indice={3}
          icon={AlertTriangle}
          label="Estudiantes en riesgo"
          value={metricasGlobales.estudiantesEnRiesgo}
          contexto="Asistencia menor a 60 %"
        />
      </KpiGrid>

      {/* Barra de herramientas: «Filtros» a la izquierda, acciones a la derecha. */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <FiltrosDesplegable activos={activos} onLimpiar={limpiarFiltros}>
          <CampoFiltro etiqueta="Buscar">
            <BuscadorFiltro valor={busqueda} onChange={setBusqueda} placeholder="Estudiante, correo o cédula…" ancho="completo" />
          </CampoFiltro>
          <CampoFiltro etiqueta="Asistencia">
            <SelectorFiltro
              valor={filtroRendimiento}
              onChange={setFiltroRendimiento}
              valorTodos="todos"
              todos="Todos los rangos"
              etiqueta="Filtrar por asistencia"
              opciones={OPCIONES_RENDIMIENTO}
              ancho="w-full"
            />
          </CampoFiltro>
        </FiltrosDesplegable>

        <div className="flex flex-wrap items-center gap-2">
          {sesiones.length > 0 && estudiantes.length > 0 && <MenuVistaTabla columnas={columnas} preferencias={vista} />}
          {sesionesOrdenadas.length > 0 && estudiantes.length > 0 && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button type="button" variant="outline" className="bg-card shadow-xs hover:border-primary/30 hover:text-primary">
                  <ListChecks className="h-4 w-4" />
                  Marcar en lote
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="text-sm">
                {sesionesOrdenadas.map((s, idx) => (
                  <DropdownMenuSub key={s.id}>
                    <DropdownMenuSubTrigger>
                      S{idx + 1} · {s.nombre}
                    </DropdownMenuSubTrigger>
                    <DropdownMenuSubContent>
                      <DropdownMenuItem onClick={() => handleMarcarTodosSesion(s, true)}>
                        <CheckCircle2 className="mr-1.5 h-3.5 w-3.5 text-emerald-600" />
                        Todos presentes
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => handleMarcarTodosSesion(s, false)}>
                        <XCircle className="mr-1.5 h-3.5 w-3.5 text-rose-600" />
                        Todos ausentes
                      </DropdownMenuItem>
                    </DropdownMenuSubContent>
                  </DropdownMenuSub>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
          <Button type="button" variant="outline" onClick={handleExportarCSV} className="bg-card shadow-xs hover:border-primary/30 hover:text-primary">
            <Download className="h-4 w-4" />
            Exportar matriz
          </Button>
        </div>
      </div>

      {/* Tabla */}
      {sesiones.length === 0 ? (
        <div className="rounded-lg border border-border bg-card py-16 text-center text-sm text-muted-foreground shadow-xs">
          No hay sesiones programadas en esta formación para registrar asistencia.
        </div>
      ) : estudiantes.length === 0 ? (
        <div className="rounded-lg border border-border bg-card py-16 text-center text-sm text-muted-foreground shadow-xs">
          No hay estudiantes inscritos en esta formación.
        </div>
      ) : (
        <ExcelTable data={filas} columns={columnas} vista={vista} />
      )}
    </div>
  );
}

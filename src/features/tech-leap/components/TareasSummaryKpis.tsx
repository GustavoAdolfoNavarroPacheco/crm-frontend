import { ListTodo, Loader2, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { MetricasTareasTechLeap } from '../data/tareasTechLeapData';
import { cn } from '@/lib/utils';

interface TareasSummaryKpisProps {
  metricas: MetricasTareasTechLeap;
}

/** Franja de KPIs resumen para Tareas. Ícono + valor en una sola fila (misma altura fija de
 * 92px y mismo lenguaje visual que `KpiTile`, usado en Reportes) en vez del layout anterior
 * (ícono arriba a la derecha, número debajo, sin alto fijo) — se sentía más genérico/comprimido
 * que el resto del área. Cada tarjeta conserva su propio color semántico (a diferencia de
 * `KpiTile`, que es de un solo color): gris para pendientes, azul para en progreso, rojo para
 * vencidas (condicional a que haya alguna) y verde para completadas. */
export function TareasSummaryKpis({ metricas }: TareasSummaryKpisProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
      <div className="flex h-[92px] items-center gap-3 rounded-xl border border-border bg-card px-4 shadow-sm">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-slate-500/10 text-slate-600 dark:text-slate-300">
          <ListTodo className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[11px] font-bold uppercase tracking-wide text-muted-foreground">Pendientes</p>
          <p className="text-2xl font-extrabold leading-tight tabular-nums text-foreground">{metricas.totalPendientes}</p>
          <p className="truncate text-[10px] text-muted-foreground">Sin empezar</p>
        </div>
      </div>

      <div className="flex h-[92px] items-center gap-3 rounded-xl border border-border bg-card px-4 shadow-sm">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-sky-500/10 text-sky-600 dark:text-sky-400">
          <Loader2 className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[11px] font-bold uppercase tracking-wide text-muted-foreground">En progreso</p>
          <p className="text-2xl font-extrabold leading-tight tabular-nums text-foreground">{metricas.totalEnProgreso}</p>
          <p className="truncate text-[10px] text-muted-foreground">Siendo atendidas</p>
        </div>
      </div>

      <div className="flex h-[92px] items-center gap-3 rounded-xl border border-border bg-card px-4 shadow-sm">
        <div className={cn('flex h-11 w-11 shrink-0 items-center justify-center rounded-lg', metricas.totalVencidas > 0 ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400' : 'bg-muted text-muted-foreground')}>
          <AlertTriangle className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[11px] font-bold uppercase tracking-wide text-muted-foreground">Vencidas</p>
          <p className={cn('text-2xl font-extrabold leading-tight tabular-nums', metricas.totalVencidas > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-foreground')}>{metricas.totalVencidas}</p>
          <p className="truncate text-[10px] text-muted-foreground">Atención inmediata</p>
        </div>
      </div>

      <div className="flex h-[92px] items-center gap-3 rounded-xl border border-border bg-card px-4 shadow-sm">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
          <CheckCircle2 className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[11px] font-bold uppercase tracking-wide text-muted-foreground">Completadas</p>
          <p className="text-2xl font-extrabold leading-tight tabular-nums text-foreground">{metricas.totalCompletadasSemana}</p>
          <p className="truncate text-[10px] text-muted-foreground">Últimos 7 días</p>
        </div>
      </div>
    </div>
  );
}

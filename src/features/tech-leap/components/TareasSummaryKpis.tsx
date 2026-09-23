import { ListTodo, Loader2, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { KpiCard } from '@/components/shared/metricas/KpiCard';
import { KpiGrid } from '@/components/shared/metricas/KpiGrid';
import { pct, plural } from '@/components/shared/metricas/formatos';
import { MetricasTareasTechLeap } from '../data/tareasTechLeapData';

interface TareasSummaryKpisProps {
  metricas: MetricasTareasTechLeap;
}

/** Resumen de Tareas con la misma franja de KPIs que las páginas de Métricas. */
export function TareasSummaryKpis({ metricas }: TareasSummaryKpisProps) {
  const abiertas = metricas.totalPendientes + metricas.totalEnProgreso;

  return (
    <KpiGrid>
      <KpiCard indice={0} icon={ListTodo} label="Pendientes" value={metricas.totalPendientes} contexto="Sin empezar" />
      <KpiCard indice={1} icon={Loader2} label="En progreso" value={metricas.totalEnProgreso} contexto="Siendo atendidas" />
      <KpiCard
        indice={2}
        icon={AlertTriangle}
        label="Vencidas"
        value={metricas.totalVencidas}
        progreso={
          abiertas > 0
            ? { porcentaje: pct(metricas.totalVencidas, abiertas), etiqueta: `de ${plural(abiertas, 'abierta')}` }
            : undefined
        }
        contexto={abiertas > 0 ? undefined : 'Sin tareas abiertas'}
      />
      <KpiCard indice={3} icon={CheckCircle2} label="Completadas" value={metricas.totalCompletadasSemana} contexto="Últimos 7 días" />
    </KpiGrid>
  );
}

import { TrendingUp, Award, Percent, DollarSign } from 'lucide-react';
import { KpiCard } from '@/components/shared/metricas/KpiCard';
import { KpiGrid } from '@/components/shared/metricas/KpiGrid';
import { fmtCOP, fmtPct, plural } from '@/components/shared/metricas/formatos';
import { MetricasTechLeap, ETAPAS_OPORTUNIDAD_ACTIVAS } from '../data/oportunidadesData';

interface TechLeapSummaryKpisProps {
  metricas: MetricasTechLeap;
  /** Los montos solo los ven Comercial y Líderes (misma regla que la tabla y el Kanban). */
  puedeVerValores: boolean;
}

const OCULTO = '•••••';

/** Resumen de Oportunidades con la misma franja de KPIs que las páginas de Métricas. */
export function TechLeapSummaryKpis({ metricas, puedeVerValores }: TechLeapSummaryKpisProps) {
  const activas = [...ETAPAS_OPORTUNIDAD_ACTIVAS].reduce((s, etapa) => s + (metricas.porEtapa[etapa]?.cantidad ?? 0), 0);
  const cerradas = metricas.cantidadGanadas + metricas.cantidadPerdidas;
  const monto = (valor: number) => (puedeVerValores ? valor : OCULTO);

  return (
    <KpiGrid>
      <KpiCard
        indice={0}
        icon={TrendingUp}
        label="Pipeline activo"
        value={monto(metricas.totalPipelineActivo)}
        formato={fmtCOP}
        contexto={activas > 0 ? plural(activas, 'oportunidad activa', 'oportunidades activas') : 'Sin oportunidades activas'}
      />
      <KpiCard
        indice={1}
        icon={Award}
        label="Ganado"
        value={monto(metricas.totalGanado)}
        formato={fmtCOP}
        contexto={metricas.cantidadGanadas > 0 ? plural(metricas.cantidadGanadas, 'oportunidad ganada', 'oportunidades ganadas') : 'Aún sin oportunidades ganadas'}
      />
      <KpiCard
        indice={2}
        icon={Percent}
        label="Tasa de conversión"
        value={cerradas > 0 ? metricas.tasaConversion : '—'}
        formato={fmtPct}
        progreso={cerradas > 0 ? { porcentaje: metricas.tasaConversion, etiqueta: `${metricas.cantidadGanadas} de ${cerradas} cerradas` } : undefined}
        contexto={cerradas > 0 ? undefined : 'Sin oportunidades cerradas'}
      />
      <KpiCard
        indice={3}
        icon={DollarSign}
        label="Ticket promedio"
        value={metricas.cantidadGanadas > 0 ? monto(metricas.ticketPromedio) : '—'}
        formato={fmtCOP}
        contexto="Por oportunidad ganada"
      />
    </KpiGrid>
  );
}

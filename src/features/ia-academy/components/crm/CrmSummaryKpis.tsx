import { TrendingUp, Award, Percent, DollarSign } from 'lucide-react';
import { KpiCard } from '@/components/shared/metricas/KpiCard';
import { KpiGrid } from '@/components/shared/metricas/KpiGrid';
import { fmtCOP, fmtPct, plural } from '@/components/shared/metricas/formatos';
import { MetricasCrm } from '../../data/crmOportunidadesData';

interface CrmSummaryKpisProps {
  metricas: MetricasCrm;
}

/** Resumen de Oportunidades con la misma franja de KPIs que las páginas de Métricas (ver `HubuxSummaryKpis`). */
export function CrmSummaryKpis({ metricas }: CrmSummaryKpisProps) {
  const enNegociacion = metricas.cantidadOportunidades - metricas.cantidadGanadas - metricas.cantidadPerdidas;
  const cerradas = metricas.cantidadGanadas + metricas.cantidadPerdidas;

  return (
    <KpiGrid>
      <KpiCard
        indice={0}
        icon={TrendingUp}
        label="Pipeline activo"
        value={metricas.totalPipelineActivo}
        formato={fmtCOP}
        contexto={plural(enNegociacion, 'negocio en negociación', 'negocios en negociación')}
      />
      <KpiCard
        indice={1}
        icon={Award}
        label="Oportunidades ganadas"
        value={metricas.totalGanado}
        formato={fmtCOP}
        contexto={plural(metricas.cantidadGanadas, 'formación concretada', 'formaciones concretadas')}
      />
      <KpiCard
        indice={2}
        icon={Percent}
        label="Tasa de conversión"
        value={metricas.tasaConversion}
        formato={fmtPct}
        progreso={cerradas > 0 ? { porcentaje: metricas.tasaConversion, etiqueta: `${metricas.cantidadGanadas} de ${cerradas} cerradas` } : undefined}
        contexto={cerradas > 0 ? undefined : 'Aún no hay oportunidades cerradas'}
      />
      <KpiCard
        indice={3}
        icon={DollarSign}
        label="Ticket promedio ganado"
        value={metricas.ticketPromedio}
        formato={fmtCOP}
        contexto="Por programa formativo cerrado"
      />
    </KpiGrid>
  );
}

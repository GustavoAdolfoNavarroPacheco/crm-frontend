import { TrendingUp, Receipt, CheckCircle2, ListChecks } from 'lucide-react';
import { KpiCard } from '@/components/shared/metricas/KpiCard';
import { KpiGrid } from '@/components/shared/metricas/KpiGrid';
import { fmtCOP, fmtPct, pct, plural } from '@/components/shared/metricas/formatos';
import { MetricasHubux } from '../data/oportunidadesHubuxData';

interface HubuxSummaryKpisProps {
  metricas: MetricasHubux;
}

/** Resumen de Oportunidades con la misma franja de KPIs que las páginas de Métricas. */
export function HubuxSummaryKpis({ metricas }: HubuxSummaryKpisProps) {
  const cerradas = metricas.porEtapa.Cerrado.cantidad;
  const facturadas = metricas.porEtapa.Facturado.cantidad;
  const participacionActivas = pct(metricas.cantidadActivas, metricas.cantidadOportunidades);

  return (
    <KpiGrid>
      <KpiCard
        indice={0}
        icon={TrendingUp}
        label="Pipeline activo"
        value={metricas.totalPipelineActivo}
        formato={fmtCOP}
        contexto="Valor de Prospecto a Reservado"
      />
      <KpiCard
        indice={1}
        icon={Receipt}
        label="Por facturar"
        value={metricas.totalPorFacturar}
        formato={fmtCOP}
        contexto={cerradas > 0 ? plural(cerradas, 'oportunidad cerrada', 'oportunidades cerradas') : 'Sin cierres pendientes de factura'}
      />
      <KpiCard
        indice={2}
        icon={CheckCircle2}
        label="Facturado"
        value={metricas.totalFacturado}
        formato={fmtCOP}
        contexto={facturadas > 0 ? plural(facturadas, 'oportunidad facturada', 'oportunidades facturadas') : 'Aún sin facturas'}
      />
      <KpiCard
        indice={3}
        icon={ListChecks}
        label="Oportunidades activas"
        value={metricas.cantidadActivas}
        progreso={
          metricas.cantidadOportunidades > 0
            ? { porcentaje: participacionActivas, etiqueta: `${fmtPct(participacionActivas)} del total` }
            : undefined
        }
        contexto={metricas.cantidadOportunidades > 0 ? undefined : 'Aún no hay oportunidades'}
      />
    </KpiGrid>
  );
}

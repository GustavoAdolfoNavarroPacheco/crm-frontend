import { TrendingUp, Receipt, CheckCircle2, ListChecks } from 'lucide-react';
import { MetricasHubux, formatMonedaCop } from '../data/oportunidadesHubuxData';

interface HubuxSummaryKpisProps {
  metricas: MetricasHubux;
}

export function HubuxSummaryKpis({ metricas }: HubuxSummaryKpisProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
      <div className="rounded-lg border border-border bg-card p-4 shadow-sm">
        <div className="flex items-center justify-between">
          <p className="text-xs font-medium text-muted-foreground">Pipeline Activo</p>
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-sky-500/10 text-sky-600 dark:text-sky-400">
            <TrendingUp className="h-4 w-4" />
          </div>
        </div>
        <p className="mt-2 text-2xl font-bold tracking-tight text-foreground">
          {formatMonedaCop(metricas.totalPipelineActivo)}
        </p>
        <p className="mt-1 text-[11px] text-muted-foreground">Prospecto, Cotizado o Reservado</p>
      </div>

      <div className="rounded-lg border border-border bg-card p-4 shadow-sm">
        <div className="flex items-center justify-between">
          <p className="text-xs font-medium text-muted-foreground">Por Facturar</p>
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
            <Receipt className="h-4 w-4" />
          </div>
        </div>
        <p className="mt-2 text-2xl font-bold tracking-tight text-foreground">
          {formatMonedaCop(metricas.totalPorFacturar)}
        </p>
        <p className="mt-1 text-[11px] text-muted-foreground">{metricas.porEtapa.Cerrado.cantidad} oportunidad(es) cerradas</p>
      </div>

      <div className="rounded-lg border border-border bg-card p-4 shadow-sm">
        <div className="flex items-center justify-between">
          <p className="text-xs font-medium text-muted-foreground">Facturado</p>
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-violet-500/10 text-violet-600 dark:text-violet-400">
            <CheckCircle2 className="h-4 w-4" />
          </div>
        </div>
        <p className="mt-2 text-2xl font-bold tracking-tight text-foreground">
          {formatMonedaCop(metricas.totalFacturado)}
        </p>
        <p className="mt-1 text-[11px] text-muted-foreground">{metricas.porEtapa.Facturado.cantidad} oportunidad(es)</p>
      </div>

      <div className="rounded-lg border border-border bg-card p-4 shadow-sm">
        <div className="flex items-center justify-between">
          <p className="text-xs font-medium text-muted-foreground">Oportunidades Activas</p>
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-amber-500/10 text-amber-600 dark:text-amber-400">
            <ListChecks className="h-4 w-4" />
          </div>
        </div>
        <p className="mt-2 text-2xl font-bold tracking-tight text-foreground">{metricas.cantidadActivas}</p>
        <p className="mt-1 text-[11px] text-muted-foreground">de {metricas.cantidadOportunidades} en total</p>
      </div>
    </div>
  );
}

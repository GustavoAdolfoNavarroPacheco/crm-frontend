import React from 'react';
import { TrendingUp, Award, Percent, DollarSign } from 'lucide-react';
import { MetricasCrm, formatMonedaCop } from '../../data/crmOportunidadesData';

interface CrmSummaryKpisProps {
  metricas: MetricasCrm;
}

export function CrmSummaryKpis({ metricas }: CrmSummaryKpisProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
      {/* 1. Pipeline Activo */}
      <div className="rounded-lg border border-border bg-card p-4 shadow-sm">
        <div className="flex items-center justify-between">
          <p className="text-xs font-medium text-muted-foreground">Pipeline Activo</p>
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-blue-500/10 text-blue-600 dark:text-blue-400">
            <TrendingUp className="h-4 w-4" />
          </div>
        </div>
        <p className="mt-2 text-2xl font-bold tracking-tight text-foreground">
          {formatMonedaCop(metricas.totalPipelineActivo)}
        </p>
        <p className="mt-1 text-[11px] text-muted-foreground">
          {metricas.cantidadOportunidades - metricas.cantidadGanadas - metricas.cantidadPerdidas} negocios en negociación
        </p>
      </div>

      {/* 2. Negocios Ganados */}
      <div className="rounded-lg border border-border bg-card p-4 shadow-sm">
        <div className="flex items-center justify-between">
          <p className="text-xs font-medium text-muted-foreground">Oportunidades Ganadas</p>
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
            <Award className="h-4 w-4" />
          </div>
        </div>
        <p className="mt-2 text-2xl font-bold tracking-tight text-foreground">
          {formatMonedaCop(metricas.totalGanado)}
        </p>
        <p className="mt-1 text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
          {metricas.cantidadGanadas} formaciones concretadas
        </p>
      </div>

      {/* 3. Tasa de Conversión */}
      <div className="rounded-lg border border-border bg-card p-4 shadow-sm">
        <div className="flex items-center justify-between">
          <p className="text-xs font-medium text-muted-foreground">Tasa de Conversión</p>
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
            <Percent className="h-4 w-4" />
          </div>
        </div>
        <p className="mt-2 text-2xl font-bold tracking-tight text-foreground">
          {metricas.tasaConversion}%
        </p>
        <p className="mt-1 text-[11px] text-muted-foreground">
          {metricas.cantidadGanadas} de {metricas.cantidadGanadas + metricas.cantidadPerdidas} cerradas
        </p>
      </div>

      {/* 4. Ticket Promedio */}
      <div className="rounded-lg border border-border bg-card p-4 shadow-sm">
        <div className="flex items-center justify-between">
          <p className="text-xs font-medium text-muted-foreground">Ticket Promedio Ganado</p>
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-amber-500/10 text-amber-600 dark:text-amber-400">
            <DollarSign className="h-4 w-4" />
          </div>
        </div>
        <p className="mt-2 text-2xl font-bold tracking-tight text-foreground">
          {formatMonedaCop(metricas.ticketPromedio)}
        </p>
        <p className="mt-1 text-[11px] text-muted-foreground">
          Por programa formativo cerrado
        </p>
      </div>
    </div>
  );
}

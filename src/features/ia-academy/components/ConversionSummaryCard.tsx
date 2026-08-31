import { useState } from 'react';
import { DashboardCard } from './DashboardCard';
import { ClientesEstadosDialog } from './ClientesEstadosDialog';
import { useDashboardMetrics } from '../data/dashboardMetrics';

function ConversionRing({ percentage, size = 68, strokeWidth = 7 }: { percentage: number; size?: number; strokeWidth?: number }) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - percentage / 100);

  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="hsl(var(--muted))" strokeWidth={strokeWidth} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="hsl(var(--primary))"
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          className="transition-[stroke-dashoffset] duration-700 ease-out"
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">
        <span className="text-xs font-bold text-foreground">{percentage}%</span>
      </div>
    </div>
  );
}

export function ConversionSummaryCard({ className }: { className?: string }) {
  const [open, setOpen] = useState(false);
  const { resumenSummary: RESUMEN_SUMMARY } = useDashboardMetrics();
  const { conversion, conversionLabel, modalidad, modalidadLabel, sesiones } = RESUMEN_SUMMARY;

  return (
    <>
      <DashboardCard
        label="Resumen"
        title="Conversión y satisfacción"
        className={className}
        contentClassName="flex items-center justify-between gap-4"
        onClick={() => setOpen(true)}
      >
        <div className="flex flex-col items-center gap-2 text-center shrink-0">
          <ConversionRing percentage={conversion} />
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wide text-foreground">Conversión</p>
            <p className="text-[10px] leading-tight text-muted-foreground">{conversionLabel}</p>
          </div>
        </div>

        <div className="h-16 w-px shrink-0 bg-border" />

        <div className="min-w-0 text-right">
          <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Modalidad</p>
          <p className="text-xl md:text-2xl font-bold mt-1 text-foreground">{modalidad}</p>
          <p className="text-[11px] mt-1 text-muted-foreground">{modalidadLabel}</p>
          <p className="text-[11px] text-muted-foreground">{sesiones}</p>
        </div>
      </DashboardCard>

      <ClientesEstadosDialog open={open} onOpenChange={setOpen} />
    </>
  );
}

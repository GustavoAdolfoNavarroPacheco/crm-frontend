import { useState } from 'react';
import { DashboardCard } from './DashboardCard';
import { ClientesEstadosDialog } from './ClientesEstadosDialog';
import { useDashboardMetrics } from '../data/dashboardMetrics';
import { useAltoElemento } from '@/hooks/useAltoElemento';
import { tamanoAnillo } from '@/lib/ajusteAlto';

/** Alto que ocupan, bajo el anillo, el rótulo «Conversión» y su descripción (más el espacio entre ambos). */
const ALTO_TEXTO_BAJO_ANILLO = 44;

function ConversionRing({ percentage, size, strokeWidth = 7 }: { percentage: number; size: number; strokeWidth?: number }) {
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
  const [refContenido, alto] = useAltoElemento<HTMLDivElement>();
  // El anillo ocupa lo que sobra del alto disponible tras el texto que lleva debajo.
  const anillo = tamanoAnillo(alto - ALTO_TEXTO_BAJO_ANILLO, 52, 84);

  return (
    <>
      <DashboardCard
        label="Resumen"
        title="Conversión y modalidad"
        className={className}
        contentClassName="flex items-center justify-between gap-3 overflow-hidden"
        contenidoRef={refContenido}
        onClick={() => setOpen(true)}
      >
        <div className="flex shrink-0 flex-col items-center gap-2 text-center">
          <ConversionRing percentage={conversion} size={anillo} strokeWidth={anillo < 70 ? 6 : 7} />
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wide text-foreground">Conversión</p>
            <p className="text-[10px] leading-tight text-muted-foreground">{conversionLabel}</p>
          </div>
        </div>

        <div className="h-14 w-px shrink-0 bg-border" />

        <div className="min-w-0 text-right">
          <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Modalidad</p>
          <p className="mt-1 truncate text-xl font-bold text-foreground">{modalidad}</p>
          <p className="mt-1 text-[11px] text-muted-foreground">{modalidadLabel}</p>
          <p className="text-[11px] text-muted-foreground">{sesiones}</p>
        </div>
      </DashboardCard>

      <ClientesEstadosDialog open={open} onOpenChange={setOpen} />
    </>
  );
}

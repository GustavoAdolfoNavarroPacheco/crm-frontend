import { useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Tooltip, CartesianGrid } from 'recharts';
import { DashboardCard } from './DashboardCard';
import { RevenueDetailDialog } from './RevenueDetailDialog';
import { useDashboardMetrics } from '../data/dashboardMetrics';
import { CHART_COLORS } from '@/lib/chartColors';

const Y_TICKS = [0, 6_000_000, 12_000_000, 18_000_000, 24_000_000];
const formatK = (value: number) => `$${Math.round(value / 1000)}k`;

const LEGEND = [
  { key: 'individual', label: 'Individual', color: CHART_COLORS[0] },
  { key: 'empresa', label: 'Empresa', color: CHART_COLORS[4] },
];

export function RevenueChartCard({ className }: { className?: string }) {
  const [open, setOpen] = useState(false);
  const { ingresosData: INGRESOS_DATA } = useDashboardMetrics();

  return (
    <>
      <DashboardCard
        label="Ingresos"
        title="Individual vs empresa"
        className={className}
        contentClassName="flex flex-col"
        onClick={() => setOpen(true)}
      >
        <div className="flex-1 min-h-[180px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={INGRESOS_DATA} margin={{ top: 4, right: 8, left: -8, bottom: 0 }} barGap={6}>
              <CartesianGrid vertical={false} stroke="hsl(var(--border))" />
              <XAxis
                dataKey="periodo"
                axisLine={false}
                tickLine={false}
                tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }}
              />
              <YAxis
                ticks={Y_TICKS}
                domain={[0, 24_000_000]}
                axisLine={false}
                tickLine={false}
                tickFormatter={formatK}
                tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }}
                width={64}
              />
              <Tooltip
                cursor={{ fill: 'hsl(var(--muted))' }}
                formatter={(value) => new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(Number(value))}
                contentStyle={{
                  background: 'hsl(var(--popover))',
                  color: 'hsl(var(--popover-foreground))',
                  border: '1px solid hsl(var(--border))',
                  borderRadius: 8,
                  fontSize: 12,
                }}
              />
              <Bar dataKey="individual" name="Individual" fill={LEGEND[0].color} radius={[4, 4, 0, 0]} maxBarSize={64} />
              <Bar dataKey="empresa" name="Empresa" fill={LEGEND[1].color} radius={[4, 4, 0, 0]} maxBarSize={64} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="flex items-center gap-4 pt-2 shrink-0">
          {LEGEND.map((item) => (
            <div key={item.key} className="flex items-center gap-1.5 text-[11px]">
              <span className="h-1.5 w-1.5 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
              <span className="text-muted-foreground">{item.label}</span>
            </div>
          ))}
        </div>
      </DashboardCard>

      <RevenueDetailDialog open={open} onOpenChange={setOpen} />
    </>
  );
}

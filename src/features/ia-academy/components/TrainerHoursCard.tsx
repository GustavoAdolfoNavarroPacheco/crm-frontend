import { useState } from 'react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';
import { DashboardCard } from './DashboardCard';
import { TrainerHoursDialog } from './TrainerHoursDialog';
import { useDashboardMetrics } from '../data/dashboardMetrics';

export function TrainerHoursCard({ className }: { className?: string }) {
  const [open, setOpen] = useState(false);
  const { trainersHoras: TRAINERS_HORAS } = useDashboardMetrics();

  return (
    <>
      <DashboardCard
        label="Horas por Trainer"
        title="Distribución total de horas"
        className={className}
        contentClassName="flex flex-col items-center"
        onClick={() => setOpen(true)}
      >
        <div className="w-full flex-1 min-h-[130px]">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={TRAINERS_HORAS}
                dataKey="porcentaje"
                nameKey="nombre"
                innerRadius="60%"
                outerRadius="92%"
                paddingAngle={3}
                stroke="none"
                startAngle={90}
                endAngle={-270}
              >
                {TRAINERS_HORAS.map((t) => (
                  <Cell key={t.nombre} fill={t.color} />
                ))}
              </Pie>
              <Tooltip
                formatter={(value: number, name: string) => [`${value}%`, name]}
                contentStyle={{
                  background: 'hsl(var(--popover))',
                  color: 'hsl(var(--popover-foreground))',
                  border: '1px solid hsl(var(--border))',
                  borderRadius: 8,
                  fontSize: 12,
                }}
              />
            </PieChart>
          </ResponsiveContainer>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 pt-2 shrink-0">
          {TRAINERS_HORAS.map((t) => (
            <div key={t.nombre} className="flex items-center gap-1.5 text-[11px] whitespace-nowrap">
              <span className="h-1.5 w-1.5 rounded-full shrink-0" style={{ backgroundColor: t.color }} />
              <span className="text-muted-foreground">{t.nombre}</span>
              <span className="font-semibold text-primary">{t.porcentaje}%</span>
            </div>
          ))}
        </div>
      </DashboardCard>

      <TrainerHoursDialog open={open} onOpenChange={setOpen} />
    </>
  );
}

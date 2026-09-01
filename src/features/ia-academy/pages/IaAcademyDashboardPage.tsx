import { DashboardHeader } from '../components/DashboardHeader';
import { TrainerHoursCard } from '../components/TrainerHoursCard';
import { PerformanceHub } from '../components/PerformanceHub';
import { QuickActionsCard } from '../components/QuickActionsCard';
import { RevenueChartCard } from '../components/RevenueChartCard';
import { FocusMetricsCard } from '../components/FocusMetricsCard';
import { ConversionSummaryCard } from '../components/ConversionSummaryCard';
import { DashboardPeriodProvider } from '../data/dashboardPeriod';

/**
 * Dashboard exclusivo del rol IA Academy. Hereda el fondo y la paleta del tema
 * actual de la app (claro/oscuro, igual que el resto de páginas) en vez de un
 * esquema de color propio.
 */
export default function IaAcademyDashboardPage() {
  return (
    <DashboardPeriodProvider>
      <div className="flex flex-col gap-4 lg:h-full lg:min-h-0">
        <DashboardHeader />

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 lg:grid-rows-2 gap-3 md:gap-4 lg:flex-1 lg:min-h-0">
          <TrainerHoursCard className="lg:col-span-4 lg:row-start-1" />
          <PerformanceHub className="lg:col-span-5 lg:row-start-1" />
          <QuickActionsCard className="lg:col-span-3 lg:row-start-1" />

          <RevenueChartCard className="lg:col-span-6 lg:row-start-2" />
          <FocusMetricsCard className="lg:col-span-3 lg:row-start-2" />
          <ConversionSummaryCard className="lg:col-span-3 lg:row-start-2" />
        </div>
      </div>
    </DashboardPeriodProvider>
  );
}

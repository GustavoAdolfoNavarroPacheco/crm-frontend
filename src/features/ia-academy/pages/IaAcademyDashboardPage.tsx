import { DashboardHeader, SelectorPeriodo } from '../components/DashboardHeader';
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
      {/* MainLayout fija el alto de la página para esta ruta (`lg:h-full`, ver `needsFixedHeight`): el tablero ocupa
          exactamente la ventana y NO hace scroll. `lg:flex-1 lg:min-h-0` lo acota a ese alto; el grid reparte el resto en
          dos filas (55 % / 45 %) y cada tarjeta se adapta al alto que le toca (ver `useAltoElemento`). `lg:min-h-[600px]`
          es el piso: en una ventana más baja que eso se prefiere hacer scroll antes que aplastar las tarjetas. */}
      <div className="flex flex-col gap-4 lg:min-h-[600px] lg:flex-1">
        <DashboardHeader />

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 md:gap-4 lg:min-h-0 lg:flex-1 lg:grid-cols-12 lg:grid-rows-[minmax(0,11fr)_minmax(0,9fr)]">
          <TrainerHoursCard className="lg:col-span-4 lg:row-start-1" />
          <PerformanceHub className="lg:col-span-5 lg:row-start-1" />

          {/* Período (mes/año y flechas) sobre «Acciones rápidas», como un solo bloque de la columna derecha. */}
          <div className="flex min-h-0 flex-col gap-3 md:col-span-2 lg:col-span-3 lg:row-start-1">
            <SelectorPeriodo />
            <QuickActionsCard className="min-h-0 flex-1" />
          </div>

          <RevenueChartCard className="lg:col-span-6 lg:row-start-2" />
          <FocusMetricsCard className="lg:col-span-3 lg:row-start-2" />
          <ConversionSummaryCard className="lg:col-span-3 lg:row-start-2" />
        </div>
      </div>
    </DashboardPeriodProvider>
  );
}

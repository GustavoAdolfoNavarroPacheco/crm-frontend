import { useMemo } from 'react';
import { ChevronLeft, ChevronRight, LayoutDashboard } from 'lucide-react';
import { PageHeader } from '@/components/shared/PageHeader';
import { MonthYearFilter } from './MonthYearFilter';
import { useDashboardPeriod } from '../data/dashboardPeriod';
import { useAuth } from '@/contexts/AuthContext';
import { useData } from '@/contexts/DataContext';

/** Botón cuadrado con borde sutil, usado por la navegación de período (anterior/siguiente). */
function NavIconButton({
  children,
  label,
  onClick,
}: {
  children: React.ReactNode;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-border bg-card text-muted-foreground transition-colors hover:bg-accent hover:text-foreground shadow-sm"
    >
      {children}
    </button>
  );
}

export function DashboardHeader() {
  const { month, year, setPeriod } = useDashboardPeriod();
  const { currentUser } = useAuth();
  const { allowedUsers } = useData();

  // Primer nombre de la persona logueada, para el saludo — mismo criterio y misma cascada de
  // prioridad que el saludo del Dashboard de Tech Leap: el nombre curado en `allowed_users` es
  // más confiable que el `displayName` de Google/Microsoft (a veces viene vacío o con el nombre
  // completo), y cae hasta el usuario de correo si no hay nada mejor.
  const primerNombre = useMemo(() => {
    const nombreCompleto =
      allowedUsers.find((u) => u.email === currentUser?.email)?.nombre ||
      currentUser?.displayName ||
      currentUser?.email?.split('@')[0] ||
      '';
    return nombreCompleto.trim().split(' ')[0];
  }, [allowedUsers, currentUser]);

  const shiftPeriod = (delta: number) => {
    const base = new Date(year, month + delta, 1);
    setPeriod(base.getMonth(), base.getFullYear());
  };

  return (
    <PageHeader
      icon={LayoutDashboard}
      title="Dashboard"
      description="Resumen de actividad y rendimiento del período seleccionado."
      titleExtra={
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
          Bienvenido de nuevo{primerNombre ? <>, <span className="text-primary">{primerNombre}</span></> : ''}
        </h1>
      }
      className="pb-1"
      actions={
        <>
          <MonthYearFilter month={month} year={year} onChange={setPeriod} />

          <NavIconButton label="Período anterior" onClick={() => shiftPeriod(-1)}>
            <ChevronLeft className="h-4 w-4" />
          </NavIconButton>
          <NavIconButton label="Período siguiente" onClick={() => shiftPeriod(1)}>
            <ChevronRight className="h-4 w-4" />
          </NavIconButton>
        </>
      }
    />
  );
}

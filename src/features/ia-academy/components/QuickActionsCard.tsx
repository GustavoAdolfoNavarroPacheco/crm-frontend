import { Plus, Presentation, CalendarDays, UserPlus, Building2, LucideIcon } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { toast } from '@/lib/toast';
import { DashboardCard } from './DashboardCard';
import { QUICK_ACTIONS } from '../data/mockData';

const ICONS: Record<string, LucideIcon> = {
  'nueva-formacion': Plus,
  'nueva-sesion': Presentation,
  calendario: CalendarDays,
  'nuevo-estudiante': UserPlus,
  'nueva-empresa': Building2,
};

export function QuickActionsCard({ className }: { className?: string }) {
  const navigate = useNavigate();

  const handleAction = (key: string, nombre: string) => {
    switch (key) {
      case 'nueva-formacion':
        navigate('/ia-academy/formaciones/nueva');
        return;
      case 'nueva-sesion':
        // No existe una página de creación de sesión independiente: las sesiones se crean
        // desde el detalle de una formación — se lleva al usuario a elegir cuál.
        navigate('/ia-academy/formaciones');
        return;
      case 'calendario':
        navigate('/ia-academy/calendario');
        return;
      case 'nuevo-estudiante':
        navigate('/ia-academy/estudiantes/nuevo');
        return;
      case 'nueva-empresa':
        // No existe una página de creación de empresa independiente: la creación se
        // hace desde el apartado general de Empresas.
        navigate('/empresas');
        return;
      default:
        toast.info('Próximamente', { description: `${nombre} estará disponible pronto.` });
    }
  };

  return (
    <DashboardCard
      label="Acciones Rápidas"
      title="Accesos directos administrativos"
      className={className}
      contentClassName="flex flex-col gap-1"
    >
      {QUICK_ACTIONS.map((action) => {
        const Icon = ICONS[action.key] ?? Plus;
        return (
          <button
            key={action.key}
            type="button"
            onClick={() => handleAction(action.key, action.nombre)}
            className="group flex items-center gap-3 rounded-lg px-2 py-2 text-left cursor-pointer transition-all duration-150 hover:-translate-y-px hover:bg-accent"
          >
            <span
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-current/10"
              style={{ color: action.color }}
            >
              <Icon className="h-4 w-4" />
            </span>
            <span className="min-w-0">
              <span className="block text-xs font-semibold truncate text-foreground">{action.nombre}</span>
              <span className="block text-[11px] truncate text-muted-foreground">{action.descripcion}</span>
            </span>
          </button>
        );
      })}
    </DashboardCard>
  );
}

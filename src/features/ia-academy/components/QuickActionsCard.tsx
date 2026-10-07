import { Plus, Presentation, CalendarDays, UserPlus, Building2, LucideIcon } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { toast } from '@/lib/toast';
import { cn } from '@/lib/utils';
import { useAltoElemento } from '@/hooks/useAltoElemento';
import { DashboardCard } from './DashboardCard';
import { QUICK_ACTIONS } from '../data/accionesRapidas';

const ICONS: Record<string, LucideIcon> = {
  'nueva-formacion': Plus,
  'nueva-sesion': Presentation,
  calendario: CalendarDays,
  'nuevo-estudiante': UserPlus,
  'nueva-empresa': Building2,
};

/** Alto mínimo por acción para que quepa también su descripción; por debajo solo se muestra el nombre. */
const ALTO_ACCION_CON_DESCRIPCION = 50;

export function QuickActionsCard({ className }: { className?: string }) {
  const navigate = useNavigate();
  const [refContenido, alto] = useAltoElemento<HTMLDivElement>();
  const conDescripcion = alto <= 0 || alto / QUICK_ACTIONS.length >= ALTO_ACCION_CON_DESCRIPCION;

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
      contentClassName={cn('flex flex-col overflow-hidden', conDescripcion ? 'gap-1' : 'gap-0.5')}
      contenidoRef={refContenido}
    >
      {QUICK_ACTIONS.map((action) => {
        const Icon = ICONS[action.key] ?? Plus;
        return (
          <button
            key={action.key}
            type="button"
            onClick={() => handleAction(action.key, action.nombre)}
            className={cn(
              'group flex min-h-7 flex-1 items-center gap-3 rounded-lg px-2 text-left transition-all duration-150 hover:-translate-y-px hover:bg-accent',
              conDescripcion ? 'py-1.5' : 'py-0.5',
            )}
          >
            <span
              className={cn('flex shrink-0 items-center justify-center rounded-lg bg-current/10', conDescripcion ? 'h-8 w-8' : 'h-6 w-6')}
              style={{ color: action.color }}
            >
              <Icon className={conDescripcion ? 'h-4 w-4' : 'h-3.5 w-3.5'} />
            </span>
            <span className="min-w-0">
              <span className="block text-xs font-semibold truncate text-foreground">{action.nombre}</span>
              {conDescripcion && <span className="block truncate text-[11px] text-muted-foreground">{action.descripcion}</span>}
            </span>
          </button>
        );
      })}
    </DashboardCard>
  );
}

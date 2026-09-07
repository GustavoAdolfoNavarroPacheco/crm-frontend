import { ReactNode, useRef } from 'react';
import { LayoutGrid, List, Search, UserCheck } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { useHorizontalSlidingIndicator } from '@/hooks/useHorizontalSlidingIndicator';
import { ESTADOS_FORMACION, TIPOS_ORGANIZACION_FORMACION, TRAINERS_FORMACION } from '../../data/formacionesData';
import { TrainerScope } from '../../data/trainerScope';

export type FormacionesVista = 'cards' | 'lista';

interface FormacionesToolbarProps {
  vista: FormacionesVista;
  onVistaChange: (vista: FormacionesVista) => void;
  estado: string;
  onEstadoChange: (value: string) => void;
  categoria: string;
  onCategoriaChange: (value: string) => void;
  trainer: string;
  onTrainerChange: (value: string) => void;
  busqueda: string;
  onBusquedaChange: (value: string) => void;
  scope?: TrainerScope;
  /** Botones de acción (p. ej. "Nueva Formación"), alineados a la derecha del todo. */
  actions?: ReactNode;
}

/** Switch de dos opciones: un indicador se desliza suavemente hacia la opción seleccionada. */
function VistaSwitch({ vista, onVistaChange }: Pick<FormacionesToolbarProps, 'vista' | 'onVistaChange'>) {
  const options: { key: FormacionesVista; label: string; icon: typeof LayoutGrid }[] = [
    { key: 'cards', label: 'Cards', icon: LayoutGrid },
    { key: 'lista', label: 'Lista', icon: List },
  ];
  const switchRef = useRef<HTMLDivElement>(null);
  const indicator = useHorizontalSlidingIndicator(switchRef, vista);

  return (
    <div
      ref={switchRef}
      className="relative flex shrink-0 items-center gap-1 rounded-lg border border-border bg-card p-1 shadow-sm"
    >
      <span
        aria-hidden="true"
        className="absolute top-1 bottom-1 rounded-md bg-primary transition-[left,width] duration-300 ease-out"
        style={{ left: indicator.style.left, width: indicator.style.width, opacity: indicator.style.opacity }}
      />
      {options.map((opt) => (
        <button
          key={opt.key}
          type="button"
          ref={(el) => indicator.registerItem(opt.key, el)}
          onClick={() => onVistaChange(opt.key)}
          aria-pressed={vista === opt.key}
          className={cn(
            'relative z-10 flex h-7 items-center gap-1.5 rounded-md px-3 text-xs font-semibold transition-colors',
            vista === opt.key ? 'text-primary-foreground' : 'text-muted-foreground hover:text-foreground',
          )}
        >
          <opt.icon className="h-3.5 w-3.5" />
          {opt.label}
        </button>
      ))}
    </div>
  );
}

export function FormacionesToolbar({
  vista,
  onVistaChange,
  estado,
  onEstadoChange,
  categoria,
  onCategoriaChange,
  trainer,
  onTrainerChange,
  busqueda,
  onBusquedaChange,
  scope,
  actions,
}: FormacionesToolbarProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
    <div className="flex flex-wrap items-center gap-2 flex-1 min-w-0">
      <VistaSwitch vista={vista} onVistaChange={onVistaChange} />

      <Select value={estado} onValueChange={onEstadoChange}>
        <SelectTrigger className="h-9 w-[170px] gap-1.5 px-3 text-xs shadow-sm bg-card border-border">
          <SelectValue placeholder="Estado" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">Todos los estados</SelectItem>
          {ESTADOS_FORMACION.map((e) => (
            <SelectItem key={e} value={e}>
              {e}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Select value={categoria} onValueChange={onCategoriaChange}>
        <SelectTrigger className="h-9 w-[200px] gap-1.5 px-3 text-xs shadow-sm bg-card border-border [&>span]:text-left">
          <SelectValue placeholder="Categoría" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">Todas las categorías</SelectItem>
          {TIPOS_ORGANIZACION_FORMACION.map((c) => (
            <SelectItem key={c} value={c}>
              {c}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {scope?.isRestrictedTrainer && scope.trainerName ? (
        <div className="flex h-9 items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
          <UserCheck className="h-3.5 w-3.5" />
          <span>Trainer: {scope.trainerName}</span>
        </div>
      ) : (
        <Select value={trainer} onValueChange={onTrainerChange}>
          <SelectTrigger className="h-9 w-[180px] gap-1.5 px-3 text-xs shadow-sm bg-card border-border">
            <SelectValue placeholder="Trainer" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos los trainers</SelectItem>
            {TRAINERS_FORMACION.map((t) => (
              <SelectItem key={t} value={t}>
                {t}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}

      <div className="relative min-w-[200px] flex-1">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={busqueda}
          onChange={(e) => onBusquedaChange(e.target.value)}
          placeholder="Buscar formación, empresa o trainer..."
          className="h-9 pl-9 text-xs shadow-sm bg-card border-border placeholder:text-muted-foreground focus-visible:ring-primary/20"
        />
      </div>
    </div>
    {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </div>
  );
}

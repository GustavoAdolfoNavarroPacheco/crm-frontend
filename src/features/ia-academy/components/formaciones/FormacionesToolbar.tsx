import { ReactNode, useRef } from 'react';
import { LayoutGrid, List, UserCheck } from 'lucide-react';
import { BuscadorFiltro, CampoFiltro, FiltrosDesplegable, SelectorFiltro } from '@/components/shared/filtros/ControlesFiltro';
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
      className="relative flex h-10 shrink-0 items-center gap-1 rounded-lg border border-border bg-card p-1 shadow-xs"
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
            'relative z-10 flex h-full items-center gap-1.5 rounded-md px-3 text-sm font-semibold transition-colors',
            vista === opt.key ? 'text-primary-foreground' : 'text-muted-foreground hover:text-foreground',
          )}
        >
          <opt.icon className="h-4 w-4" />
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
  const trainerRestringido = Boolean(scope?.isRestrictedTrainer && scope.trainerName);
  // Cuántos filtros están aplicando algo (el trainer solo cuenta si la persona puede elegirlo: un trainer ve solo lo suyo).
  const activos =
    (busqueda.trim() ? 1 : 0) + (estado !== 'all' ? 1 : 0) + (categoria !== 'all' ? 1 : 0) + (!trainerRestringido && trainer !== 'all' ? 1 : 0);

  const limpiar = () => {
    onBusquedaChange('');
    onEstadoChange('all');
    onCategoriaChange('all');
    onTrainerChange('all');
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
        <VistaSwitch vista={vista} onVistaChange={onVistaChange} />

        <FiltrosDesplegable activos={activos} onLimpiar={limpiar}>
          <CampoFiltro etiqueta="Buscar">
            <BuscadorFiltro valor={busqueda} onChange={onBusquedaChange} placeholder="Formación, empresa o trainer…" ancho="completo" />
          </CampoFiltro>
          <CampoFiltro etiqueta="Estado">
            <SelectorFiltro
              valor={estado}
              onChange={onEstadoChange}
              valorTodos="all"
              todos="Todos los estados"
              etiqueta="Filtrar por estado"
              opciones={ESTADOS_FORMACION.map((e) => ({ value: e, label: e }))}
              ancho="w-full"
            />
          </CampoFiltro>
          <CampoFiltro etiqueta="Categoría">
            <SelectorFiltro
              valor={categoria}
              onChange={onCategoriaChange}
              valorTodos="all"
              todos="Todas las categorías"
              etiqueta="Filtrar por categoría"
              opciones={TIPOS_ORGANIZACION_FORMACION.map((c) => ({ value: c, label: c }))}
              ancho="w-full"
            />
          </CampoFiltro>
          {!trainerRestringido && (
            <CampoFiltro etiqueta="Trainer">
              <SelectorFiltro
                valor={trainer}
                onChange={onTrainerChange}
                valorTodos="all"
                todos="Todos los trainers"
                etiqueta="Filtrar por trainer"
                opciones={TRAINERS_FORMACION.map((t) => ({ value: t, label: t }))}
                ancho="w-full"
              />
            </CampoFiltro>
          )}
        </FiltrosDesplegable>

        {trainerRestringido && (
          <div className="flex h-10 items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 text-sm font-semibold text-emerald-700 dark:text-emerald-300">
            <UserCheck className="h-4 w-4" />
            <span>Trainer: {scope?.trainerName}</span>
          </div>
        )}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </div>
  );
}

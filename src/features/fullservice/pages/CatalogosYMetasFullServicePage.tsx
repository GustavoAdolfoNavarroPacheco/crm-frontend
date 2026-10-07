import { useEffect, useRef, type ComponentType } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { GitBranch, Layers, Target, UserRound, type LucideIcon } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { canAccessModule, type ModuleKey } from '@/lib/permissions';
import { useHorizontalSlidingIndicator } from '@/hooks/useHorizontalSlidingIndicator';
import { cn } from '@/lib/utils';
import { CategoriasFullServicePage, ComercialesFullServicePage, LineasFullServicePage } from './CatalogosFullServicePages';
import MetasFullServicePage from './MetasFullServicePage';

interface Seccion {
  id: string;
  etiqueta: string;
  icono: LucideIcon;
  /** Módulo que decide si el usuario ve esta pestaña (los mismos de siempre, uno por catálogo). */
  modulo: ModuleKey;
  Pagina: ComponentType;
}

const SECCIONES: Seccion[] = [
  { id: 'categorias', etiqueta: 'Categorías', icono: Layers, modulo: 'config-categorias', Pagina: CategoriasFullServicePage },
  { id: 'comerciales', etiqueta: 'Comerciales', icono: UserRound, modulo: 'config-comerciales', Pagina: ComercialesFullServicePage },
  { id: 'lineas', etiqueta: 'Líneas', icono: GitBranch, modulo: 'config-lineas', Pagina: LineasFullServicePage },
  { id: 'metas', etiqueta: 'Metas', icono: Target, modulo: 'config-metas', Pagina: MetasFullServicePage },
];

/**
 * Apartado único de Categorías, Comerciales, Líneas y Metas de FullService. Un switch a todo el ancho
 * (cuatro pestañas del mismo tamaño) cambia entre ellas; la pestaña vive en la URL
 * (`/fullservice/catalogos/:seccion`), igual que las pestañas de Configuración. Solo se muestran las
 * pestañas a las que el usuario tiene acceso, y si la URL pide una que no le corresponde, se redirige a
 * la primera permitida.
 */
export default function CatalogosYMetasFullServicePage() {
  const { roles } = useAuth();
  const navigate = useNavigate();
  const { seccion } = useParams<{ seccion: string }>();
  const switchRef = useRef<HTMLDivElement>(null);

  const visibles = SECCIONES.filter((s) => canAccessModule(roles, s.modulo));
  const activa = visibles.find((s) => s.id === seccion) ?? visibles[0];
  const indicador = useHorizontalSlidingIndicator(switchRef, activa?.id ?? null);

  useEffect(() => {
    if (activa && activa.id !== seccion) navigate(`/fullservice/catalogos/${activa.id}`, { replace: true });
  }, [activa, seccion, navigate]);

  if (!activa) return null;
  const { Pagina } = activa;

  return (
    <div className="flex flex-col gap-4">
      {/* Switch a todo el ancho: cada pestaña ocupa lo mismo (una columna por sección visible). En móvil
          el ícono se oculta para que las cuatro entren. */}
      <div
        ref={switchRef}
        role="tablist"
        aria-label="Catálogos y metas"
        className="relative grid h-10 w-full items-center gap-1 rounded-lg border border-border bg-card p-1 shadow-xs"
        style={{ gridTemplateColumns: `repeat(${visibles.length}, minmax(0, 1fr))` }}
      >
        <span
          aria-hidden="true"
          className="absolute top-1 bottom-1 rounded-md bg-primary transition-[left,width] duration-300 ease-out"
          style={{ left: indicador.style.left, width: indicador.style.width, opacity: indicador.style.opacity }}
        />
        {visibles.map((s) => {
          const Icono = s.icono;
          const activo = s.id === activa.id;
          return (
            <button
              key={s.id}
              type="button"
              role="tab"
              aria-selected={activo}
              ref={(el) => indicador.registerItem(s.id, el)}
              onClick={() => navigate(`/fullservice/catalogos/${s.id}`)}
              className={cn(
                'relative z-10 flex h-full min-w-0 items-center justify-center gap-1.5 rounded-md px-1 text-xs font-semibold transition-colors sm:px-3 sm:text-sm',
                activo ? 'text-primary-foreground' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <Icono className="hidden h-4 w-4 shrink-0 sm:block" aria-hidden="true" />
              <span className="truncate">{s.etiqueta}</span>
            </button>
          );
        })}
      </div>

      <Pagina key={activa.id} />
    </div>
  );
}

import { useRef, type ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { useHorizontalSlidingIndicator } from '@/hooks/useHorizontalSlidingIndicator';
import { cn } from '@/lib/utils';

export interface PestanaMetrica<K extends string> {
  clave: K;
  etiqueta: string;
  icon: LucideIcon;
  /** Conteo junto a la etiqueta (p. ej. pendientes). */
  contador?: number;
}

interface PestanasMetricaProps<K extends string> {
  pestanas: PestanaMetrica<K>[];
  activa: K;
  onChange: (clave: K) => void;
  children: ReactNode;
}

/**
 * Selector segmentado con indicador deslizante (mismo patrón que Kanban/Lista en
 * Oportunidades) para alternar vistas dentro de un MetricPanel. El contenido entra con un
 * fundido corto al cambiar de pestaña (`key` = pestaña activa).
 */
export function PestanasMetrica<K extends string>({ pestanas, activa, onChange, children }: PestanasMetricaProps<K>) {
  const contenedor = useRef<HTMLDivElement>(null);
  const indicador = useHorizontalSlidingIndicator(contenedor, activa);

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <div className="max-w-full overflow-x-auto">
        <div
          ref={contenedor}
          role="tablist"
          className="relative inline-flex items-center gap-1 rounded-lg bg-muted/40 p-1 ring-1 ring-inset ring-border"
        >
          <span
            aria-hidden="true"
            className="absolute bottom-1 top-1 rounded-md bg-card shadow-sm ring-1 ring-border transition-[left,width] duration-300 ease-out"
            style={{ left: indicador.style.left, width: indicador.style.width, opacity: indicador.style.opacity }}
          />
          {pestanas.map(({ clave, etiqueta, icon: Icon, contador }) => {
            const seleccionada = clave === activa;
            return (
              <button
                key={clave}
                type="button"
                role="tab"
                aria-selected={seleccionada}
                ref={(el) => indicador.registerItem(clave, el)}
                onClick={() => onChange(clave)}
                className={cn(
                  'relative z-10 flex h-7 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-3 text-xs font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring',
                  seleccionada ? 'text-foreground' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                <Icon className={cn('h-3.5 w-3.5', seleccionada && 'text-primary')} />
                {etiqueta}
                {contador !== undefined && contador > 0 && (
                  <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold tabular-nums text-primary-foreground">
                    {contador}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
      <div key={activa} role="tabpanel" className="min-w-0 animate-in fade-in-0 slide-in-from-bottom-1 duration-300 motion-reduce:animate-none">
        {children}
      </div>
    </div>
  );
}

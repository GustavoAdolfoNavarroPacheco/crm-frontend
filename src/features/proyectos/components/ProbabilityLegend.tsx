import { useRef } from 'react';
import { cn } from '@/lib/utils';
import { useHorizontalSlidingIndicator } from '@/hooks/useHorizontalSlidingIndicator';
import { PROBABILITIES } from '../data/probabilidadesData';

interface ProbabilityLegendProps {
    className?: string;
    /** Cuando se provee junto con onSelect, la leyenda deja de ser solo informativa y
     *  funciona también como el filtro de probabilidad (evita duplicar la misma
     *  información en un dropdown aparte). */
    selectedValue?: string;
    onSelect?: (value: string) => void;
}

export function ProbabilityLegend({ className, selectedValue, onSelect }: ProbabilityLegendProps) {
    const interactive = !!onSelect;
    const grupoRef = useRef<HTMLDivElement>(null);
    const indicador = useHorizontalSlidingIndicator(grupoRef, interactive ? (selectedValue ?? null) : null);

    const opciones: { valor: string; etiqueta: string; titulo: string; color?: string }[] = [
        ...(interactive ? [{ valor: 'all', etiqueta: 'Todas', titulo: 'Todas las probabilidades' }] : []),
        ...PROBABILITIES.map((p) => ({ valor: String(p.value), etiqueta: `${p.value}%`, titulo: p.label, color: p.color })),
    ];

    // Un solo grupo segmentado del mismo alto que el resto de la barra (h-10): punto de color +
    // "%" por nivel, con el rótulo completo como tooltip. Como filtro, un fondo se desliza a la
    // opción elegida (mismo patrón que Proyectos/Productos).
    return (
        <div
            ref={grupoRef}
            role={interactive ? 'radiogroup' : undefined}
            aria-label="Filtrar por probabilidad"
            className={cn('relative flex h-10 items-center gap-0.5 rounded-lg border border-border bg-card p-1', className)}
        >
            {interactive && (
                <span
                    aria-hidden="true"
                    className="absolute bottom-1 top-1 rounded-md bg-primary/10 transition-[left,width,opacity] duration-300 ease-out motion-reduce:transition-none"
                    style={{ left: indicador.style.left, width: indicador.style.width, opacity: indicador.style.opacity }}
                />
            )}
            {opciones.map((o) => {
                const activo = interactive && selectedValue === o.valor;
                const contenido = (
                    <>
                        {o.color && <span className={cn('h-2 w-2 shrink-0 rounded-full', o.color)} aria-hidden="true" />}
                        {o.etiqueta}
                    </>
                );
                const clases = cn(
                    'relative z-10 flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium tabular-nums transition-colors',
                    activo ? 'text-primary' : 'text-muted-foreground',
                    interactive && !activo && 'hover:text-foreground',
                );
                return interactive ? (
                    <button
                        key={o.valor}
                        ref={(el) => indicador.registerItem(o.valor, el)}
                        type="button"
                        role="radio"
                        aria-checked={activo}
                        title={o.titulo}
                        onClick={() => onSelect?.(o.valor)}
                        className={cn(clases, 'focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring')}
                    >
                        {contenido}
                    </button>
                ) : (
                    <span key={o.valor} title={o.titulo} className={clases}>{contenido}</span>
                );
            })}
        </div>
    );
}

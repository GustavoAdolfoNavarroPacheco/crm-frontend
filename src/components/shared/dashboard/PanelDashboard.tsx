import { useEffect, useLayoutEffect, useState, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';

const MEDIA_ESCRITORIO = '(min-width: 1024px)';

/** En escritorio las columnas se recortan al alto de la página; en móvil fluyen completas. */
function useEsEscritorio(): boolean {
  const [esEscritorio, setEsEscritorio] = useState(() => window.matchMedia(MEDIA_ESCRITORIO).matches);
  useEffect(() => {
    const media = window.matchMedia(MEDIA_ESCRITORIO);
    const actualizar = () => setEsEscritorio(media.matches);
    media.addEventListener('change', actualizar);
    return () => media.removeEventListener('change', actualizar);
  }, []);
  return esEscritorio;
}

/** Alto real (con padding) de un elemento, siguiendo sus cambios. Usa un ref de callback para
 * engancharse aunque el elemento aparezca después del primer render (p. ej. el botón, que solo
 * existe cuando hay contenido que no cabe). */
function useAltoMedido<T extends HTMLElement>(): [(el: T | null) => void, number | null] {
  const [elemento, setElemento] = useState<T | null>(null);
  const [alto, setAlto] = useState<number | null>(null);
  useLayoutEffect(() => {
    if (!elemento) {
      setAlto(null);
      return;
    }
    const medir = () => setAlto(elemento.getBoundingClientRect().height);
    medir();
    const observer = new ResizeObserver(medir);
    observer.observe(elemento);
    return () => observer.disconnect();
  }, [elemento]);
  return [setElemento, alto];
}

interface PanelDashboardProps {
  titulo: string;
  accion?: ReactNode;
  /** Cantidad de elementos, para el texto del botón. */
  total: number;
  expandido: boolean;
  onToggleExpandido: () => void;
  alturaBase: number | null;
  /** Variante serena: título y contenido con más aire y menos peso tipográfico. */
  sereno?: boolean;
  children: ReactNode;
}

/** Columna de un Dashboard, con el mismo comportamiento que las columnas de Tareas: en
 * escritorio ocupa exactamente el alto disponible de la página (`alturaBase`); si su contenido no
 * cabe, se recorta y aparece "Mostrar todo (N)", que la expande a su alto natural. Solo crece la
 * columna expandida, las demás conservan su alto. */
export function PanelDashboard({ titulo, accion, total, expandido, onToggleExpandido, alturaBase, sereno = false, children }: PanelDashboardProps) {
  const esEscritorio = useEsEscritorio();
  const [refEncabezado, altoEncabezado] = useAltoMedido<HTMLElement>();
  const [refContenido, altoContenido] = useAltoMedido<HTMLDivElement>();
  const [refBoton, altoBoton] = useAltoMedido<HTMLButtonElement>();

  // 2px: el borde superior e inferior de la tarjeta.
  const disponible = esEscritorio && alturaBase !== null && altoEncabezado !== null ? alturaBase - altoEncabezado - 2 : null;
  // Un par de píxeles de tolerancia para que un empate por subpíxeles no haga parpadear el botón.
  const hayMas = disponible !== null && altoContenido !== null && altoContenido > disponible + 2;
  const altoColapsado = disponible !== null ? disponible - (altoBoton ?? 0) : null;

  return (
    <section
      style={esEscritorio && alturaBase !== null ? { minHeight: alturaBase } : undefined}
      className="flex flex-col overflow-hidden rounded-xl border border-border bg-card shadow-sm"
    >
      <header ref={refEncabezado} className={cn('flex shrink-0 items-center justify-between gap-2 border-b border-border', sereno ? 'min-h-[3.75rem] px-5 py-3' : 'min-h-[3.25rem] px-4 py-2.5')}>
        <h2 className={cn('truncate text-base text-foreground', sereno ? 'font-medium' : 'font-semibold')}>{titulo}</h2>
        {accion}
      </header>
      <div className="flex flex-1 flex-col">
        <div
          style={hayMas ? { maxHeight: (expandido ? altoContenido : altoColapsado) ?? undefined } : undefined}
          className={cn(!hayMas && 'flex-1', hayMas && 'overflow-hidden transition-[max-height] duration-300 ease-in-out motion-reduce:transition-none')}
        >
          <div ref={refContenido} className={sereno ? 'p-3' : 'p-2'}>{children}</div>
        </div>
        {hayMas && (
          <button
            ref={refBoton}
            type="button"
            onClick={onToggleExpandido}
            aria-expanded={expandido}
            className="flex shrink-0 items-center justify-center gap-1.5 bg-primary py-2 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
          >
            <ChevronDown className={cn('h-3.5 w-3.5 transition-transform duration-300', expandido && 'rotate-180')} aria-hidden="true" />
            {expandido ? 'Mostrar menos' : `Mostrar todo (${total})`}
          </button>
        )}
      </div>
    </section>
  );
}

/** Encabezado de un grupo dentro de una columna ("Agenda · 2", "Vencidas · 1"…). */
export function EncabezadoGrupo({ titulo, cantidad, sereno = false }: { titulo: string; cantidad: number; sereno?: boolean }) {
  return (
    <p className={cn('flex items-center gap-1.5 text-xs text-muted-foreground', sereno ? 'px-3 pb-2 pt-6 font-medium first:pt-2' : 'px-2.5 pb-1 pt-2.5 font-semibold first:pt-1')}>
      {titulo}
      <span className="tabular-nums font-normal">· {cantidad}</span>
    </p>
  );
}

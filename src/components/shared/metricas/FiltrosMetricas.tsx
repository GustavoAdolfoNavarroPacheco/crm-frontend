import type { ReactNode } from 'react';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { StickyToolbar } from '@/components/shared/StickyToolbar';
import { FiltroPeriodo } from './FiltroPeriodo';
import { RANGO_VACIO, type RangoFechas } from './formatos';

/** Valor que representa "sin filtrar" en cada filtro. */
export const FILTRO_TODOS = 'all';

export interface FiltroMetrica {
  id: string;
  label: string;
  valor: string;
  /** Texto de la opción "todos" (p. ej. "Todos los sectores"). */
  todos: string;
  opciones: { value: string; label: string }[];
  onChange: (valor: string) => void;
}

/** Selección hecha fuera del popover de filtros (p. ej. un clic en una barra del ranking): se ve como chip removible. */
export interface SeleccionMetrica {
  id: string;
  label: string;
  valor: string;
  onQuitar: () => void;
}

interface FiltrosMetricasProps {
  filtros: FiltroMetrica[];
  /** Selecciones activas hechas desde las gráficas; cuentan para «Limpiar» pero no para el contador de «Filtros». */
  seleccionados?: SeleccionMetrica[];
  /** Selector de período estándar (FiltroPeriodo), primero a la izquierda. */
  periodo?: { valor: RangoFechas; onChange: (rango: RangoFechas) => void };
  /** Búsqueda de texto libre (p. ej. por cliente). */
  busqueda?: { valor: string; onChange: (valor: string) => void; placeholder: string };
  /** Controles propios a la izquierda del botón de filtros. */
  inicio?: ReactNode;
  /** Acciones alineadas a la derecha (p. ej. Exportar). */
  acciones?: ReactNode;
  /** Resumen a la derecha, antes de las acciones (p. ej. "116 empresas"). */
  resumen?: ReactNode;
}

/**
 * Barra estándar de filtros de Métricas/Reportes: fija arriba al hacer scroll (StickyToolbar),
 * un solo botón "Filtros" con contador en vez de una fila de selects distinta en cada página, y
 * los filtros activos visibles como etiquetas removibles.
 */
export function FiltrosMetricas({ filtros, seleccionados = [], periodo, busqueda, inicio, acciones, resumen }: FiltrosMetricasProps) {
  const activos = filtros.filter((f) => f.valor !== FILTRO_TODOS);
  const periodoActivo = !!(periodo && (periodo.valor.desde || periodo.valor.hasta));
  const busquedaActiva = !!busqueda?.valor.trim();
  const totalActivos = activos.length + seleccionados.length + (periodoActivo ? 1 : 0) + (busquedaActiva ? 1 : 0);
  const limpiarFiltros = () => activos.forEach((f) => f.onChange(FILTRO_TODOS));
  const limpiarTodo = () => {
    limpiarFiltros();
    seleccionados.forEach((s) => s.onQuitar());
    if (periodoActivo) periodo?.onChange(RANGO_VACIO);
    if (busquedaActiva) busqueda?.onChange('');
  };

  return (
    <StickyToolbar>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          {periodo && <FiltroPeriodo valor={periodo.valor} onChange={periodo.onChange} />}
          {inicio}
          {filtros.length > 0 && (
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" className="h-9 gap-2 bg-card px-3 text-xs font-medium">
                  <SlidersHorizontal className="!size-3.5" />
                  Filtros
                  {activos.length > 0 && (
                    <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-xs font-semibold text-primary-foreground">
                      {activos.length}
                    </span>
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent align="start" className="w-[min(300px,calc(100vw-2rem))] p-3">
                <div className="flex flex-col gap-3">
                  {filtros.map((f) => (
                    <label key={f.id} className="flex flex-col gap-1.5">
                      <span className="text-xs font-semibold text-foreground">{f.label}</span>
                      <Select value={f.valor} onValueChange={f.onChange}>
                        <SelectTrigger className="h-9 text-xs">
                          <SelectValue placeholder={f.todos} />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value={FILTRO_TODOS}>{f.todos}</SelectItem>
                          {f.opciones.map((o) => (
                            <SelectItem key={o.value} value={o.value}>
                              {o.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </label>
                  ))}
                  {activos.length > 0 && (
                    <Button variant="ghost" size="sm" className="h-8 self-end text-xs" onClick={limpiarFiltros}>
                      Limpiar filtros
                    </Button>
                  )}
                </div>
              </PopoverContent>
            </Popover>
          )}

          {busqueda && (
            <div className="relative w-full min-[480px]:w-[220px]">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={busqueda.valor}
                onChange={(e) => busqueda.onChange(e.target.value)}
                placeholder={busqueda.placeholder}
                aria-label={busqueda.placeholder}
                className="h-9 bg-card pl-8 text-xs md:text-xs"
              />
            </div>
          )}

          {activos.map((f) => (
            <span
              key={f.id}
              className="inline-flex h-7 max-w-[240px] items-center gap-1 rounded-full border border-primary/30 bg-primary/10 pl-2.5 pr-1 text-xs text-foreground animate-in fade-in zoom-in-95 duration-200"
            >
              <span className="truncate">
                <span className="text-muted-foreground">{f.label}:</span>{' '}
                {f.opciones.find((o) => o.value === f.valor)?.label ?? f.valor}
              </span>
              <button
                type="button"
                onClick={() => f.onChange(FILTRO_TODOS)}
                aria-label={`Quitar filtro ${f.label}`}
                className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-muted-foreground outline-none transition-colors hover:bg-primary/15 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
          {seleccionados.map((s) => (
            <span
              key={s.id}
              className="inline-flex h-7 max-w-[260px] items-center gap-1 rounded-full border border-primary/30 bg-primary/10 pl-2.5 pr-1 text-xs text-foreground animate-in fade-in zoom-in-95 duration-200"
            >
              <span className="truncate">
                <span className="text-muted-foreground">{s.label}:</span> {s.valor}
              </span>
              <button
                type="button"
                onClick={s.onQuitar}
                aria-label={`Quitar selección ${s.label}`}
                className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-muted-foreground outline-none transition-colors hover:bg-primary/15 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
          {totalActivos > 1 && (
            <button type="button" onClick={limpiarTodo} className="text-xs font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
              Limpiar
            </button>
          )}
        </div>

        {(resumen || acciones) && (
          <div className="flex shrink-0 items-center gap-3">
            {resumen && <span className="text-xs font-medium tabular-nums text-muted-foreground">{resumen}</span>}
            {acciones}
          </div>
        )}
      </div>
    </StickyToolbar>
  );
}

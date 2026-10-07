import { useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';

const MESES_CORTO = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
const MESES_LARGO = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];

interface MonthYearFilterProps {
  /** Mes seleccionado, 0 = enero ... 11 = diciembre. */
  month: number;
  year: number;
  onChange: (month: number, year: number) => void;
  /** `tarjeta`: botón grande que ocupa el ancho disponible (Dashboard); `compacta`: botón de barra de herramientas. */
  variante?: 'compacta' | 'tarjeta';
}

/** Filtro compacto de mes/año: botón con el período actual que abre un selector de mes por año. */
export function MonthYearFilter({ month, year, onChange, variante = 'compacta' }: MonthYearFilterProps) {
  const [open, setOpen] = useState(false);
  const [viewYear, setViewYear] = useState(year);

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) setViewYear(year);
      }}
    >
      <PopoverTrigger asChild>
        <button
          type="button"
          className={cn(
            'flex items-center font-semibold text-primary transition-colors hover:bg-primary/10',
            variante === 'tarjeta'
              ? 'h-12 min-w-0 flex-1 justify-center gap-2.5 rounded-lg border bg-card px-4 text-base shadow-xs hover:border-primary/30'
              : 'h-10 shrink-0 gap-1.5 rounded-md border border-border bg-card px-3 text-sm shadow-xs hover:border-primary/20',
          )}
        >
          <CalendarDays className={cn('shrink-0', variante === 'tarjeta' ? 'h-5 w-5' : 'h-4 w-4')} />
          {MESES_LARGO[month]} {year}
        </button>
      </PopoverTrigger>

      <PopoverContent className="w-56 p-3" align="start">
        <div className="flex items-center justify-between">
          <button
            type="button"
            aria-label="Año anterior"
            onClick={() => setViewYear((y) => y - 1)}
            className="flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="text-sm font-semibold text-foreground">{viewYear}</span>
          <button
            type="button"
            aria-label="Año siguiente"
            onClick={() => setViewYear((y) => y + 1)}
            className="flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-2 grid grid-cols-4 gap-1.5">
          {MESES_CORTO.map((m, i) => {
            const isSelected = i === month && viewYear === year;
            return (
              <button
                key={m}
                type="button"
                onClick={() => {
                  onChange(i, viewYear);
                  setOpen(false);
                }}
                className={cn(
                  'h-8 rounded-md text-xs font-medium transition-colors',
                  isSelected
                    ? 'bg-primary text-primary-foreground'
                    : 'text-foreground hover:bg-accent',
                )}
              >
                {m}
              </button>
            );
          })}
        </div>
      </PopoverContent>
    </Popover>
  );
}

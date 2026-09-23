import type { ComponentProps } from 'react';
import { CalendarDays } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { CONTROL } from './estilos';

/**
 * Selector de fecha nativo con el ícono siempre anclado a la derecha. El ícono del navegador
 * (::-webkit-calendar-picker-indicator) no siempre queda en el borde — depende del navegador y
 * del sistema operativo (reportado en Windows): se vuelve invisible y del tamaño de todo el
 * campo (ver .date-input-icon-right en index.css), así cualquier clic abre el calendario, y se
 * dibuja un ícono propio en su lugar.
 */
export function InputFecha({ className, ...props }: Omit<ComponentProps<typeof Input>, 'type'>) {
  return (
    <div className={cn('relative', className)}>
      <Input type="date" {...props} className={cn(CONTROL, 'date-input-icon-right pr-10 tabular-nums disabled:bg-muted/40 disabled:opacity-100')} />
      <CalendarDays className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
    </div>
  );
}

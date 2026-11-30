import { cn } from '@/lib/utils';

export type TonoBarra = 'normal' | 'alerta' | 'exito';

const COLOR_BARRA: Record<TonoBarra, string> = {
  normal: 'bg-primary',
  alerta: 'bg-destructive',
  exito: 'bg-emerald-500',
};

interface BarraAvanceProps {
  /** De 0 a 100; por encima de 100 se dibuja llena. */
  valor: number;
  etiqueta: string;
  tono?: TonoBarra;
  /** Una marca sobre la barra (p. ej. cuánto del plazo ya pasó) para compararla con el avance. */
  marca?: { valor: number; etiqueta: string };
  className?: string;
}

/** Barra de avance de una sola serie, con su rol accesible. El color lo decide quien la usa: normal, alerta (se pasó) o éxito (completo). */
export function BarraAvance({ valor, etiqueta, tono = 'normal', marca, className }: BarraAvanceProps) {
  const ancho = Math.max(0, Math.min(100, valor));
  return (
    <div className={cn('relative h-2 overflow-hidden rounded-full bg-muted', className)} role="progressbar" aria-valuenow={Math.round(ancho)} aria-valuemin={0} aria-valuemax={100} aria-label={etiqueta}>
      <div className={cn('h-full rounded-full transition-[width] duration-700 motion-reduce:transition-none', COLOR_BARRA[tono])} style={{ width: `${ancho}%` }} />
      {marca && <span title={marca.etiqueta} aria-hidden="true" className="absolute inset-y-0 w-0.5 -translate-x-1/2 bg-foreground/70" style={{ left: `${Math.max(1, Math.min(99, marca.valor))}%` }} />}
    </div>
  );
}

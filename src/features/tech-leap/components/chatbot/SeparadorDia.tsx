import { cn } from '@/lib/utils';

export function SeparadorDia({ etiqueta, saliendo }: { etiqueta: string; saliendo: boolean }) {
  return (
    <div className={cn('flex items-center gap-3 py-1 transition-all duration-500 motion-reduce:transition-none', saliendo && 'scale-x-75 opacity-0')} role="separator" aria-label={etiqueta}>
      <span className="h-px flex-1 bg-gradient-to-r from-transparent to-border" />
      <span className="rounded-full border border-border bg-card px-3 py-0.5 text-xs font-medium text-muted-foreground shadow-sm">{etiqueta}</span>
      <span className="h-px flex-1 bg-gradient-to-l from-transparent to-border" />
    </div>
  );
}

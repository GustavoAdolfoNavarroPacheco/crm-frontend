import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface EtiquetaEstadoProps {
  /** Clases de color de la etiqueta (campo `badge` de los mapas ESTADO_*_STYLES). */
  estilo: string;
  children: ReactNode;
  className?: string;
}

/**
 * Etiqueta de estado de las tablas de Tech Leap: una sola línea, alto fijo, esquinas suaves y un punto
 * del color del estado. Antes cada tabla armaba su propia píldora, y los nombres largos se partían en
 * dos líneas dejando una forma ovalada.
 */
export function EtiquetaEstado({ estilo, children, className }: EtiquetaEstadoProps) {
  return (
    <span className={cn('inline-flex h-6 items-center gap-1.5 whitespace-nowrap rounded-md border px-2 text-xs font-medium', estilo, className)}>
      <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full bg-current" />
      {children}
    </span>
  );
}

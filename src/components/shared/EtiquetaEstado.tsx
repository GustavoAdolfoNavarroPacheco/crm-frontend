import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface EtiquetaEstadoProps {
  /** Clases de color de la etiqueta (campo `badge` de los mapas ESTADO_*_STYLES). */
  estilo: string;
  children: ReactNode;
  className?: string;
  /** Punto del color del estado antes del texto (por defecto sí). Quítalo en etiquetas neutras, p. ej. un tipo o una categoría. */
  punto?: boolean;
}

/**
 * Etiqueta de estado de tablas y tarjetas: una sola línea, alto fijo, esquinas suaves (rectangular, no píldora) y un
 * punto del color del estado. Antes cada tabla armaba su propia píldora, y los nombres largos se partían en dos líneas
 * dejando una forma ovalada.
 */
export function EtiquetaEstado({ estilo, children, className, punto = true }: EtiquetaEstadoProps) {
  return (
    <span className={cn('inline-flex h-6 items-center gap-1.5 whitespace-nowrap rounded-md border px-2 text-xs font-medium', estilo, className)}>
      {punto && <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full bg-current" />}
      {children}
    </span>
  );
}

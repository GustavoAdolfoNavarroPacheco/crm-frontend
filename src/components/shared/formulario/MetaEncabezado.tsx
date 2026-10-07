import type { ReactNode } from 'react';
import { Building2 } from 'lucide-react';

interface MetaEncabezadoProps {
  /** Etiqueta de estado (EtiquetaEstado) del registro, si lo tiene. */
  estado?: ReactNode;
  empresa?: string;
  /** Datos adicionales del registro (modalidad, valor…), en el mismo renglón. */
  children?: ReactNode;
}

/**
 * Fila bajo el título de un diálogo de detalle: estado, empresa y datos clave. Va como `descripcion` de
 * `FormularioDialogo` (solo usa `span`, por estar dentro de un párrafo) y se parte en varias líneas en móvil.
 * Todo el renglón va en `text-xs`, el mismo tamaño de la etiqueta de estado, para que no haya saltos de tamaño.
 */
export function MetaEncabezado({ estado, empresa, children }: MetaEncabezadoProps) {
  return (
    <span className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs">
      {estado}
      {empresa && (
        <span className="inline-flex min-w-0 max-w-full items-center gap-1.5">
          <Building2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate">{empresa}</span>
        </span>
      )}
      {children}
    </span>
  );
}

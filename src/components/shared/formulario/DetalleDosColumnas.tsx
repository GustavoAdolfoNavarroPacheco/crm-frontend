import type { ReactNode } from 'react';

interface DetalleDosColumnasProps {
  /** Columna ancha: lo que describe el registro (texto, requisitos, seguimiento). */
  principal: ReactNode;
  /** Ficha lateral: datos cortos y estructurados (gestión, condiciones, contacto). */
  lateral: ReactNode;
  /** Nombre accesible de la ficha lateral. */
  etiquetaLateral: string;
}

/**
 * Distribución de la pestaña principal de un diálogo de detalle (Vacante, Oportunidad…): columna ancha a la
 * izquierda y una ficha lateral fija de 20rem a la derecha. En pantallas angostas se apilan (primero la
 * principal). Cada columna se arma con `SeccionFormulario`; sirve igual para lectura y para edición.
 */
export function DetalleDosColumnas({ principal, lateral, etiquetaLateral }: DetalleDosColumnasProps) {
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-8">
      <div className="flex min-w-0 flex-col">{principal}</div>
      <aside aria-label={etiquetaLateral} className="flex min-w-0 flex-col self-start rounded-lg border border-border bg-muted/30 px-4 py-4">
        {lateral}
      </aside>
    </div>
  );
}

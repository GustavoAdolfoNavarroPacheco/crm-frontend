import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export interface DatoLectura {
  etiqueta: string;
  valor: ReactNode;
  /** Solo con `apilado` y 2 columnas: el dato ocupa toda la fila. */
  completo?: boolean;
}

const vacio = (valor: ReactNode) => valor === null || valor === undefined || valor === false || valor === '';

interface DatosLecturaProps {
  datos: DatoLectura[];
  /** Etiqueta pequeña sobre el valor, sin líneas entre filas: para columnas angostas o paneles laterales. */
  apilado?: boolean;
  /** Con `apilado`, los datos se reparten en 1 o 2 columnas (por defecto 1). */
  columnas?: 1 | 2;
}

/**
 * Datos de un registro en modo lectura, como ficha: la etiqueta a la izquierda, el valor a la derecha y una
 * línea suave (que no llega a los bordes) entre filas. Es la vista por defecto de las pestañas que se
 * editan con «Editar» / «Guardar». Con `apilado`, la etiqueta va sobre el valor.
 */
export function DatosLectura({ datos, apilado = false, columnas = 1 }: DatosLecturaProps) {
  if (apilado) {
    return (
      <dl className={cn('grid grid-cols-1 gap-x-4 gap-y-4', columnas === 2 && 'sm:grid-cols-2')}>
        {datos.map((d) => (
          <div key={d.etiqueta} className={cn('flex min-w-0 flex-col gap-1', d.completo && 'sm:col-span-full')}>
            <dt className="text-xs text-muted-foreground">{d.etiqueta}</dt>
            <dd className="min-w-0 whitespace-pre-wrap wrap-break-word text-sm text-foreground">
              {vacio(d.valor) ? <span className="text-muted-foreground">—</span> : d.valor}
            </dd>
          </div>
        ))}
      </dl>
    );
  }
  return (
    <dl className="flex flex-col">
      {datos.map((d) => (
        <div
          key={d.etiqueta}
          className="relative grid grid-cols-1 gap-x-6 gap-y-1 py-3.5 before:pointer-events-none before:absolute before:inset-x-0 before:top-0 before:h-px before:bg-border/60 first:pt-0 first:before:hidden sm:grid-cols-[11rem_minmax(0,1fr)]"
        >
          <dt className="text-sm text-muted-foreground">{d.etiqueta}</dt>
          <dd className="min-w-0 whitespace-pre-wrap wrap-break-word text-sm text-foreground">
            {vacio(d.valor) ? <span className="text-muted-foreground">—</span> : d.valor}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** Lista de etiquetas simples (tecnologías, áreas…) para el modo lectura. */
export function EtiquetasLectura({ items }: { items: string[] }) {
  if (items.length === 0) return null;
  return (
    <ul className="flex flex-wrap gap-1.5">
      {items.map((t) => (
        <li key={t} className="inline-flex h-6 items-center whitespace-nowrap rounded-md border border-border bg-muted/40 px-2 text-xs text-foreground">
          {t}
        </li>
      ))}
    </ul>
  );
}

import { useNavigate } from 'react-router-dom';
import { ChevronRight, type LucideIcon } from 'lucide-react';
import { EncabezadoGrupo } from '@/components/shared/dashboard/PanelDashboard';
import { cn } from '@/lib/utils';

export interface FilaAtencion {
  id: string;
  titulo: string;
  detalle?: string;
  /** Lo que se dice de la derecha: «Venció hace 3 días», «En 5 días», «38 días». */
  meta: string;
  /** Ya venció o lleva demasiado: se pinta en rojo. */
  urgente: boolean;
  /** Adónde lleva la fila. */
  a: string;
}

export interface GrupoAtencion {
  titulo: string;
  icon: LucideIcon;
  filas: FilaAtencion[];
}

/**
 * El contenido de «Requiere tu atención», como en los demás Dashboards: un encabezado por grupo con su cantidad y, debajo, una fila por elemento con su
 * icono, su título, su detalle y, a la derecha, el plazo. El panel que lo envuelve recorta lo que no cabe y ofrece «Mostrar todo».
 */
export function ListaAtencion({ grupos }: { grupos: GrupoAtencion[] }) {
  const navigate = useNavigate();
  return (
    <>
      {grupos.filter((g) => g.filas.length > 0).map(({ titulo, icon: Icono, filas }) => (
        <div key={titulo}>
          <EncabezadoGrupo titulo={titulo} cantidad={filas.length} />
          <ul>
            {filas.map((fila) => (
              <li key={fila.id}>
                <button
                  type="button"
                  onClick={() => navigate(fila.a)}
                  className="group flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-muted/60 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-lg', fila.urgente ? 'bg-destructive/10 text-destructive' : 'bg-primary/10 text-primary')}>
                    <Icono className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-medium text-foreground">{fila.titulo}</span>
                    {fila.detalle && <span className="block truncate text-xs text-muted-foreground">{fila.detalle}</span>}
                  </span>
                  <span className={cn('shrink-0 text-xs tabular-nums', fila.urgente ? 'font-medium text-destructive' : 'text-muted-foreground')}>{fila.meta}</span>
                  <ChevronRight className="h-3.5 w-3.5 shrink-0 text-transparent transition-colors group-hover:text-muted-foreground" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </>
  );
}

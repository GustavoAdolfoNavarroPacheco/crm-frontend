import { ArrowRight } from 'lucide-react';
import type { EventoHistorialRedCampus } from '../data/redCampusData';

const formatoFecha = new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium', timeStyle: 'short' });

interface HistorialListaProps {
  eventos: EventoHistorialRedCampus[];
  nombreDe: (correo: string) => string;
  vacio?: string;
}

/** Línea de tiempo de cambios: qué pasó, de qué a qué, quién, cuándo y por qué. Es solo de lectura: el historial no se edita ni se borra. */
export function HistorialLista({ eventos, nombreDe, vacio = 'Aún no hay movimientos registrados.' }: HistorialListaProps) {
  if (eventos.length === 0) return <p className="py-6 text-center text-sm text-muted-foreground">{vacio}</p>;

  return (
    <ol className="flex flex-col gap-3">
      {eventos.map((e) => (
        <li key={e.id} className="rounded-lg border border-border bg-card p-3 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-medium text-foreground">
              {e.accion}
              <span className="ml-2 text-xs font-normal text-muted-foreground">{e.entidadTipo === 'Interaccion' ? 'Interacción' : e.entidadTipo}</span>
            </span>
            <time className="text-xs text-muted-foreground" dateTime={e.createdAt.toISOString()}>{formatoFecha.format(e.createdAt)}</time>
          </div>
          {e.campo && (
            <p className="mt-1 flex flex-wrap items-center gap-1.5 text-foreground">
              <span className="text-muted-foreground">{e.campo}:</span>
              <span>{e.valorAnterior ?? '—'}</span>
              <ArrowRight className="h-3 w-3 text-muted-foreground" aria-hidden="true" />
              <span className="font-medium">{e.valorNuevo ?? '—'}</span>
            </p>
          )}
          {!e.campo && (e.valorNuevo || e.valorAnterior) && <p className="mt-1 text-foreground">{e.valorNuevo ?? e.valorAnterior}</p>}
          {e.motivo && <p className="mt-1 text-muted-foreground">Motivo: {e.motivo}</p>}
          <p className="mt-1 text-xs text-muted-foreground">Por {nombreDe(e.responsable.toLowerCase())}</p>
        </li>
      ))}
    </ol>
  );
}

import { History } from 'lucide-react';
import { useHistorialEntidad } from '../data/historialStore';

interface HistorialTimelineProps {
  entidadId: string;
  /** Mensaje cuando no hay eventos todavía. */
  emptyMessage?: string;
  className?: string;
}

/** Timeline de auditoría reutilizable — ver especificación funcional del módulo Tech Leap,
 * sección 5.11. Se embebe en la ficha de detalle de cada entidad (Empresa, Oportunidad,
 * Vacante, Candidato); Postulación y Vinculación no la usan, ver nota en historialData.ts. */
export function HistorialTimeline({ entidadId, emptyMessage = 'Todavía no hay eventos registrados.', className }: HistorialTimelineProps) {
  const eventos = useHistorialEntidad(entidadId);

  if (eventos.length === 0) {
    return (
      <p className="flex items-center justify-center gap-1.5 py-6 text-center text-xs text-muted-foreground">
        <History className="h-3.5 w-3.5 shrink-0" />
        {emptyMessage}
      </p>
    );
  }

  return (
    <div className={className ?? 'flex flex-col gap-2 max-h-[320px] overflow-y-auto pr-1 text-xs'}>
      {eventos.map((evt) => (
        <div key={evt.id} className="rounded-lg border border-border bg-card p-2.5 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-foreground">{evt.accion}</span>
            <span className="text-[10px] text-muted-foreground shrink-0">{evt.createdAt.toLocaleString('es-CO')}</span>
          </div>
          {evt.campo && (
            <p className="mt-1 text-muted-foreground">
              <span className="font-medium text-foreground">{evt.campo}:</span>{' '}
              {evt.valorAnterior ? `${evt.valorAnterior} → ` : ''}
              <span className="font-semibold text-foreground">{evt.valorNuevo}</span>
            </p>
          )}
          {evt.motivo && <p className="mt-1 italic text-muted-foreground">"{evt.motivo}"</p>}
          <p className="mt-1 text-[10px] text-muted-foreground">Por {evt.responsable}</p>
        </div>
      ))}
    </div>
  );
}

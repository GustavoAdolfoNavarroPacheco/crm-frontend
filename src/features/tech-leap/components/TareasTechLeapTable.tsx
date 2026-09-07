import { Eye, Trash2, Link2, AlertTriangle } from 'lucide-react';
import {
  TareaTechLeap,
  PRIORIDAD_TAREA_TECH_LEAP_STYLES,
  ESTADO_TAREA_TECH_LEAP_STYLES,
  esTareaTechLeapVencida,
  formatVencimientoRelativo,
} from '../data/tareasTechLeapData';
import { cn } from '@/lib/utils';

interface TareasTechLeapTableProps {
  tareas: TareaTechLeap[];
  onSelectTarea: (tarea: TareaTechLeap) => void;
  onEliminarTarea: (id: string, titulo: string) => void;
}

function iniciales(email: string): string {
  const local = email.split('@')[0] || email;
  return local.slice(0, 2).toUpperCase();
}

/** Vista de tabla para Tareas — mismo patrón que `TechLeapOportunidadesTable` (Oportunidades),
 * pensada para cuando hay muchas tareas y el tablero se vuelve denso: permite ver todo el
 * listado de un vistazo, ordenado por urgencia. */
export function TareasTechLeapTable({ tareas, onSelectTarea, onEliminarTarea }: TareasTechLeapTableProps) {
  if (tareas.length === 0) {
    return (
      <div className="rounded-lg border border-border bg-card py-16 text-center text-sm text-muted-foreground shadow-sm">
        No se encontraron tareas con los filtros seleccionados.
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-lg border border-border bg-card shadow-sm">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-primary text-[11px] font-bold text-primary-foreground uppercase tracking-wider">
            <tr>
              <th className="px-4 py-3">Tarea</th>
              <th className="px-4 py-3">Relacionada con</th>
              <th className="px-4 py-3">Prioridad</th>
              <th className="px-4 py-3">Responsable</th>
              <th className="px-4 py-3">Vencimiento</th>
              <th className="px-4 py-3">Estado</th>
              <th className="px-4 py-3 text-right">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {tareas.map((tarea) => {
              const estiloPrioridad = PRIORIDAD_TAREA_TECH_LEAP_STYLES[tarea.prioridad];
              const estiloEstado = ESTADO_TAREA_TECH_LEAP_STYLES[tarea.estado];
              const vencida = esTareaTechLeapVencida(tarea);

              return (
                <tr key={tarea.id} onClick={() => onSelectTarea(tarea)} className="cursor-pointer hover:bg-muted/30 transition-colors">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-foreground">{tarea.titulo}</p>
                    {tarea.descripcion && <p className="mt-0.5 line-clamp-1 text-[11px] text-muted-foreground">{tarea.descripcion}</p>}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {tarea.entidadNombre ? (
                      <div className="flex items-center gap-1.5">
                        <Link2 className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{tarea.entidadTipo} · {tarea.entidadNombre}</span>
                      </div>
                    ) : (
                      <span>General</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <span className={cn('inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold', estiloPrioridad.badge)}>
                      {tarea.prioridad}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1.5 font-medium text-foreground">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[9px] font-bold text-primary">
                        {iniciales(tarea.responsable)}
                      </span>
                      <span className="truncate">{tarea.responsable}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className={cn('flex items-center gap-1', vencida && 'font-bold text-destructive')}>
                      {vencida && <AlertTriangle className="h-3 w-3 shrink-0" />}
                      <span>{formatVencimientoRelativo(tarea)}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span className={cn('inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-semibold', estiloEstado.badge)}>
                      <span className={cn('h-1.5 w-1.5 rounded-full', estiloEstado.dot)} />
                      {tarea.estado}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                    <div className="flex items-center justify-end gap-1">
                      <button type="button" onClick={() => onSelectTarea(tarea)} className="flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground transition-colors" title="Ver / editar tarea">
                        <Eye className="h-3.5 w-3.5" />
                      </button>
                      <button type="button" onClick={() => onEliminarTarea(tarea.id, tarea.titulo)} className="flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors" title="Eliminar tarea">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

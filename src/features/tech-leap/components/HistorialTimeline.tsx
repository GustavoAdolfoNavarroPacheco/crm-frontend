import { ArrowRight, History } from 'lucide-react';
import { useData } from '@/contexts/DataContext';
import { useHistorialEntidad } from '../data/historialStore';

interface HistorialTimelineProps {
  entidadId: string;
  /** Mensaje cuando no hay eventos todavía. */
  emptyMessage?: string;
  /** Clase del contenedor (algunos diálogos lo ajustan a su espacio). */
  className?: string;
}

/** Nombre legible de los campos que registra el historial. */
const NOMBRE_CAMPO: Record<string, string> = {
  etapa: 'Etapa',
  estado: 'Estado',
  estadoTechLeap: 'Estado de la empresa',
  responsable: 'Responsable',
  valorEstimado: 'Valor estimado',
  valorAcordado: 'Valor acordado',
  modalidad: 'Modalidad',
  titulo: 'Título',
  cantidadVacantes: 'Cantidad de vacantes',
  fechaEsperadaInicio: 'Inicio esperado',
  salarioPresupuesto: 'Salario presupuestado',
  canalProspeccion: 'Canal de prospección',
  observaciones: 'Observaciones',
  periodicidadFacturacion: 'Periodicidad de facturación',
  fechaInicioFacturacion: 'Inicio de facturación',
  fechaFin: 'Fecha de fin',
  fechaEntrevista: 'Fecha de la entrevista',
  horaEntrevista: 'Hora de la entrevista',
};

/** Timeline de auditoría reutilizable — ver especificación funcional del módulo Tech Leap,
 * sección 5.11. Se embebe en la ficha de detalle de cada entidad (Empresa, Oportunidad,
 * Vacante, Candidato y Vinculación; los eventos de Postulación y Documento se ven en la actividad reciente del dashboard (ver historialData.ts).
 * Cada evento: qué pasó, el valor anterior → el nuevo, el motivo (si lo hay), quién y cuándo. */
export function HistorialTimeline({ entidadId, emptyMessage = 'Todavía no hay eventos registrados.', className }: HistorialTimelineProps) {
  const eventos = useHistorialEntidad(entidadId);
  const { allowedUsers } = useData();
  const nombreDe = (correo: string) => allowedUsers.find((u) => u.email.toLowerCase() === correo.toLowerCase())?.nombre || correo;

  if (eventos.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 py-10 text-center">
        <History className="h-8 w-8 text-muted-foreground/40" aria-hidden="true" />
        <p className="text-sm text-muted-foreground">{emptyMessage}</p>
      </div>
    );
  }

  return (
    <div className={className ?? 'flex flex-col'}>
      <ol className="relative ml-3 border-l border-border">
        {eventos.map((evt, indice) => (
          <li
            key={evt.id}
            className="relative pb-5 pl-6 last:pb-0 animate-in fade-in-0 slide-in-from-bottom-1 fill-mode-backwards motion-reduce:animate-none"
            style={{ animationDelay: `${Math.min(indice, 10) * 30}ms` }}
          >
            <span className="absolute left-[-5px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-card bg-primary" aria-hidden="true" />
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
              <p className="text-sm font-medium text-foreground">{evt.accion}</p>
              <time className="text-xs tabular-nums text-muted-foreground" dateTime={evt.createdAt.toISOString()}>
                {evt.createdAt.toLocaleString('es-CO', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })}
              </time>
            </div>
            {evt.campo && (
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs">
                <span className="text-muted-foreground">{NOMBRE_CAMPO[evt.campo] ?? evt.campo}:</span>
                {evt.valorAnterior && (
                  <>
                    <span className="rounded-md bg-muted px-2 py-0.5 text-muted-foreground line-through decoration-muted-foreground/40">{evt.valorAnterior}</span>
                    <ArrowRight className="h-3 w-3 text-muted-foreground" aria-label="pasó a" />
                  </>
                )}
                <span className="rounded-md bg-primary/10 px-2 py-0.5 font-medium text-primary">{evt.valorNuevo}</span>
              </div>
            )}
            {evt.motivo && (
              <p className="mt-2 border-l-2 border-primary/30 pl-3 text-xs italic text-muted-foreground">“{evt.motivo}”</p>
            )}
            <p className="mt-1.5 text-xs text-muted-foreground">Por {nombreDe(evt.responsable)}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}

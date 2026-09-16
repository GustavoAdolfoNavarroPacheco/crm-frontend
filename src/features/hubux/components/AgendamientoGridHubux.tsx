import { DoorOpen, Clock } from 'lucide-react';
import { cn } from '@/lib/utils';
import { EspacioHubux } from '../data/espaciosHubuxData';
import {
  AgendamientoHubux,
  FRANJAS_HORA_HUBUX,
  ESTADO_AGENDAMIENTO_HUBUX_COLOR,
  buscarAgendamiento,
  calcularOcupacionEspacio,
} from '../data/agendamientosHubuxData';

interface AgendamientoGridHubuxProps {
  espacios: EspacioHubux[];
  agendamientos: AgendamientoHubux[];
  fecha: string;
  onCeldaVacia: (espacio: EspacioHubux, horaInicio: string, horaFin: string) => void;
  onCeldaOcupada: (agendamiento: AgendamientoHubux) => void;
}

export function AgendamientoGridHubux({ espacios, agendamientos, fecha, onCeldaVacia, onCeldaOcupada }: AgendamientoGridHubuxProps) {
  if (espacios.length === 0) {
    return (
      <div className="flex items-center justify-center rounded-lg border border-dashed border-border py-16 text-center text-sm text-muted-foreground">
        No hay espacios activos. Usa "Gestionar espacios" para agregar el catálogo.
      </div>
    );
  }

  return (
    <div className="custom-scrollbar overflow-x-auto rounded-lg border border-border">
      <table className="w-full border-collapse text-xs">
        <thead>
          {/* Encabezado teñido de azul de marca (bg-primary/text-primary-foreground, mismo patrón
              que ExcelTable con headerInverted) — cada columna muestra la hora exacta de inicio
              ("07:00", no "7-8") junto a un ícono de reloj, para que quede claro a simple vista
              que la fila son horas del día y no otra cosa. */}
          <tr>
            <th className="sticky left-0 z-10 min-w-[180px] border-b border-r border-primary-foreground/20 bg-primary px-3 py-2 text-left font-semibold text-primary-foreground">
              Espacio
            </th>
            {FRANJAS_HORA_HUBUX.map((f) => (
              <th key={f.horaInicio} className="min-w-[52px] border-b border-primary-foreground/20 bg-primary px-1 py-2 text-center font-medium text-primary-foreground">
                <span className="flex flex-col items-center gap-0.5">
                  <Clock className="h-3 w-3 opacity-70" />
                  {f.horaInicio}
                </span>
              </th>
            ))}
            <th className="w-14 border-b border-l border-primary-foreground/20 bg-primary px-1 py-2 text-center font-semibold text-primary-foreground">
              Ocup.
            </th>
          </tr>
        </thead>
        <tbody>
          {espacios.map((espacio) => {
            const ocupacion = calcularOcupacionEspacio(agendamientos, espacio.id, fecha);
            return (
              <tr key={espacio.id} className="group">
                <td className="sticky left-0 z-10 border-b border-r border-border bg-card px-3 py-2 group-hover:bg-accent/40">
                  <div className="flex items-center gap-1.5 font-semibold text-foreground">
                    <DoorOpen className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                    {espacio.nombre}
                  </div>
                  <p className="mt-0.5 text-[10px] text-muted-foreground">
                    {espacio.tipo} · {espacio.capacidad} pers. · {espacio.ubicacion}
                  </p>
                  {!!espacio.observaciones && (
                    <p className="mt-0.5 text-[10px] italic text-amber-600 dark:text-amber-400">{espacio.observaciones}</p>
                  )}
                </td>
                {FRANJAS_HORA_HUBUX.map((f) => {
                  const agendamiento = buscarAgendamiento(agendamientos, espacio.id, fecha, f.horaInicio);
                  const estilo = agendamiento ? ESTADO_AGENDAMIENTO_HUBUX_COLOR[agendamiento.estado] : null;
                  return (
                    <td key={f.horaInicio} className="border-b border-border p-0.5 text-center">
                      <button
                        type="button"
                        title={agendamiento ? `${agendamiento.estado} · ${agendamiento.cliente || 'Sin cliente'}` : `Agendar ${espacio.nombre} · ${f.label}`}
                        onClick={() =>
                          agendamiento ? onCeldaOcupada(agendamiento) : onCeldaVacia(espacio, f.horaInicio, f.horaFin)
                        }
                        className={cn(
                          'h-9 w-full rounded-md border text-[9px] font-semibold transition-colors',
                          agendamiento
                            ? cn(estilo!.fill, estilo!.border, 'text-foreground')
                            : 'border-dashed border-border/70 text-transparent hover:border-primary/50 hover:bg-primary/5',
                        )}
                      >
                        {agendamiento ? (agendamiento.cliente || agendamiento.estado).slice(0, 8) : '+'}
                      </button>
                    </td>
                  );
                })}
                {/* Sin font-mono: esa clase cae a la pila monoespaciada del sistema (Arial y
                    similares), no a Poppins — el resto del CRM alinea dígitos con tabular-nums
                    sobre la tipografía normal (ver KPIs de Oportunidades), no con una fuente
                    aparte. Columna angosta y número grande a propósito: es el dato que más
                    rápido necesita leerse de un vistazo en esta grilla. */}
                <td className="w-14 border-b border-l border-border bg-muted/30 px-1 py-2 text-center">
                  <span className="text-base font-bold tabular-nums text-primary">{ocupacion}%</span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

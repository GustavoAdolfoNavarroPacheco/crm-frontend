import { useEffect, useState } from 'react';
import { DoorOpen, Clock } from 'lucide-react';
import { cn } from '@/lib/utils';
import { EspacioHubux } from '../data/espaciosHubuxData';
import {
  AgendamientoHubux,
  FRANJAS_HORA_HUBUX,
  ESTADO_AGENDAMIENTO_HUBUX_COLOR,
  buscarAgendamiento,
  calcularOcupacionEspacio,
  colorPorOcupacionHubux,
  formatHora12h,
} from '../data/agendamientosHubuxData';

interface AgendamientoGridHubuxProps {
  espacios: EspacioHubux[];
  agendamientos: AgendamientoHubux[];
  fecha: string;
  onSeleccionCompleta: (espacio: EspacioHubux, horaInicio: string, horaFin: string) => void;
  onCeldaOcupada: (agendamiento: AgendamientoHubux) => void;
}

interface Arrastre {
  espacioId: string;
  ancla: string;
  horas: Set<string>;
}

/** Franjas libres entre el ancla y `horaHover`, caminando en esa dirección y deteniéndose en la
 * primera franja ya ocupada — así el arrastre siempre resulta en un rango contiguo válido para UN
 * solo agendamiento, igual que el "estilo Excel" de ia-academy/Calendario pero en horizontal (acá
 * las horas son columnas, no filas) y sin permitir huecos ocupados en medio de la selección. */
function calcularRangoArrastre(espacioId: string, ancla: string, horaHover: string, agendamientos: AgendamientoHubux[], fecha: string): Set<string> {
  const idxAncla = FRANJAS_HORA_HUBUX.findIndex((f) => f.horaInicio === ancla);
  const idxHover = FRANJAS_HORA_HUBUX.findIndex((f) => f.horaInicio === horaHover);
  if (idxAncla === -1 || idxHover === -1) return new Set([ancla]);
  const direccion = idxHover >= idxAncla ? 1 : -1;
  const horas = new Set<string>();
  let i = idxAncla;
  while (i >= 0 && i < FRANJAS_HORA_HUBUX.length) {
    const franja = FRANJAS_HORA_HUBUX[i];
    if (buscarAgendamiento(agendamientos, espacioId, fecha, franja.horaInicio)) break;
    horas.add(franja.horaInicio);
    if (i === idxHover) break;
    i += direccion;
  }
  return horas;
}

export function AgendamientoGridHubux({ espacios, agendamientos, fecha, onSeleccionCompleta, onCeldaOcupada }: AgendamientoGridHubuxProps) {
  const [arrastre, setArrastre] = useState<Arrastre | null>(null);

  // mouseup se escucha en window (no en la celda) porque el cursor puede soltarse fuera de la
  // grilla — mismo motivo que endDrag en ia-academy/CalendarioPage.
  useEffect(() => {
    if (!arrastre) return;
    const finalizar = () => {
      setArrastre((actual) => {
        if (actual && actual.horas.size > 0) {
          const espacio = espacios.find((e) => e.id === actual.espacioId);
          const horasOrdenadas = [...actual.horas].sort();
          const ultimaFranja = FRANJAS_HORA_HUBUX.find((f) => f.horaInicio === horasOrdenadas[horasOrdenadas.length - 1]);
          if (espacio && ultimaFranja) onSeleccionCompleta(espacio, horasOrdenadas[0], ultimaFranja.horaFin);
        }
        return null;
      });
    };
    window.addEventListener('mouseup', finalizar);
    return () => window.removeEventListener('mouseup', finalizar);
  }, [arrastre, espacios, onSeleccionCompleta]);

  if (espacios.length === 0) {
    return (
      <div className="flex items-center justify-center rounded-lg border border-dashed border-border py-16 text-center text-sm text-muted-foreground">
        No hay espacios activos. Usa "Gestionar espacios" para agregar el catálogo.
      </div>
    );
  }

  return (
    <div className="custom-scrollbar overflow-x-auto rounded-lg border border-border bg-card">
      <table className="w-full border-separate border-spacing-0 text-xs">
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
              <th key={f.horaInicio} className="min-w-[68px] border-b border-primary-foreground/20 bg-primary px-1 py-2 text-center font-medium text-primary-foreground">
                <span className="flex flex-col items-center gap-0.5 whitespace-nowrap">
                  <Clock className="h-3 w-3 opacity-70" />
                  {formatHora12h(f.horaInicio)}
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

            // Agrupa franjas consecutivas del mismo agendamiento en un solo <td colSpan> — así un
            // agendamiento de varias horas se dibuja como una sola barra continua, sin costuras
            // entre celdas, en vez de N botones sueltos uno junto al otro. Las franjas libres se
            // mantienen una por <td> (colSpan 1) para que el arrastre siga detectando cada hora
            // individualmente con onMouseEnter.
            const segmentos: { horaInicio: string; colSpan: number; agendamiento?: AgendamientoHubux }[] = [];
            for (let i = 0; i < FRANJAS_HORA_HUBUX.length;) {
              const franja = FRANJAS_HORA_HUBUX[i];
              const agendamiento = buscarAgendamiento(agendamientos, espacio.id, fecha, franja.horaInicio);
              if (agendamiento) {
                let j = i;
                while (j + 1 < FRANJAS_HORA_HUBUX.length) {
                  const siguiente = buscarAgendamiento(agendamientos, espacio.id, fecha, FRANJAS_HORA_HUBUX[j + 1].horaInicio);
                  if (siguiente?.id === agendamiento.id) j++;
                  else break;
                }
                segmentos.push({ horaInicio: franja.horaInicio, colSpan: j - i + 1, agendamiento });
                i = j + 1;
              } else {
                segmentos.push({ horaInicio: franja.horaInicio, colSpan: 1 });
                i++;
              }
            }

            return (
              <tr key={espacio.id} className="group">
                <td className="sticky left-0 z-10 border-b border-r border-border bg-card px-3 py-2 group-hover:bg-muted">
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
                {segmentos.map((seg) => {
                  const franja = FRANJAS_HORA_HUBUX.find((f) => f.horaInicio === seg.horaInicio)!;
                  const estilo = seg.agendamiento ? ESTADO_AGENDAMIENTO_HUBUX_COLOR[seg.agendamiento.estado] : null;
                  const enArrastre = !seg.agendamiento && arrastre?.espacioId === espacio.id && arrastre.horas.has(seg.horaInicio);

                  return (
                    <td key={seg.horaInicio} colSpan={seg.colSpan} className="border-b border-border p-0.5 text-center">
                      <button
                        type="button"
                        title={
                          seg.agendamiento
                            ? `${seg.agendamiento.estado} · ${seg.agendamiento.cliente || 'Sin cliente'}`
                            : `Agendar ${espacio.nombre} · desde ${seg.horaInicio}`
                        }
                        onMouseDown={(e) => {
                          if (seg.agendamiento) return;
                          e.preventDefault();
                          setArrastre({ espacioId: espacio.id, ancla: seg.horaInicio, horas: new Set([seg.horaInicio]) });
                        }}
                        onMouseEnter={() => {
                          if (seg.agendamiento || !arrastre || arrastre.espacioId !== espacio.id) return;
                          setArrastre({
                            ...arrastre,
                            horas: calcularRangoArrastre(espacio.id, arrastre.ancla, seg.horaInicio, agendamientos, fecha),
                          });
                        }}
                        onClick={() => {
                          if (seg.agendamiento) onCeldaOcupada(seg.agendamiento);
                        }}
                        className={cn(
                          'flex h-9 w-full select-none items-center justify-center truncate rounded-md border px-1.5 text-center text-[11px] font-semibold transition-colors',
                          seg.agendamiento
                            ? cn(estilo!.fill, estilo!.border, 'text-foreground')
                            : enArrastre
                              ? 'border-primary bg-primary/15 text-primary'
                              : 'border-dashed border-muted-foreground/50 bg-muted/40 text-transparent hover:border-muted-foreground/80 hover:bg-muted hover:text-muted-foreground',
                        )}
                      >
                        {seg.agendamiento ? (seg.agendamiento.cliente || seg.agendamiento.estado) : enArrastre ? '···' : '+'}
                      </button>
                    </td>
                  );
                })}
                {/* Badge con color semántico según qué tan ocupado está el espacio (mismo patrón
                    border/40·bg/10·text-700 que los estados de agendamiento) en vez de un número
                    plano en azul primario — así 0% y 100% se distinguen a simple vista, no solo
                    leyendo el dígito. Sin font-mono: el resto del CRM alinea dígitos con
                    tabular-nums sobre la tipografía normal (ver KPIs de Oportunidades). */}
                <td className="w-14 border-b border-l border-border bg-muted/10 px-1 py-2 text-center">
                  <span
                    className={cn(
                      'inline-flex min-w-[2.75rem] items-center justify-center rounded-full border px-1.5 py-0.5 text-xs font-bold tabular-nums',
                      colorPorOcupacionHubux(ocupacion),
                    )}
                  >
                    {ocupacion}%
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

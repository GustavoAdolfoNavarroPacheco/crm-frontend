import { AgendamientoHubux, formatHora12h } from './agendamientosHubuxData';

export type AccionHistorialAgendamientoHubux = 'Creado' | 'Modificado' | 'Eliminado';

export const ACCIONES_HISTORIAL_AGENDAMIENTO_HUBUX: AccionHistorialAgendamientoHubux[] = ['Creado', 'Modificado', 'Eliminado'];

/** Un cambio puntual dentro de una modificación ("Estado: Reservado → Confirmado"). */
export interface CambioAgendamientoHubux {
  campo: string;
  antes: string;
  despues: string;
}

/**
 * Un registro del historial de agendamientos (colección `hubux_agendamientos_historial`,
 * solo de lectura y creación: nunca se edita ni se borra). Guarda una foto de cómo quedó el
 * agendamiento — así el registro sigue siendo legible aunque el agendamiento se elimine o el
 * espacio cambie de nombre después.
 */
export interface EventoHistorialAgendamientoHubux {
  id: string;
  agendamientoId: string;
  serieId?: string;
  accion: AccionHistorialAgendamientoHubux;
  /** Correo de quien hizo el cambio. */
  usuario: string;
  espacioId: string;
  espacioNombre: string;
  fecha: string;
  horaInicio: string;
  horaFin: string;
  cliente?: string;
  estado: string;
  /** Solo en "Modificado". */
  cambios?: CambioAgendamientoHubux[];
  createdAt: Date;
}

/** Campos editables que se comparan al modificar, con su etiqueta legible. */
const CAMPOS_COMPARADOS: { clave: keyof AgendamientoHubux; etiqueta: string; formato?: (v: string) => string }[] = [
  { clave: 'estado', etiqueta: 'Estado' },
  { clave: 'cliente', etiqueta: 'Cliente' },
  { clave: 'fecha', etiqueta: 'Fecha' },
  { clave: 'horaInicio', etiqueta: 'Hora de inicio', formato: formatHora12h },
  { clave: 'horaFin', etiqueta: 'Hora de fin', formato: formatHora12h },
  { clave: 'observaciones', etiqueta: 'Observaciones' },
];

const SIN_VALOR = '—';

/** Lista de cambios entre la versión guardada y la nueva (vacía si no cambió nada relevante). */
export function diferenciasAgendamientoHubux(
  antes: AgendamientoHubux,
  cambios: Partial<AgendamientoHubux>,
): CambioAgendamientoHubux[] {
  const resultado: CambioAgendamientoHubux[] = [];
  for (const { clave, etiqueta, formato } of CAMPOS_COMPARADOS) {
    if (!(clave in cambios)) continue;
    const anterior = String(antes[clave] ?? '').trim();
    const nuevo = String(cambios[clave] ?? '').trim();
    if (anterior === nuevo) continue;
    const mostrar = (v: string) => (v ? (formato ? formato(v) : v) : SIN_VALOR);
    resultado.push({ campo: etiqueta, antes: mostrar(anterior), despues: mostrar(nuevo) });
  }
  return resultado;
}

/** Datos del registro de historial a partir de un agendamiento (sin id ni fecha de creación). */
export function fotoHistorialAgendamientoHubux(
  agendamiento: Omit<AgendamientoHubux, 'id' | 'createdAt' | 'origen'>,
  agendamientoId: string,
  accion: AccionHistorialAgendamientoHubux,
  usuario: string,
  espacioNombre: string,
  cambios?: CambioAgendamientoHubux[],
): Omit<EventoHistorialAgendamientoHubux, 'id' | 'createdAt'> {
  return {
    agendamientoId,
    serieId: agendamiento.serieId,
    accion,
    usuario,
    espacioId: agendamiento.espacioId,
    espacioNombre,
    fecha: agendamiento.fecha,
    horaInicio: agendamiento.horaInicio,
    horaFin: agendamiento.horaFin,
    cliente: agendamiento.cliente,
    estado: agendamiento.estado,
    cambios,
  };
}

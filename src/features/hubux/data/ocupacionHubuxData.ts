import { EspacioHubux } from './espaciosHubuxData';
import { AgendamientoHubux, FRANJAS_HORA_HUBUX, calcularOcupacionEspacio, sumarDiasISO } from './agendamientosHubuxData';

/** Tope del rango exportable: un año de columnas diarias ya es una hoja muy ancha. */
export const MAX_DIAS_EXPORTACION_OCUPACION = 366;

/** Horas reservables por espacio y día (las franjas de la grilla). */
export const HORAS_POR_DIA_HUBUX = FRANJAS_HORA_HUBUX.length;

/** Días (YYYY-MM-DD) entre `desde` y `hasta`, ambos incluidos; vacío si el rango es inválido. */
export function diasEnRango(desde: string, hasta: string): string[] {
  if (!desde || !hasta || desde > hasta) return [];
  const dias: string[] = [];
  for (let dia = desde; dia <= hasta && dias.length < MAX_DIAS_EXPORTACION_OCUPACION; dia = sumarDiasISO(dia, 1)) dias.push(dia);
  return dias;
}

/** Horas de un agendamiento ("08:00"–"12:00" → 4). */
export function horasAgendamiento(a: Pick<AgendamientoHubux, 'horaInicio' | 'horaFin'>): number {
  const aMin = (h: string) => {
    const [hh, mm] = h.split(':').map(Number);
    return hh * 60 + (mm || 0);
  };
  return Math.max(0, (aMin(a.horaFin) - aMin(a.horaInicio)) / 60);
}

export interface FilaOcupacionEspacio {
  espacio: EspacioHubux;
  horasDisponibles: number;
  /** Reservado + Confirmado (uso real de cliente). */
  horasOcupadas: number;
  /** Bloqueado: uso interno, no cuenta como ocupación. */
  horasBloqueadas: number;
  porcentaje: number;
  agendamientos: number;
}

export interface ReporteOcupacionHubux {
  dias: string[];
  /** Agendamientos del rango, ordenados por fecha, hora y espacio. */
  agendamientos: AgendamientoHubux[];
  porEspacio: FilaOcupacionEspacio[];
  total: Omit<FilaOcupacionEspacio, 'espacio'>;
  /** % de ocupación de cada espacio en cada día del rango (misma fórmula que la grilla). */
  diario: { espacio: EspacioHubux; porcentajes: number[] }[];
}

const esOcupacionReal = (a: AgendamientoHubux) => a.estado === 'Reservado' || a.estado === 'Confirmado';

/**
 * Ocupación de los espacios en un rango de fechas. Incluye los espacios activos y, además, los
 * inactivos que sí tuvieron agendamientos en el rango (si no, su uso desaparecería del reporte).
 */
export function calcularReporteOcupacionHubux(
  agendamientos: AgendamientoHubux[],
  espacios: EspacioHubux[],
  desde: string,
  hasta: string,
): ReporteOcupacionHubux {
  const dias = diasEnRango(desde, hasta);
  const ultimo = dias[dias.length - 1] ?? '';
  const enRango = agendamientos
    .filter((a) => dias.length > 0 && a.fecha >= desde && a.fecha <= ultimo)
    .sort((a, b) => a.fecha.localeCompare(b.fecha) || a.horaInicio.localeCompare(b.horaInicio) || a.espacioId.localeCompare(b.espacioId));

  const conDatos = new Set(enRango.map((a) => a.espacioId));
  const incluidos = espacios
    .filter((e) => e.activo || conDatos.has(e.id))
    .sort((a, b) => a.nombre.localeCompare(b.nombre));

  const horasDisponibles = dias.length * HORAS_POR_DIA_HUBUX;
  const porEspacio: FilaOcupacionEspacio[] = incluidos.map((espacio) => {
    const propios = enRango.filter((a) => a.espacioId === espacio.id);
    const horasOcupadas = propios.filter(esOcupacionReal).reduce((s, a) => s + horasAgendamiento(a), 0);
    const horasBloqueadas = propios.filter((a) => a.estado === 'Bloqueado').reduce((s, a) => s + horasAgendamiento(a), 0);
    return {
      espacio,
      horasDisponibles,
      horasOcupadas,
      horasBloqueadas,
      porcentaje: horasDisponibles > 0 ? Math.round((horasOcupadas / horasDisponibles) * 100) : 0,
      agendamientos: propios.length,
    };
  });

  const suma = (clave: 'horasDisponibles' | 'horasOcupadas' | 'horasBloqueadas' | 'agendamientos') =>
    porEspacio.reduce((s, f) => s + f[clave], 0);
  const totalDisponibles = suma('horasDisponibles');
  const totalOcupadas = suma('horasOcupadas');

  return {
    dias,
    agendamientos: enRango,
    porEspacio,
    total: {
      horasDisponibles: totalDisponibles,
      horasOcupadas: totalOcupadas,
      horasBloqueadas: suma('horasBloqueadas'),
      porcentaje: totalDisponibles > 0 ? Math.round((totalOcupadas / totalDisponibles) * 100) : 0,
      agendamientos: suma('agendamientos'),
    },
    diario: incluidos.map((espacio) => ({
      espacio,
      porcentajes: dias.map((dia) => calcularOcupacionEspacio(enRango, espacio.id, dia)),
    })),
  };
}

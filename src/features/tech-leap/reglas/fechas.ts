// Utilidades de fecha de las reglas de Tech Leap. Compartidas por el navegador (fechas ya
// convertidas a Date) y por las Cloud Functions (Timestamp del Admin SDK): `comoFecha` acepta las
// tres formas, así los ids determinísticos de las alertas coinciden en ambos lados.

/** Lo que puede traer un campo de fecha: Date (cliente), texto ISO o Timestamp de Firestore (servidor). */
export type FechaEntrada = Date | string | { toDate(): Date } | null | undefined;

const MS_POR_DIA = 24 * 60 * 60 * 1000;

/** Fecha válida o null. Un Timestamp se convierte con toDate(); `new Date(Timestamp)` daría Invalid Date. */
export function comoFecha(valor: FechaEntrada): Date | null {
  if (!valor) return null;
  const fecha = valor instanceof Date
    ? valor
    : typeof valor === 'object' && typeof valor.toDate === 'function'
      ? valor.toDate()
      : new Date(valor as string);
  return Number.isNaN(fecha.getTime()) ? null : fecha;
}

export function inicioDelDia(fecha: Date): Date {
  const d = new Date(fecha);
  d.setHours(0, 0, 0, 0);
  return d;
}

/** Días calendario entre dos fechas (negativo si `hasta` es anterior). */
export function diasEntre(desde: Date, hasta: Date): number {
  return Math.round((inicioDelDia(hasta).getTime() - inicioDelDia(desde).getTime()) / MS_POR_DIA);
}

/** "YYYY-MM-DD" del día (medianoche local) de una fecha. */
export function isoDate(fecha: Date): string {
  return inicioDelDia(fecha).toISOString().slice(0, 10);
}

/** Convierte "YYYY-MM-DD" (campo sin hora) a medianoche LOCAL: `new Date("YYYY-MM-DD")` sería
 * medianoche UTC, que en Colombia (UTC-5) cae en el día anterior. */
export function fechaSoloDiaALocal(fecha: string): Date {
  const [anio, mes, dia] = fecha.split('-').map(Number);
  return new Date(anio, (mes || 1) - 1, dia || 1);
}

/** "hoy" / "mañana" / "en N días". */
export function cuandoTexto(dias: number): string {
  if (dias === 0) return 'hoy';
  if (dias === 1) return 'mañana';
  return `en ${dias} días`;
}

export function formatearFechaLarga(fecha: Date): string {
  return fecha.toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' });
}

/** "14:30" → "2:30 p. m." */
export function horaLegible(hora: string): string {
  const [h, m] = hora.split(':').map(Number);
  if (Number.isNaN(h)) return hora;
  return `${h % 12 || 12}:${String(m || 0).padStart(2, '0')} ${h >= 12 ? 'p. m.' : 'a. m.'}`;
}

/** Parte de un id determinístico: el valor guardado tal cual, sin caracteres raros. */
export function marcaId(valor: string | undefined | null): string {
  return String(valor || 'inicial').replace(/[^0-9A-Za-z_-]/g, '');
}

/** Instante como ISO dentro de un id: idéntico aunque el cliente traiga Date y el servidor Timestamp. */
export function marcaInstante(valor: FechaEntrada): string {
  const d = comoFecha(valor);
  return d ? marcaId(d.toISOString()) : 'inicial';
}

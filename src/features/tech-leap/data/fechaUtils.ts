// Utilidad de fecha compartida por todo Tech Leap — factorizada fuera de tareasTechLeapData.ts
// (donde vivía originalmente, ver auditoría del módulo) porque otras entidades con campos de
// fecha-sin-hora (Factura, Recaudo) la necesitan igual, no solo Tarea.

/** Convierte el valor crudo de un `<input type="date">` (formato "YYYY-MM-DD", sin hora) a un
 * Date en medianoche LOCAL. Necesario porque `new Date("YYYY-MM-DD")` interpreta ese string como
 * medianoche UTC — en una zona horaria negativa (Colombia, UTC-5) eso cae en el día calendario
 * ANTERIOR al que el usuario realmente escribió. */
export function fechaSoloDiaALocal(fecha: string): Date {
  const [anio, mes, dia] = fecha.split('-').map(Number);
  return new Date(anio, (mes || 1) - 1, dia || 1);
}

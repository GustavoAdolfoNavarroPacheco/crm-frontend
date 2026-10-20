export const formatoHora = (fecha: Date) => fecha.toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' });

/** "Hoy", "Ayer" o la fecha completa — separador entre días de la conversación. */
export function etiquetaDia(fecha: Date): string {
  const inicio = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const dias = Math.round((inicio(new Date()) - inicio(fecha)) / 86_400_000);
  if (dias === 0) return 'Hoy';
  if (dias === 1) return 'Ayer';
  return fecha.toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' });
}

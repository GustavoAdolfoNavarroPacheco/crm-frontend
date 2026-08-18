const MS_POR_MINUTO = 60 * 1000;
const MS_POR_HORA = 60 * MS_POR_MINUTO;
const MS_POR_DIA = 24 * MS_POR_HORA;

/** "hace 2 minutos" / "hace 3 horas" / "ayer" / "hace 5 días" / fecha corta si es más antigua */
export function formatRelativeDate(date: Date, ahora: Date = new Date()): string {
  const diffMs = ahora.getTime() - date.getTime();

  if (diffMs < MS_POR_MINUTO) return 'justo ahora';
  if (diffMs < MS_POR_HORA) {
    const minutos = Math.floor(diffMs / MS_POR_MINUTO);
    return `hace ${minutos} minuto${minutos === 1 ? '' : 's'}`;
  }
  if (diffMs < MS_POR_DIA) {
    const horas = Math.floor(diffMs / MS_POR_HORA);
    return `hace ${horas} hora${horas === 1 ? '' : 's'}`;
  }
  const dias = Math.floor(diffMs / MS_POR_DIA);
  if (dias === 1) return 'ayer';
  if (dias < 7) return `hace ${dias} días`;

  return date.toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' });
}

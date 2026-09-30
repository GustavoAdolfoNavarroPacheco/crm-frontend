export interface GrupoPorDia<T> {
  clave: string;
  etiqueta: string;
  items: T[];
}

function inicioDelDia(d: Date): number {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

/** Agrupa (en el orden recibido) por día calendario: «Hoy», «Ayer» o la fecha. */
export function agruparPorDia<T>(items: T[], fecha: (item: T) => Date, ahora: Date = new Date()): GrupoPorDia<T>[] {
  const hoy = inicioDelDia(ahora);
  const grupos: GrupoPorDia<T>[] = [];
  items.forEach((item) => {
    const f = fecha(item);
    const dia = inicioDelDia(f);
    const diferencia = Math.round((hoy - dia) / (24 * 60 * 60 * 1000));
    const etiqueta =
      diferencia <= 0
        ? 'Hoy'
        : diferencia === 1
          ? 'Ayer'
          : f.toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long', ...(f.getFullYear() !== ahora.getFullYear() ? { year: 'numeric' as const } : {}) });
    const clave = String(dia);
    const ultimo = grupos[grupos.length - 1];
    if (ultimo && ultimo.clave === clave) ultimo.items.push(item);
    else grupos.push({ clave, etiqueta, items: [item] });
  });
  return grupos;
}

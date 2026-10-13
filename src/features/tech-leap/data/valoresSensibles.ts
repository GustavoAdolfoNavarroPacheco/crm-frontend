// Helpers puros para combinar documentos principales de Tech Leap con sus valores sensibles (G-01). Sin Firebase ni
// React: se prueban aislados (valoresSensibles.test.ts). La suscripción vive en valoresSensiblesStore.ts.

/** Valores sensibles indexados por el id del documento principal (sin el campo `id`). */
export type ValoresPorId = ReadonlyMap<string, Record<string, unknown>>;

/** Convierte los documentos de una colección de valores en un mapa id → campos. */
export function valoresComoMapa(documentos: readonly ({ id: string } & Record<string, unknown>)[]): ValoresPorId {
  const mapa = new Map<string, Record<string, unknown>>();
  for (const { id, ...campos } of documentos) mapa.set(id, campos);
  return mapa;
}

/** Copia del documento sin los campos indicados (no modifica el original). */
export function sinCampos<T extends object>(item: T, campos: readonly string[]): T {
  const copia = { ...item } as Record<string, unknown>;
  for (const campo of campos) delete copia[campo];
  return copia as T;
}

/**
 * Combina cada documento principal con sus valores sensibles.
 * - `valores === null` (sin permiso): devuelve los documentos SIN los campos sensibles, aunque el documento principal
 *   aún los conserve (datos legados antes de la migración). Nunca llega a la pantalla un valor que el usuario no ve.
 * - `valores` presente: superpone los campos que trae el documento de valores. Si no existe documento de valores para
 *   ese id (migración pendiente), se conserva el campo del documento principal, si lo tiene.
 */
export function combinarValores<T extends { id: string }>(items: readonly T[], valores: ValoresPorId | null, campos: readonly string[]): T[] {
  if (valores === null) return items.map((item) => sinCampos(item, campos));
  return items.map((item) => {
    const extra = valores.get(item.id);
    if (!extra) return item;
    const superposicion: Record<string, unknown> = {};
    for (const campo of campos) {
      if (campo in extra) superposicion[campo] = extra[campo];
    }
    return { ...item, ...superposicion };
  });
}

/** Separa una actualización: los campos sensibles van al documento de valores y el resto al principal. */
export function separarCampos(
  actualizacion: Record<string, unknown>,
  campos: readonly string[],
): { principal: Record<string, unknown>; sensible: Record<string, unknown> } {
  const principal: Record<string, unknown> = {};
  const sensible: Record<string, unknown> = {};
  for (const [clave, valor] of Object.entries(actualizacion)) {
    if (campos.includes(clave)) sensible[clave] = valor;
    else principal[clave] = valor;
  }
  return { principal, sensible };
}

// Datos y reglas de la pantalla de ingreso exitoso (components/IngresoExitoso.tsx), separados del componente para poder probarlos solos.

/** Cuánto dura la pantalla antes de empezar a salir (ms). */
export const DURACION_INGRESO_MS = 2200;

/** Con «reducir movimiento» no hay animación que ver: solo se deja leer el mensaje. */
export const DURACION_INGRESO_REDUCIDA_MS = 1200;

/** Primer nombre de la persona, con la inicial en mayúscula («GUSTAVO ADOLFO NAVARRO» → «Gustavo»). Vacío si no hay nombre. */
export function primerNombre(nombreCompleto?: string | null): string {
  const primero = (nombreCompleto ?? '').trim().split(/\s+/)[0] ?? '';
  if (!primero) return '';
  const base = primero.length > 1 && primero === primero.toUpperCase() ? primero.toLowerCase() : primero;
  return base.charAt(0).toUpperCase() + base.slice(1);
}

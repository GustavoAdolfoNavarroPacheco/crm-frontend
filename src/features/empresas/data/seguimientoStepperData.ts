/**
 * Colores del stepper de «Seguimiento Comercial». La escala azul son los tokens `--paso-0…5` de `index.css` (de «Sin Contacto» a
 * «Cotizado»). El relleno es el mismo en todos los temas, así que el texto que va encima (número o visto) también: oscuro sobre los
 * tonos claros y claro sobre los hondos, para que se lea (4,5:1) en claro, oscuro y Cobalto. `SeguimientoStepper.test.tsx` lo vigila.
 */

/** Pasos de la escala: «Sin Contacto» (0) y las cinco etapas (1–5). */
export const PASOS_STEPPER = [0, 1, 2, 3, 4, 5] as const;

/** Último paso cuyo relleno es claro y lleva texto oscuro; los siguientes son hondos y llevan texto claro. */
export const ULTIMO_PASO_CLARO = 3;

/** Relleno (y borde) del paso. */
export const colorPaso = (paso: number): string => `hsl(var(--paso-${paso}))`;

/** Borde de un paso pendiente: el mismo color atenuado. */
export const colorPasoPendiente = (paso: number): string => `hsl(var(--paso-${paso}) / 0.45)`;

/** Token (sin `--`) del color del texto que va sobre el relleno del paso. */
export const tokenTextoSobrePaso = (paso: number): string => (paso <= ULTIMO_PASO_CLARO ? 'paso-texto-oscuro' : 'paso-texto-claro');

/** Color del texto que va sobre el relleno del paso. */
export const colorTextoSobrePaso = (paso: number): string => `hsl(var(--${tokenTextoSobrePaso(paso)}))`;

/**
 * Clases de los controles dentro de un FormularioDialogo. Los primitivos de `components/ui`
 * no traen anillo de foco en Input (solo `outline-none`) ni hover en ninguno: aquí se suman
 * ambos de forma uniforme — borde un poco más marcado al pasar el cursor, borde azul + halo
 * suave al enfocar, y rojo cuando el campo es inválido (`aria-invalid`).
 */
const BASE =
  'bg-card dark:bg-background text-sm transition-[border-color,box-shadow,background-color] duration-150 hover:border-foreground/30 ' +
  'aria-[invalid=true]:border-destructive aria-[invalid=true]:hover:border-destructive';

/** Input / CurrencyInput / botón tipo combobox. */
export const CONTROL =
  `h-10 ${BASE} md:text-sm focus-visible:border-primary focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-primary/15 focus-visible:ring-offset-0 ` +
  'aria-[invalid=true]:focus-visible:ring-destructive/15';

/** SelectTrigger (Radix usa :focus, no :focus-visible, y marca data-state=open). */
export const CONTROL_SELECT =
  `h-10 ${BASE} focus:border-primary focus:ring-[3px] focus:ring-primary/15 focus:ring-offset-0 data-[state=open]:border-primary ` +
  'data-[placeholder]:text-muted-foreground';

/** Fila de una lista dentro de un diálogo: línea divisoria suave arriba que no llega a los bordes (la primera no la lleva). */
export const FILA_LISTA =
  'relative before:pointer-events-none before:absolute before:inset-x-3 before:top-0 before:h-px before:bg-border/60 first:before:hidden';

/** Textarea. */
export const CONTROL_AREA =
  `min-h-[88px] resize-y ${BASE} leading-relaxed focus-visible:border-primary focus-visible:ring-[3px] focus-visible:ring-primary/15 focus-visible:ring-offset-0`;

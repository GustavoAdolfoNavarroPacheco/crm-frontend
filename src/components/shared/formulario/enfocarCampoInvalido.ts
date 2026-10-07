const CAMPO_INVALIDO = '[aria-invalid="true"]';

/**
 * Lleva el foco al primer campo inválido del formulario y lo deja a la vista.
 *
 * Con `contenedor` (el cuerpo con scroll propio de un diálogo) solo se desplaza ese cuerpo:
 * `scrollIntoView` y `focus()` también desplazan los ancestros con `overflow: hidden` (el
 * propio diálogo), que se corría unos píxeles y dejaba el encabezado cortado. Sin `contenedor`
 * (formulario de página completa) se desplaza la página, que es lo esperado.
 */
export function enfocarCampoInvalido(formulario: HTMLElement | null, contenedor?: HTMLElement | null): void {
  const invalido = formulario?.querySelector<HTMLElement>(CAMPO_INVALIDO);
  if (!invalido) return;

  if (!contenedor) {
    invalido.focus();
    invalido.scrollIntoView({ block: 'center', behavior: 'smooth' });
    return;
  }

  invalido.focus({ preventScroll: true });
  const caja = contenedor.getBoundingClientRect();
  const campo = invalido.getBoundingClientRect();
  const destino = contenedor.scrollTop + (campo.top - caja.top) - (caja.height - campo.height) / 2;
  contenedor.scrollTo({ top: Math.max(0, destino), behavior: 'smooth' });
}

/**
 * `submit` burbujea por el árbol de React aunque el formulario hijo viva en otro portal (un
 * diálogo dentro de otro). Un formulario solo debe reaccionar a SU propio envío: si el evento
 * nació en un formulario anidado, el padre lo ignora.
 */
export function esEnvioPropio(e: { target: EventTarget; currentTarget: EventTarget }): boolean {
  return e.target === e.currentTarget;
}

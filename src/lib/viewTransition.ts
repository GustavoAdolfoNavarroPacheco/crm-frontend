import { flushSync } from 'react-dom';

/** Envuelve un cambio de estado en la View Transition API del navegador (Chrome/Edge; el resto
 * simplemente aplica el cambio directo, sin animación — degradación seguro, no rompe nada) para
 * que la mutación del DOM se anime como un crossfade "fade-in-out" en vez de un salto
 * instantáneo. `flushSync` es imprescindible: sin él, el `setState` de React queda pendiente
 * (React 18 lo procesa async) y `startViewTransition` captura la foto del "después" ANTES de
 * que el DOM realmente cambie — la animación correría sobre dos fotos idénticas, sin efecto
 * visible. También respeta `prefers-reduced-motion`, igual que el resto de animaciones del CRM. */
export function withFadeTransition(applyChange: () => void): void {
  const doc = document as Document & { startViewTransition?: (callback: () => void) => unknown };
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (typeof doc.startViewTransition === 'function' && !reduceMotion) {
    doc.startViewTransition(() => flushSync(applyChange));
  } else {
    applyChange();
  }
}

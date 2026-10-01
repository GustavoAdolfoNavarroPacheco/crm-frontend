import { useEffect, type RefObject } from 'react';

/**
 * Animación de scroll para TODAS las pantallas con MainLayout: los bloques (tarjetas, paneles,
 * secciones) y las filas de tabla que quedan por debajo del pliegue aparecen con un fundido y un
 * leve ascenso cuando el scroll los acerca; lo que ya está a la vista al cargar NO se toca, así
 * no hay parpadeo ni se duplica con las animaciones de entrada propias de cada página.
 *
 * Diseño defensivo (por eso es un solo hook global y no una clase repartida por 100 pantallas):
 *  - solo oculta lo que está fuera de pantalla y lo revela en cuanto asoma (IntersectionObserver);
 *  - no toca modales, menús flotantes, elementos fixed/sticky ni lo marcado con `data-no-reveal`;
 *  - al terminar quita sus clases (sin transform residual que rompa sticky/fixed de los hijos);
 *  - respeta `prefers-reduced-motion` y no hace nada si el navegador no tiene IntersectionObserver.
 */

/** `data-reveal` marca elementos que no son tarjetas pero deben animarse (p. ej. burbujas del chat). */
const BLOQUES = 'section, .rounded-xl.border, .rounded-2xl.border, .rounded-lg.border.bg-card, [data-reveal]';
const FILAS = 'tbody > tr';
const EXCLUIDOS = '[role="dialog"], [role="menu"], [role="listbox"], [data-radix-popper-content-wrapper], [data-no-reveal], [data-notif-viewport], header, nav';
const RETRASO_MAX_MS = 240;

/** Ancestro con scroll vertical propio más cercano (sin contar el contenedor principal de la página). */
function contenedorConScroll(el: Element, raiz: HTMLElement): HTMLElement | null {
  let actual = el.parentElement;
  while (actual && actual !== raiz) {
    const overflowY = getComputedStyle(actual).overflowY;
    if ((overflowY === 'auto' || overflowY === 'scroll') && actual.scrollHeight > actual.clientHeight + 1) return actual;
    actual = actual.parentElement;
  }
  return null;
}

export function useScrollReveal(contenedor: RefObject<HTMLElement>) {
  useEffect(() => {
    const raiz = contenedor.current;
    if (!raiz || typeof IntersectionObserver === 'undefined') return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

    const ocultos = new Set<Element>();
    /** Elementos de contenedores con scroll propio que ya estuvieron a la vista: no se vuelven a ocultar. */
    const vistos = new WeakSet<Element>();
    const respaldo = new Map<Element, number>();

    const limpiar = (el: Element) => {
      el.classList.remove('sr-hidden', 'sr-ready');
      (el as HTMLElement).style.removeProperty('--sr-delay');
      ocultos.delete(el);
      vistos.add(el); // una vez revelado, no se vuelve a ocultar al salir y entrar de nuevo
      const t = respaldo.get(el);
      if (t) window.clearTimeout(t);
      respaldo.delete(el);
    };

    const observer = new IntersectionObserver(
      (entradas) => {
        const aparecen = entradas.filter((e) => e.isIntersecting && ocultos.has(e.target));
        aparecen.forEach((e, i) => {
          const el = e.target as HTMLElement;
          observer.unobserve(el);
          el.style.setProperty('--sr-delay', `${Math.min(i * 45, RETRASO_MAX_MS)}ms`);
          // Un frame con la clase "lista" ya puesta para que la transición parta del estado oculto.
          el.classList.remove('sr-hidden');
          const fin = () => limpiar(el);
          el.addEventListener('transitionend', fin, { once: true });
          window.setTimeout(fin, 1200);
        });
      },
      { threshold: 0.01 },
    );

    const elegible = (el: Element): boolean => {
      if (ocultos.has(el) || el.closest(EXCLUIDOS)) return false;
      const estilo = getComputedStyle(el);
      if (estilo.position === 'fixed' || estilo.position === 'sticky' || estilo.display === 'none') return false;
      const caja = el.getBoundingClientRect();
      if (caja.width === 0 || caja.height === 0) return false;
      // Fuera de la vista = en el último tramo de la ventana o más abajo; y, si el elemento vive
      // dentro de un contenedor con scroll propio (chat, columnas del tablero, listas del
      // Dashboard), también lo que queda por encima o por debajo de lo visible en ESE contenedor.
      // Lo que ya domina la pantalla al cargar no se anima (cada página tiene su propia entrada).
      const fueraDeVentana = caja.top >= window.innerHeight * 0.8;
      const marco = contenedorConScroll(el, raiz);
      const fueraDelMarco = !!marco && (() => {
        const c = marco.getBoundingClientRect();
        return caja.bottom <= c.top + 4 || caja.top >= c.bottom - c.height * 0.2;
      })();
      if (!fueraDeVentana && !fueraDelMarco) return false;
      const bloquePadre = el.parentElement?.closest(BLOQUES);
      // Dentro de un bloque que ya está oculto, no se anima aparte: se mueve con su contenedor.
      return !(bloquePadre && raiz.contains(bloquePadre) && ocultos.has(bloquePadre));
    };

    const ocultar = (el: Element) => {
      el.classList.add('sr-hidden', 'sr-ready');
      ocultos.add(el);
      observer.observe(el);
    };

    const procesar = (nodo: ParentNode) => {
      const bloques = Array.from(nodo.querySelectorAll(BLOQUES));
      if (nodo instanceof Element && nodo.matches(BLOQUES)) bloques.unshift(nodo);
      bloques.forEach((b) => { if (elegible(b)) ocultar(b); });
      const filas = Array.from(nodo.querySelectorAll(FILAS));
      filas.forEach((f) => { if (elegible(f)) ocultar(f); });
    };

    // Contenedores con scroll propio (chat, columnas, listas): cuando el contenido se acomoda o el
    // scroll se mueve DESPUÉS de montar (p. ej. el chat salta al último mensaje), lo que queda
    // fuera de su marco se «arma»: se oculta mientras está fuera y aparece al asomar.
    const armar = () => {
      raiz.querySelectorAll(`${BLOQUES}, ${FILAS}`).forEach((el) => {
        if (ocultos.has(el) || vistos.has(el) || el.closest(EXCLUIDOS)) return;
        const marco = contenedorConScroll(el, raiz);
        if (!marco) return;
        const estilo = getComputedStyle(el);
        if (estilo.position === 'fixed' || estilo.position === 'sticky' || estilo.display === 'none') return;
        const caja = el.getBoundingClientRect();
        if (caja.width === 0 || caja.height === 0) return;
        const c = marco.getBoundingClientRect();
        const dentro = caja.bottom > c.top + 4 && caja.top < c.bottom - c.height * 0.2;
        if (dentro) { vistos.add(el); return; }
        const bloquePadre = el.parentElement?.closest(BLOQUES);
        if (bloquePadre && raiz.contains(bloquePadre) && ocultos.has(bloquePadre)) return;
        ocultar(el);
      });
    };
    let armarPendiente = 0;
    const programarArmado = (ms: number) => {
      window.clearTimeout(armarPendiente);
      armarPendiente = window.setTimeout(armar, ms);
    };
    const alScroll = () => programarArmado(140);

    let pendiente = false;
    const nuevos = new Set<Node>();
    const alMutar = (mutaciones: MutationRecord[]) => {
      mutaciones.forEach((m) => m.addedNodes.forEach((n) => { if (n.nodeType === 1) nuevos.add(n); }));
      if (pendiente) return;
      pendiente = true;
      requestAnimationFrame(() => {
        pendiente = false;
        const lote = Array.from(nuevos);
        nuevos.clear();
        lote.forEach((n) => { if (raiz.contains(n) && n.isConnected) procesar(n as Element); });
        programarArmado(450);
      });
    };

    const mutObs = new MutationObserver(alMutar);
    mutObs.observe(raiz, { childList: true, subtree: true });
    requestAnimationFrame(() => procesar(raiz));
    raiz.addEventListener('scroll', alScroll, { capture: true, passive: true });
    programarArmado(700);

    return () => {
      mutObs.disconnect();
      raiz.removeEventListener('scroll', alScroll, { capture: true });
      window.clearTimeout(armarPendiente);
      observer.disconnect();
      respaldo.forEach((t) => window.clearTimeout(t));
      Array.from(ocultos).forEach(limpiar);
    };
  }, [contenedor]);
}

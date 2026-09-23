import { useEffect, useRef, useState } from 'react';

const DURACION_MS = 900;
const easeOutExpo = (t: number) => (t === 1 ? 1 : 1 - 2 ** (-10 * t));

function prefiereMenosMovimiento(): boolean {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Interpola un número hacia `objetivo` en cada cambio (al montar arranca en 0; al cambiar un
 * filtro, parte del valor que se estaba mostrando) para que el ojo registre que la cifra se
 * movió. Con `prefers-reduced-motion` devuelve el valor final sin animar.
 */
export function useConteoAnimado(objetivo: number): number {
  const [mostrado, setMostrado] = useState(() => (prefiereMenosMovimiento() ? objetivo : 0));
  const actual = useRef(mostrado);

  useEffect(() => {
    if (prefiereMenosMovimiento() || !Number.isFinite(objetivo)) {
      actual.current = objetivo;
      setMostrado(objetivo);
      return;
    }
    const inicio = actual.current;
    if (inicio === objetivo) return;
    const t0 = performance.now();
    let frame = requestAnimationFrame(function paso(ahora) {
      const t = Math.min(1, (ahora - t0) / DURACION_MS);
      const valor = inicio + (objetivo - inicio) * easeOutExpo(t);
      actual.current = valor;
      setMostrado(valor);
      if (t < 1) frame = requestAnimationFrame(paso);
    });
    return () => cancelAnimationFrame(frame);
  }, [objetivo]);

  return mostrado;
}

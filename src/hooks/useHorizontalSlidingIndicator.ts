import { useEffect, useLayoutEffect, useRef, useState } from 'react';

interface IndicatorStyle {
  left: number;
  width: number;
  opacity: number;
}

/**
 * Indicador que se desliza suavemente (izquierda + ancho) hacia el botón activo de un grupo de
 * pestañas/switch horizontal, en vez de que cada botón cambie su propio fondo de golpe. Mismo
 * patrón de medición que el indicador vertical de la barra lateral (getBoundingClientRect()
 * contra el contenedor del grupo), adaptado a eje horizontal.
 *
 * Uso: el contenedor del grupo necesita `position: relative`; cada botón registra su nodo con
 * `ref={(el) => registerItem(key, el)}`; el indicador se renderiza como un `<span>` absoluto
 * detrás de los botones con `style={{ left: style.left, width: style.width, opacity: style.opacity }}`
 * y una clase `transition-all` para animar el movimiento.
 */
export function useHorizontalSlidingIndicator(
  containerRef: React.RefObject<HTMLElement>,
  activeKey: string | null,
) {
  const itemRefs = useRef<Record<string, HTMLElement | null>>({});
  const [style, setStyle] = useState<IndicatorStyle>({ left: 0, width: 0, opacity: 0 });

  const registerItem = (key: string, el: HTMLElement | null) => {
    itemRefs.current[key] = el;
  };

  // Igual que en la barra lateral: devuelve false cuando no pudo medir (aún no montado, o con
  // ancho 0 en ese instante) para que el llamador reintente en el siguiente frame en vez de
  // dejar el indicador quieto hasta el temporizador de respaldo.
  const measure = () => {
    const container = containerRef.current;
    const activeEl = activeKey ? itemRefs.current[activeKey] : null;
    if (!container || !activeEl) {
      setStyle((s) => (s.opacity === 0 ? s : { ...s, opacity: 0 }));
      return false;
    }
    const containerRect = container.getBoundingClientRect();
    const elRect = activeEl.getBoundingClientRect();
    if (elRect.width === 0) return false;

    const newLeft = elRect.left - containerRect.left;
    const newWidth = elRect.width;
    setStyle((prev) => {
      if (
        Math.abs(prev.left - newLeft) < 0.5 &&
        Math.abs(prev.width - newWidth) < 0.5 &&
        prev.opacity === 1
      ) {
        return prev;
      }
      return { left: newLeft, width: newWidth, opacity: 1 };
    });
    return true;
  };

  // Los efectos llaman siempre a la última `measure` (la que ve la clave activa actual) sin volver a suscribirse en cada render.
  const measureRef = useRef(measure);
  measureRef.current = measure;

  useLayoutEffect(() => {
    const medir = () => measureRef.current();
    let raf: number | null = null;
    if (!medir()) {
      raf = requestAnimationFrame(() => {
        medir();
      });
    }
    const timer = setTimeout(medir, 320);
    return () => {
      if (raf !== null) cancelAnimationFrame(raf);
      clearTimeout(timer);
    };
  }, [activeKey]);

  useEffect(() => {
    const medir = () => measureRef.current();
    window.addEventListener('resize', medir);
    return () => window.removeEventListener('resize', medir);
  }, []);

  return { registerItem, style, measure };
}

// Hooks del indicador deslizante de la barra lateral (medición del ítem activo y geometría final del «pill»).

import { useEffect, useLayoutEffect, useRef, useState } from 'react';

// Indicador que se desliza suavemente hacia el elemento activo, en vez de
// aparecer/desaparecer. Se mide con getBoundingClientRect() contra el
// contenedor relativo de la barra lateral completa, permitiendo que el indicador
// suba o baje fluidamente entre el menú principal y el acordeón de configuración.
//
// Para que no haya pausa al navegar, el destino se "anticipa" (`pendingKey`) en el
// pointerdown del ítem clicado, antes de que el clic dispare la navegación: el render de
// la página nueva bloquea el hilo principal ~100ms y, si el indicador esperara al cambio
// de URL, recién arrancaría al terminar ese render. El movimiento en sí es un `transform`
// (compositor), así que sigue fluido aunque el hilo principal esté ocupado.
function useSlidingIndicator(containerRef: React.RefObject<HTMLDivElement>, activeKey: string | null, deps: unknown[]) {
  const itemRefs = useRef<Record<string, HTMLElement | null>>({});
  const [pendingKey, setPendingKey] = useState<string | null>(null);
  const targetKey = pendingKey ?? activeKey;
  const [style, setStyle] = useState({
    top: 0, height: 0, iconX: 0, iconY: 0, opacity: 0, gutter: 0, clipTop: 0, clipBottom: 0,
  });

  // Devuelve false cuando no pudo medir (target inexistente o con alto 0 en
  // ese instante, típico justo al cambiar de layout) para que el llamador
  // pueda reintentar en el siguiente frame en vez de dejar el indicador
  // quieto hasta el temporizador de respaldo de abajo.
  const measure = () => {
    const container = containerRef.current;
    const activeEl = targetKey ? itemRefs.current[targetKey] : null;
    if (!container || !activeEl) {
      setStyle((s) => (s.opacity === 0 ? s : { ...s, opacity: 0 }));
      return false;
    }
    const containerRect = container.getBoundingClientRect();
    const elRect = activeEl.getBoundingClientRect();
    if (elRect.height === 0) return false;

    const newTop = elRect.top - containerRect.top;
    const newHeight = elRect.height;
    // Centro real del ícono: en modo colapsado el indicador es un cuadrado centrado sobre
    // él. Se usa el ícono (no el botón) porque el botón anima su width/height al colapsar
    // (transition-[width,height,padding] de SidebarMenuButton) y a mitad de esa animación su
    // caja todavía no es la final, mientras que el ícono conserva su posición horizontal.
    const icon = activeEl.querySelector('svg');
    const iconRect = icon ? icon.getBoundingClientRect() : elRect;
    const newIconX = iconRect.left + iconRect.width / 2 - containerRect.left;
    const newIconY = iconRect.top + iconRect.height / 2 - containerRect.top;
    // El indicador se posiciona sobre sidebarContainerRef (todo el panel), pero
    // SidebarContent y SidebarFooter tienen cada uno su propio overflow-y-auto
    // independiente: cuando a alguno le sale la barra de scroll nativa, esta le
    // resta ancho a su clientWidth sin que el contenedor del indicador se
    // entere, y el pill (que llegaba hasta un right fijo) terminaba
    // dibujándose debajo de la barra de scroll. Se mide cuánto ancho le resta
    // la barra de scroll al ancestro scrollable real del ítem activo para
    // descontárselo al indicador (0 si no hay barra visible, p. ej. con
    // scrollbars superpuestos de macOS).
    const scrollableAncestor = activeEl.closest<HTMLElement>('[data-sidebar="content"], [data-sidebar="footer"]');
    const newGutter = scrollableAncestor ? Math.max(0, scrollableAncestor.offsetWidth - scrollableAncestor.clientWidth) : 0;
    // El indicador vive FUERA de SidebarContent/SidebarFooter (en el wrapper que
    // envuelve a ambos), así que el overflow-y-auto de cada uno no lo recorta:
    // si el ítem activo queda desplazado por scroll más allá del propio borde
    // visible de su contenedor (p. ej. scrolleado hacia abajo dentro de
    // SidebarContent, o simplemente aún no revelado), su getBoundingClientRect
    // sigue devolviendo su posición "real" sin recortar, y el indicador se
    // dibuja ahí igual — sobreponiéndose visualmente a Configuración/Cerrar
    // Sesión en el footer (bug real, reportado por el usuario). Se recorta el
    // propio indicador (vía clip-path) a la intersección con el rect visible
    // del contenedor scrollable real, para que desaparezca/se corte igual que
    // el ítem al que representa en vez de invadir la sección de al lado.
    const ancestorRect = scrollableAncestor ? scrollableAncestor.getBoundingClientRect() : null;
    const newClipTop = ancestorRect ? Math.max(0, ancestorRect.top - elRect.top) : 0;
    const newClipBottom = ancestorRect ? Math.max(0, elRect.bottom - ancestorRect.bottom) : 0;
    setStyle((prev) => {
      if (
        Math.abs(prev.top - newTop) < 0.5 &&
        Math.abs(prev.height - newHeight) < 0.5 &&
        Math.abs(prev.iconX - newIconX) < 0.5 &&
        Math.abs(prev.iconY - newIconY) < 0.5 &&
        Math.abs(prev.gutter - newGutter) < 0.5 &&
        Math.abs(prev.clipTop - newClipTop) < 0.5 &&
        Math.abs(prev.clipBottom - newClipBottom) < 0.5 &&
        prev.opacity === 1
      ) {
        return prev;
      }
      return {
        top: newTop, height: newHeight, iconX: newIconX, iconY: newIconY, opacity: 1,
        gutter: newGutter, clipTop: newClipTop, clipBottom: newClipBottom,
      };
    });
    return true;
  };

  useLayoutEffect(() => {
    // Si la medición inicial falla, reintenta en el siguiente frame (~16ms) en
    // vez de esperar el temporizador de respaldo de 320ms — evita la pausa
    // visible antes de que el indicador empiece a moverse.
    let raf: number | null = null;
    if (!measure()) {
      raf = requestAnimationFrame(() => {
        measure();
      });
    }
    // Medición de respaldo al finalizar la transición del panel (200ms), por si
    // el ajuste final queda unos px distinto de la medición inicial.
    const timer = setTimeout(measure, 320);
    return () => {
      if (raf !== null) cancelAnimationFrame(raf);
      clearTimeout(timer);
    };
    // `deps` son disparadores extra que pasa quien llama (ítems visibles, desplegables abiertos…): por eso es un
    // arreglo variable y `measure` (se recrea en cada render) no puede ir en la lista.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetKey, ...deps]);

  useEffect(() => {
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetKey, ...deps]);

  // Al expandir/colapsar, las etiquetas de grupo ("Apartados Generales", "Áreas"...) entran
  // con su propia transición de margen/alto que desplaza a los ítems DESPUÉS de la medición
  // inicial; el respaldo fijo de 320ms no siempre alcanza a verla terminada. Re-medir al
  // final de cualquier transición interna deja el indicador exactamente sobre su ítem. Se
  // ignoran las transiciones del propio indicador para no re-medir en bucle.
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const onTransitionEnd = (e: TransitionEvent) => {
      if (e.target instanceof Element && e.target.closest('[data-sidebar-indicator]')) return;
      measure();
    };
    container.addEventListener('transitionend', onTransitionEnd);
    return () => container.removeEventListener('transitionend', onTransitionEnd);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetKey, ...deps]);

  // Marca el ítem hacia el que viaja el indicador (`data-indicator-target`) y, mientras hay
  // una anticipación en curso, el que está abandonando (`data-indicator-leaving`). Sin esto,
  // entre el clic y el cambio de URL el ítem clicado todavía no es `data-active`: conservaba
  // su fondo gris de hover, que (al estar en z-10) se pintaba ENCIMA del indicador azul que
  // llegaba a él. Las clases que reaccionan a estas marcas viven en `activeBg`.
  useLayoutEffect(() => {
    const target = targetKey ? itemRefs.current[targetKey] : null;
    const leaving = pendingKey && activeKey && pendingKey !== activeKey ? itemRefs.current[activeKey] : null;
    target?.setAttribute('data-indicator-target', 'true');
    leaving?.setAttribute('data-indicator-leaving', 'true');
    return () => {
      target?.removeAttribute('data-indicator-target');
      leaving?.removeAttribute('data-indicator-leaving');
    };
  }, [targetKey, pendingKey, activeKey]);

  // La anticipación termina en cuanto la URL resuelve el ítem activo real (sea el
  // anticipado u otro, p. ej. si la ruta redirige).
  useLayoutEffect(() => {
    setPendingKey(null);
  }, [activeKey]);

  // Respaldo: si el clic nunca llegó a navegar (navegación cancelada o bloqueada), se
  // descarta la anticipación para que el indicador vuelva al ítem activo real.
  useEffect(() => {
    if (!pendingKey) return;
    const timer = setTimeout(() => setPendingKey(null), 1500);
    return () => clearTimeout(timer);
  }, [pendingKey]);

  const keyFromEvent = (target: EventTarget | null) => {
    if (!(target instanceof Element)) return null;
    const link = target.closest('a[href]');
    if (!link) return null;
    const entry = Object.entries(itemRefs.current).find(([, el]) => el === link || (el && el.contains(link)));
    return entry ? entry[0] : null;
  };

  // Clic confirmado tras el pointerdown: si no llega (el usuario arrastró fuera del
  // ítem antes de soltar), se descarta la anticipación en el pointerup.
  const clickConfirmado = useRef(false);
  const esClicSimple = (e: React.MouseEvent) => e.button === 0 && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey;

  const onPointerDown = (e: React.PointerEvent) => {
    // Solo clic principal sin modificadores: ctrl/cmd/shift/clic medio abren otra pestaña
    // o ventana y no navegan aquí.
    if (!esClicSimple(e)) return;
    const key = keyFromEvent(e.target);
    if (!key || key === activeKey) return;
    clickConfirmado.current = false;
    setPendingKey(key);
    window.addEventListener(
      'pointerup',
      () => setTimeout(() => { if (!clickConfirmado.current) setPendingKey(null); }, 0),
      { once: true },
    );
  };

  const onClick = (e: React.MouseEvent) => {
    if (!esClicSimple(e)) return;
    const key = keyFromEvent(e.target);
    if (!key) return;
    clickConfirmado.current = true;
    // Activación por teclado (Enter): no hubo pointerdown que anticipara el destino.
    if (key !== activeKey) setPendingKey(key);
  };

  return { itemRefs, style, measure, onPointerDown, onClick };
}

/** Lado del cuadrado del indicador en modo colapsado (el botón mide 40px: 2px de aire por lado). */
const INDICADOR_COLAPSADO = 36;
/** Margen horizontal del pill en modo expandido. */
const INDICADOR_INSET = 8;

// Envuelve useSlidingIndicator con la geometría final. Colapsado: un cuadrado de 36px
// centrado exactamente sobre el ícono medido (antes se usaban left/right fijos de 10px que
// no coincidían con el ancho real de la barra, 55px, y lo dejaban corrido y rectangular).
// Expandido: pill a todo lo ancho menos el inset y la barra de scroll.
export function useIndicatorGeometry(
  containerRef: React.RefObject<HTMLDivElement>,
  activeKey: string | null,
  collapsed: boolean,
  deps: unknown[]
) {
  const { itemRefs, style, measure, onPointerDown, onClick } = useSlidingIndicator(containerRef, activeKey, deps);
  const hasTarget = style.height > 0;
  const mitad = INDICADOR_COLAPSADO / 2;
  return {
    itemRefs,
    measure,
    onPointerDown,
    onClick,
    x: collapsed && hasTarget ? style.iconX - mitad : INDICADOR_INSET,
    y: collapsed && hasTarget ? style.iconY - mitad : style.top,
    // `calc(100% - …)` en modo expandido: sigue al ancho del panel mientras este anima,
    // sin re-medir en cada frame; el navegador interpola entre este calc y los 36px.
    width: collapsed ? `${INDICADOR_COLAPSADO}px` : `calc(100% - ${INDICADOR_INSET * 2 + style.gutter}px)`,
    height: collapsed ? (hasTarget ? INDICADOR_COLAPSADO : 0) : style.height,
    opacity: style.opacity,
    // En modo colapsado SidebarContent fuerza overflow-hidden (no hay scroll),
    // así que no hace falta recortar el indicador.
    clipTop: collapsed ? 0 : style.clipTop,
    clipBottom: collapsed ? 0 : style.clipBottom,
  };
}

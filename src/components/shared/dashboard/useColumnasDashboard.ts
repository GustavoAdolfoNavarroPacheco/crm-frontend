import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

/**
 * Estado compartido de las columnas de un Dashboard: qué columnas tienen "Mostrar todo" abierto
 * y el alto disponible para ellas (`alturaBase`): el alto visible del contenedor con scroll de
 * MainLayout, menos lo que hay encima de la grilla y el padding inferior (16px). Se mide respecto
 * al CONTENIDO del contenedor (restando su scrollTop), no al viewport, para que no cambie con el
 * scroll, y se congela mientras haya una columna expandida: medirla entonces daría el alto de la
 * página ya crecida (mismo criterio que las columnas de Tareas de Tech Leap).
 */
export function useColumnasDashboard() {
  const [expandidas, setExpandidas] = useState<Set<string>>(new Set());
  const hayExpandida = expandidas.size > 0;
  const alternar = (columna: string) => {
    setExpandidas((prev) => {
      const siguiente = new Set(prev);
      if (siguiente.has(columna)) siguiente.delete(columna);
      else siguiente.add(columna);
      return siguiente;
    });
  };

  const gridRef = useRef<HTMLDivElement>(null);
  const [alturaBase, setAlturaBase] = useState<number | null>(null);
  const medicionCongeladaRef = useRef(false);
  if (hayExpandida) medicionCongeladaRef.current = true;

  const recalcular = useCallback(() => {
    if (medicionCongeladaRef.current) return;
    const grid = gridRef.current;
    const contenedor = grid?.closest<HTMLElement>('.overflow-y-auto');
    if (!grid || !contenedor) return;
    const topEnContenido = grid.getBoundingClientRect().top - contenedor.getBoundingClientRect().top + contenedor.scrollTop;
    setAlturaBase(Math.max(contenedor.clientHeight - topEnContenido - 16, 240));
  }, []);

  useEffect(() => {
    if (hayExpandida) return;
    const timeout = setTimeout(() => {
      medicionCongeladaRef.current = false;
      recalcular();
    }, 320);
    return () => clearTimeout(timeout);
  }, [hayExpandida, recalcular]);

  useLayoutEffect(() => {
    recalcular();
    window.addEventListener('resize', recalcular);
    return () => window.removeEventListener('resize', recalcular);
  }, [recalcular]);

  /** Props de expansión para un `PanelDashboard` identificado por `columna`. */
  const panel = (columna: string) => ({
    expandido: expandidas.has(columna),
    onToggleExpandido: () => alternar(columna),
    alturaBase,
  });

  return { gridRef, panel };
}

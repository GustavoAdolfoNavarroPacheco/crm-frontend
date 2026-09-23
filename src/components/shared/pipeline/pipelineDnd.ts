import { MeasuringStrategy, pointerWithin, rectIntersection, type CollisionDetection, type MeasuringConfiguration } from '@dnd-kit/core';

/**
 * Columna destino = la que está bajo el puntero. La detección por defecto (rectIntersection)
 * elige la columna con más superposición con la tarjeta arrastrada (~260px de ancho), así que
 * una columna contraída de 56px casi nunca "ganaba" frente a sus vecinas y no se podía abrir
 * al pasar por encima. Si el puntero cae en el hueco entre columnas se usa la superposición,
 * como antes.
 */
export const colisionPipeline: CollisionDetection = (args) => {
  const bajoPuntero = pointerWithin(args);
  return bajoPuntero.length > 0 ? bajoPuntero : rectIntersection(args);
};

/**
 * Re-medir las zonas de soltar durante todo el arrastre: una columna contraída se abre al pasar
 * por encima y cambia de ancho (ella y sus vecinas) a mitad del arrastre. Con la medición por
 * defecto (solo al empezar) dnd-kit seguiría usando el ancho de franja y la columna se cerraría
 * y abriría en bucle.
 */
export const medicionPipeline: MeasuringConfiguration = {
  droppable: { strategy: MeasuringStrategy.Always },
};

import { describe, expect, it } from 'vitest';
import { FILAS_MAXIMAS, FILAS_MINIMAS, FILAS_POR_DEFECTO, calcularFilasQueCaben, paginar, primeraFilaDePagina } from './filasQueCaben';

describe('calcularFilasQueCaben', () => {
  const base = { alturaEncabezado: 40, alturaFila: 56 };

  it('cuenta las filas completas que caben después del encabezado', () => {
    expect(calcularFilasQueCaben({ ...base, alturaDisponible: 40 + 56 * 8 })).toBe(8);
    // Una fila a medias no cuenta: dibujarla obligaría a desplazar.
    expect(calcularFilasQueCaben({ ...base, alturaDisponible: 40 + 56 * 8 + 55 })).toBe(8);
    expect(calcularFilasQueCaben({ ...base, alturaDisponible: 40 + 56 * 9 })).toBe(9);
  });

  it('la vista compacta (filas más bajas) mete más filas en el mismo espacio', () => {
    const alturaDisponible = 600;
    const comoda = calcularFilasQueCaben({ alturaDisponible, alturaEncabezado: 40, alturaFila: 56 });
    const compacta = calcularFilasQueCaben({ alturaDisponible, alturaEncabezado: 36, alturaFila: 40 });
    expect(comoda).toBe(10);
    expect(compacta).toBe(14);
    expect(compacta).toBeGreaterThan(comoda);
  });

  it('respeta el mínimo en pantallas muy bajas y el máximo en pantallas enormes', () => {
    expect(calcularFilasQueCaben({ ...base, alturaDisponible: 100 })).toBe(FILAS_MINIMAS);
    expect(calcularFilasQueCaben({ ...base, alturaDisponible: 40 })).toBe(FILAS_MINIMAS);
    expect(calcularFilasQueCaben({ ...base, alturaDisponible: 100000 })).toBe(FILAS_MAXIMAS);
    expect(calcularFilasQueCaben({ ...base, alturaDisponible: 100000, maximo: 20 })).toBe(20);
    expect(calcularFilasQueCaben({ ...base, alturaDisponible: 100, minimo: 5 })).toBe(5);
  });

  it('si no se puede medir, usa las filas por defecto', () => {
    for (const alturaDisponible of [0, -10, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(calcularFilasQueCaben({ ...base, alturaDisponible })).toBe(FILAS_POR_DEFECTO);
    }
    expect(calcularFilasQueCaben({ alturaDisponible: 500, alturaEncabezado: 40, alturaFila: 0 })).toBe(FILAS_POR_DEFECTO);
    expect(calcularFilasQueCaben({ ...base, alturaDisponible: 0, porDefecto: 6 })).toBe(6);
  });
});

describe('paginar', () => {
  it('divide en páginas del tamaño indicado', () => {
    expect(paginar(25, 10, 0)).toEqual({ pagina: 1, totalPaginas: 3, desde: 0, hasta: 10 });
    expect(paginar(25, 10, 10)).toEqual({ pagina: 2, totalPaginas: 3, desde: 10, hasta: 20 });
    expect(paginar(25, 10, 20)).toEqual({ pagina: 3, totalPaginas: 3, desde: 20, hasta: 25 });
  });

  it('una lista vacía tiene una página vacía', () => {
    expect(paginar(0, 10, 0)).toEqual({ pagina: 1, totalPaginas: 1, desde: 0, hasta: 0 });
  });

  it('si la lista se acorta (por un filtro), cae en la última página que exista', () => {
    expect(paginar(12, 10, 40)).toEqual({ pagina: 2, totalPaginas: 2, desde: 10, hasta: 12 });
    expect(paginar(10, 10, 10)).toEqual({ pagina: 1, totalPaginas: 1, desde: 0, hasta: 10 });
  });

  it('al cambiar cuántas filas caben, la fila que se estaba viendo sigue en pantalla', () => {
    // Se miraba la página 3 de 10 filas: empieza en la fila 20.
    const primera = primeraFilaDePagina(3, 10);
    expect(primera).toBe(20);
    for (const filas of [4, 7, 12, 20, 33]) {
      const { desde, hasta } = paginar(100, filas, primera);
      expect(desde).toBeLessThanOrEqual(primera);
      expect(hasta).toBeGreaterThan(primera);
    }
  });

  it('con un tamaño o una posición absurdos no revienta', () => {
    expect(paginar(5, 0, 0).totalPaginas).toBe(5);
    expect(paginar(5, 10, -3).pagina).toBe(1);
    expect(paginar(5, 2.9, 0).totalPaginas).toBe(3);
  });

  it('cada fila pertenece a exactamente una página', () => {
    for (const filas of [3, 5, 8]) {
      const total = 23;
      const vistas = new Set<number>();
      let primeraFila = 0;
      for (let p = 1; p <= paginar(total, filas, 0).totalPaginas; p += 1) {
        const { desde, hasta } = paginar(total, filas, primeraFilaDePagina(p, filas));
        for (let i = desde; i < hasta; i += 1) vistas.add(i);
        primeraFila = hasta;
      }
      expect(vistas.size).toBe(total);
      expect(primeraFila).toBe(total);
    }
  });
});

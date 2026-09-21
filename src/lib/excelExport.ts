// Exportación de Excel con formato real (encabezados con color, texto centrado, bordes, ancho de
// columna automático). El paquete `xlsx` que usa el resto de la app (ver package.json) es la
// edición community de SheetJS: NO soporta estilos de celda en absoluto (la propiedad `s` se
// ignora al escribir el archivo) — por eso todo export hecho con `XLSX.utils.json_to_sheet` se ve
// como una tabla en blanco y negro sin decorar. `xlsx-js-style` es el mismo API (drop-in) con
// soporte de estilos agregado; se usa aquí en vez de reemplazar `xlsx` en toda la app para no
// tocar los demás exports existentes que no pidieron este cambio.
import * as XLSX from 'xlsx-js-style';

export type ExcelAlign = 'left' | 'center' | 'right';
export type ExcelCellValue = string | number;

const BORDE_FINO = { style: 'thin', color: { rgb: 'D1D5DB' } };

const ESTILO_ENCABEZADO = {
  font: { bold: true, color: { rgb: 'FFFFFF' }, sz: 11 },
  fill: { fgColor: { rgb: '2563EB' } },
  alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
  border: { top: BORDE_FINO, bottom: BORDE_FINO, left: BORDE_FINO, right: BORDE_FINO },
};

const ESTILO_TITULO_SECCION = {
  font: { bold: true, sz: 12, color: { rgb: '1E3A8A' } },
};

function estiloDato(align: ExcelAlign) {
  return {
    font: { sz: 11 },
    alignment: { horizontal: align, vertical: 'center' },
    border: { top: BORDE_FINO, bottom: BORDE_FINO, left: BORDE_FINO, right: BORDE_FINO },
  };
}

export interface TablaExcel {
  /** Fila de título ENCIMA del encabezado — solo tiene sentido cuando una misma hoja apila varias
   * tablas (p. ej. "Resumen" de Reportes); se omite para una hoja de una sola tabla. */
  titulo?: string;
  headers: string[];
  rows: ExcelCellValue[][];
  /** Alineación por columna. Si se omite una columna, los números quedan centrados y el texto a
   * la izquierda (mismo criterio que usa ExcelTable en pantalla). */
  aligns?: ExcelAlign[];
}

/** Arma una hoja con una o varias tablas apiladas (separadas por una fila en blanco), cada una
 * con su encabezado en azul de marca + texto blanco centrado, bordes en todas las celdas de datos
 * y ancho de columna calculado a partir del contenido real — así una hoja exportada se ve como
 * una tabla real, no como un volcado de datos crudo. */
export function construirHojaEstilizada(tablas: TablaExcel[]): XLSX.WorkSheet {
  const aoa: ExcelCellValue[][] = [];
  const filasEncabezado: number[] = [];
  const filasTitulo: number[] = [];
  const filasDato: { fila: number; aligns?: ExcelAlign[] }[] = [];
  let colCount = 1;

  tablas.forEach((tabla, i) => {
    if (i > 0) aoa.push([]);
    if (tabla.titulo) {
      aoa.push([tabla.titulo]);
      filasTitulo.push(aoa.length - 1);
    }
    aoa.push(tabla.headers);
    filasEncabezado.push(aoa.length - 1);
    colCount = Math.max(colCount, tabla.headers.length);
    tabla.rows.forEach((fila) => {
      aoa.push(fila);
      filasDato.push({ fila: aoa.length - 1, aligns: tabla.aligns });
      colCount = Math.max(colCount, fila.length);
    });
  });

  const ws = XLSX.utils.aoa_to_sheet(aoa);

  filasTitulo.forEach((fila) => {
    const addr = XLSX.utils.encode_cell({ r: fila, c: 0 });
    if (ws[addr]) ws[addr].s = ESTILO_TITULO_SECCION;
  });

  filasEncabezado.forEach((fila) => {
    aoa[fila].forEach((_, col) => {
      const addr = XLSX.utils.encode_cell({ r: fila, c: col });
      if (ws[addr]) ws[addr].s = ESTILO_ENCABEZADO;
    });
  });

  filasDato.forEach(({ fila, aligns }) => {
    aoa[fila].forEach((valor, col) => {
      const addr = XLSX.utils.encode_cell({ r: fila, c: col });
      if (!ws[addr]) return;
      const align = aligns?.[col] ?? (typeof valor === 'number' ? 'center' : 'left');
      ws[addr].s = estiloDato(align);
    });
  });

  const anchos = Array.from({ length: colCount }, (_, col) => {
    let max = 10;
    aoa.forEach((fila) => {
      const valor = fila[col];
      if (valor !== undefined) max = Math.max(max, String(valor).length + 2);
    });
    return { wch: Math.min(max, 42) };
  });
  ws['!cols'] = anchos;

  return ws;
}

/** Arma el libro a partir de una o más hojas ya construidas (`construirHojaEstilizada`) y
 * dispara la descarga — mismo punto único que ya usaba cada página con `XLSX.writeFile`. */
export function descargarLibroEstilizado(nombreArchivo: string, hojas: { nombre: string; ws: XLSX.WorkSheet }[]): void {
  const wb = XLSX.utils.book_new();
  hojas.forEach(({ nombre, ws }) => XLSX.utils.book_append_sheet(wb, ws, nombre));
  XLSX.writeFile(wb, nombreArchivo);
}

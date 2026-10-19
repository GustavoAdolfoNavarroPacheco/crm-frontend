import { describe, expect, it } from 'vitest';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

/**
 * Guardia del botón «Vista»: toda tabla del CRM deja a la persona elegir sus columnas y la densidad de las filas. Lee el código real y
 * falla si una tabla nueva se agrega sin él, para que no se pierda por olvido. Sirve de inventario: las excepciones están justificadas.
 */
const SRC = join(process.cwd(), 'src');

function archivos(dir: string): string[] {
  return readdirSync(dir).flatMap((nombre) => {
    const ruta = join(dir, nombre);
    if (statSync(ruta).isDirectory()) return archivos(ruta);
    return /\.tsx?$/.test(nombre) && !/\.test\.tsx?$/.test(nombre) ? [ruta] : [];
  });
}

const CODIGO = archivos(SRC).map((ruta) => ({
  ruta,
  rel: relative(SRC, ruta).replace(/\\/g, '/'),
  texto: readFileSync(ruta, 'utf8'),
}));

/** El texto de la etiqueta de apertura de cada uso de `<Etiqueta …>`: hasta el `>` que cierra, ignorando los `>` de dentro de llaves (`=>`). */
function usos(codigo: string, etiqueta: string): string[] {
  const resultado: string[] = [];
  let desde = 0;
  for (;;) {
    const inicio = codigo.indexOf(`<${etiqueta}`, desde);
    if (inicio === -1) return resultado;
    // Debe ser exactamente esa etiqueta (`<ExcelTable …`), no otra que empiece igual.
    if (!/[\s/>]/.test(codigo[inicio + etiqueta.length + 1] ?? '')) {
      desde = inicio + 1;
      continue;
    }
    let profundidad = 0;
    let fin = inicio;
    for (; fin < codigo.length; fin += 1) {
      const c = codigo[fin];
      if (c === '{') profundidad += 1;
      else if (c === '}') profundidad -= 1;
      else if (c === '>' && profundidad === 0) break;
    }
    resultado.push(codigo.slice(inicio, fin + 1));
    desde = fin;
  }
}

/** Tablas que NO llevan el botón «Vista», con la razón. Cada una debe seguir usando la tabla (si no, se quita de aquí). */
const SIN_BOTON_VISTA: Record<string, string> = {
  'features/proyectos/pages/ProyeccionPage.tsx':
    'Proyección ya trae su propio gestor de columnas («Columnas»), hecho para sus meses y su fila de totales (el total suma solo los meses que se ven).',
};

describe('«Vista» en las tablas', () => {
  it('toda tabla (ExcelTable) recibe la vista de la persona, salvo las excepciones justificadas', () => {
    const sinVista = CODIGO.flatMap(({ rel, texto }) =>
      usos(texto, 'ExcelTable').filter((uso) => !/\bvista=/.test(uso) && !SIN_BOTON_VISTA[rel]).map(() => rel),
    );
    expect(sinVista, 'Tablas sin `vista`: agrega usePreferenciasTabla + MenuVistaTabla y pásala a la tabla').toEqual([]);
  });

  it('las tablas de Tech Leap (TablaTechLeap) reciben sus preferencias', () => {
    const sinPreferencias = CODIGO.flatMap(({ rel, texto }) => usos(texto, 'TablaTechLeap').filter((uso) => !/\bpreferencias=/.test(uso)).map(() => rel));
    expect(sinPreferencias).toEqual([]);
  });

  it('las excepciones siguen usando la tabla (si ya no, se quitan de la lista)', () => {
    for (const rel of Object.keys(SIN_BOTON_VISTA)) {
      const ruta = join(SRC, rel);
      expect(existsSync(ruta), rel).toBe(true);
      expect(usos(readFileSync(ruta, 'utf8'), 'ExcelTable').length, rel).toBeGreaterThan(0);
    }
  });

  it('quien pide una vista (usePreferenciasTabla) también pone el botón «Vista»', () => {
    const sinBoton = CODIGO
      .filter(({ rel, texto }) => rel !== 'hooks/usePreferenciasTabla.ts' && /usePreferenciasTabla\(/.test(texto) && !/<MenuVistaTabla|<BarraUsuarios/.test(texto))
      .map(({ rel }) => rel);
    expect(sinBoton).toEqual([]);
  });

  it('cada tabla guarda su vista con una clave «<área>:tabla:<nombre>» y no hay dos iguales', () => {
    const claves = CODIGO.flatMap(({ rel, texto }) =>
      [...texto.matchAll(/usePreferenciasTabla\(\s*'([^']+)'/g)].map((m) => ({ clave: m[1], rel })),
    );
    expect(claves.length).toBeGreaterThan(15);
    for (const { clave, rel } of claves) expect(clave, rel).toMatch(/^[a-z-]+:tabla:[a-z0-9-]+$/);
    const repetidas = claves.map((c) => c.clave).filter((c, i, todas) => todas.indexOf(c) !== i);
    expect(repetidas).toEqual([]);
  });

  it('la detección de usos entiende las flechas y las llaves dentro de las propiedades', () => {
    const ejemplo = '<ExcelTable data={filas} onDelete={(f) => borrar(f)} vista={vista} /> <ExcelTableOtra x={1} /> <ExcelTable data={d} columns={c} />';
    const encontrados = usos(ejemplo, 'ExcelTable');
    expect(encontrados).toHaveLength(2);
    expect(encontrados[0]).toContain('vista={vista}');
    expect(encontrados[1]).not.toContain('vista');
  });
});

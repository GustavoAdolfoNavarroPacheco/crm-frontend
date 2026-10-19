import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

/**
 * Guardia del sistema de diseño: las etiquetas de texto (estados, tipos, «Actual», «Registrado»…) son RECTANGULARES, con esquinas suaves
 * (`rounded-md`), no píldoras. Un `rounded-full` junto a un relleno horizontal y un tamaño de texto es una píldora: falla esta prueba. Hay
 * dos excepciones legítimas, y solo esas: los contadores numéricos (círculos con un número, que llevan `tabular-nums` o `min-w-`) y los
 * controles que no son etiquetas (botones y chips seleccionables), listados abajo con su motivo.
 * Los círculos que no llevan texto con relleno (avatares, puntos, barras de progreso, halos) no se ven afectados: no tienen `px-`.
 */
const EXCEPCIONES: { archivo: string; contiene: string; motivo: string }[] = [
  { archivo: 'components/notifications/ToastViewport.tsx', contiene: 'pointer-events-auto mb-2', motivo: 'Botón «ver más avisos» del aviso emergente, no una etiqueta.' },
  { archivo: 'components/shared/guia/GuiaRecorrido.tsx', contiene: 'h-8 gap-1.5 rounded-full', motivo: 'Botón de la guía, no una etiqueta.' },
  { archivo: 'components/shared/pipeline/PipelineKanban.tsx', contiene: 'flex h-5 items-center justify-center rounded-full', motivo: 'Contador circular de tarjetas por columna.' },
  { archivo: 'features/ia-academy/components/crm/DetalleOportunidadDialog.tsx', contiene: 'rounded-full bg-muted px-1.5 py-0.2', motivo: 'Contador circular de la lista de notas.' },
  { archivo: 'features/tech-leap/components/tareas/TableroTareas.tsx', contiene: 'flex h-5 items-center justify-center rounded-full', motivo: 'Contador circular de tareas por columna.' },
];

const SRC = join(process.cwd(), 'src');
const PILDORA = /rounded-full/;
const RELLENO_HORIZONTAL = /\bpx-(?:1|1\.5|2|2\.5|3)\b/;
const TEXTO = /\btext-(?:xs|sm|\[\d+px\])|\bfont-(?:medium|semibold|bold)\b/;
// Un contador numérico: ancho mínimo o cifras tabulares.
const CONTADOR = /\bmin-w-|\btabular-nums\b/;

function fuentes(dir: string, acumulado: string[] = []): string[] {
  for (const nombre of readdirSync(dir)) {
    const ruta = join(dir, nombre);
    if (statSync(ruta).isDirectory()) fuentes(ruta, acumulado);
    else if (/\.(ts|tsx)$/.test(nombre) && !/\.test\./.test(nombre)) acumulado.push(ruta);
  }
  return acumulado;
}

/** Líneas que son una píldora de texto (`rounded-full` + relleno horizontal + texto), sin contar contadores. */
export function lineasPildora(texto: string): number[] {
  const lineas: number[] = [];
  texto.split(/\r?\n/).forEach((linea, i) => {
    if (PILDORA.test(linea) && RELLENO_HORIZONTAL.test(linea) && TEXTO.test(linea) && !CONTADOR.test(linea)) lineas.push(i + 1);
  });
  return lineas;
}

describe('etiquetas rectangulares (sin píldoras)', () => {
  const pildoras = fuentes(SRC).flatMap((archivo) => {
    const ruta = relative(SRC, archivo).split(sep).join('/');
    const lineas = readFileSync(archivo, 'utf-8').split(/\r?\n/);
    return lineasPildora(lineas.join('\n'))
      .filter((n) => !EXCEPCIONES.some((e) => e.archivo === ruta && lineas[n - 1].includes(e.contiene)))
      .map((n) => `${ruta}:${n}`);
  });

  it('ninguna etiqueta de texto usa esquinas totalmente redondeadas', () => {
    expect(pildoras).toEqual([]);
  });

  it('el Badge compartido es rectangular', () => {
    const badge = readFileSync(join(SRC, 'components', 'ui', 'badge.tsx'), 'utf-8');
    expect(badge).toContain('rounded-md');
    expect(badge).not.toContain('rounded-full');
  });

  it('las excepciones siguen existiendo (si una ya no hace falta, se quita de la lista)', () => {
    const vigentes = EXCEPCIONES.filter((e) => readFileSync(join(SRC, e.archivo), 'utf-8').split(/\r?\n/).some((l) => l.includes(e.contiene) && PILDORA.test(l)));
    expect(vigentes.map((e) => e.archivo)).toEqual(EXCEPCIONES.map((e) => e.archivo));
  });

  it('el detector reconoce una píldora y deja pasar un contador y un círculo sin texto', () => {
    expect(lineasPildora('<span className="inline-flex rounded-full border px-2 py-0.5 text-xs font-semibold">')).toEqual([1]);
    expect(lineasPildora('<span className="flex h-5 min-w-5 rounded-full px-1.5 text-xs">')).toEqual([]);
    expect(lineasPildora('<span className="rounded-full px-1.5 text-xs tabular-nums">')).toEqual([]);
    expect(lineasPildora('<span className="h-2 w-2 rounded-full bg-primary">')).toEqual([]);
    expect(lineasPildora('<span className="rounded-md border px-2 py-0.5 text-xs">')).toEqual([]);
  });
});

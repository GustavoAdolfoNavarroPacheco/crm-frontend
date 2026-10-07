import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Tailwind 4 dejó de poner `cursor: pointer` a los botones (Tailwind 3 sí lo hacía): al migrar, casi todos los botones
 * perdieron la mano. La regla global vive en `index.css` (capa base) y los ítems de menús/selectores no deben traer
 * `cursor-default` (clase de shadcn que gana sobre la regla base).
 */
const RAIZ = process.cwd();
const css = readFileSync(join(RAIZ, 'src', 'index.css'), 'utf-8');

/** Bloque `@layer base { … }` que contiene la regla de cursor. */
const bloque = css.slice(css.indexOf('Cursor de mano en todo lo interactuable'));
const reglaPointer = bloque.slice(bloque.indexOf('@layer base'), bloque.indexOf('cursor: pointer;'));

describe('cursor de mano en lo interactuable', () => {
  it.each([
    'button:not(:disabled)',
    "[role='switch']",
    "[role='checkbox']",
    "[role='tab']",
    "[role='option']",
    "[role='menuitem']",
    'a[href]',
    'select:not(:disabled)',
    "input:is([type='checkbox']",
  ])('la regla global cubre %s', (selector) => {
    expect(reglaPointer).toContain(selector);
  });

  it('las cajas de texto NO reciben la mano (ni siquiera la de búsqueda de cmdk, que lleva role="combobox")', () => {
    expect(reglaPointer).not.toContain("[role='combobox']");
    expect(reglaPointer).not.toMatch(/\binput:not|textarea/);
  });

  it('lo deshabilitado de Radix conserva la flecha', () => {
    expect(bloque).toMatch(/\[data-disabled\][\s\S]*cursor: default/);
  });

  it('ningún ítem de menú, selector o comando trae `cursor-default` (solo los botones de scroll del Select, que no son clicables)', () => {
    const dir = join(RAIZ, 'src', 'components', 'ui');
    const encontrados: string[] = [];
    for (const archivo of readdirSync(dir).filter((f) => f.endsWith('.tsx'))) {
      readFileSync(join(dir, archivo), 'utf-8').split('\n').forEach((linea, i) => {
        if (linea.includes('cursor-default') && !linea.includes('justify-center py-1')) encontrados.push(`${archivo}:${i + 1}`);
      });
    }
    expect(encontrados).toEqual([]);
  });
});

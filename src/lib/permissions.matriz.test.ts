import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  ALL_ROLES,
  MODULE_KEYS,
  ROLE_LABELS,
  canAccessModule,
  type ModuleKey,
  type RoleSlug,
} from './permissions';
import { MODULOS_DOCUMENTADOS } from './modulosDocumentados';

/**
 * L7: UN solo lugar que dice qué rol ve qué módulo. La fuente de verdad es `canAccessModule`; el documento
 * `wiki/09-acceso-por-rol.md` se GENERA a partir de ella y esta prueba falla si el documento se desactualiza.
 * Para regenerarlo tras cambiar permisos: `ACTUALIZAR_MATRIZ=1 npx vitest run src/lib/permissions.matriz.test.ts`.
 */
const INICIO = '<!-- MATRIZ:INICIO (generada por src/lib/permissions.matriz.test.ts; no editar a mano) -->';
const FIN = '<!-- MATRIZ:FIN -->';
const RUTA_WIKI = join(process.cwd(), '..', '..', 'wiki', '09-acceso-por-rol.md');

function celda(rol: RoleSlug, modulo: ModuleKey): string {
  return canAccessModule([rol], modulo) ? '✓' : '—';
}

function generarMatriz(): string {
  const encabezado = ['Módulo', ...ALL_ROLES.map((r) => ROLE_LABELS[r])];
  const filas: string[] = [`| ${encabezado.join(' | ')} |`, `| ${encabezado.map((_, i) => (i === 0 ? ':---' : ':---:')).join(' | ')} |`];
  let areaActual = '';
  // En el orden de MODULOS_DOCUMENTADOS (agrupado por área), no en el de MODULE_KEYS.
  for (const modulo of Object.keys(MODULOS_DOCUMENTADOS) as ModuleKey[]) {
    const { area, nombre } = MODULOS_DOCUMENTADOS[modulo];
    if (area !== areaActual) {
      areaActual = area;
      filas.push(`| **${area}** | ${ALL_ROLES.map(() => '').join(' | ')} |`);
    }
    filas.push(`| ${nombre} (\`${modulo}\`) | ${ALL_ROLES.map((r) => celda(r, modulo)).join(' | ')} |`);
  }
  return filas.join('\n');
}

describe('acceso por rol (L7)', () => {
  beforeEach(() => { vi.stubEnv('DEV', false); });
  afterEach(() => { vi.unstubAllEnvs(); });

  it('cada módulo de MODULE_KEYS está documentado (y no sobra ninguno)', () => {
    expect(Object.keys(MODULOS_DOCUMENTADOS).sort()).toEqual([...MODULE_KEYS].sort());
    expect(new Set(MODULE_KEYS).size).toBe(MODULE_KEYS.length);
  });

  it('quien no tiene ningún rol no accede a ningún módulo', () => {
    for (const modulo of MODULE_KEYS) expect(canAccessModule([], modulo)).toBe(false);
  });

  it('Dirección solo la ven DEV, CEO y Coordinador de Operaciones', () => {
    expect(canAccessModule(['dev'], 'dashboard-direccion')).toBe(true);
    expect(canAccessModule(['ceo'], 'dashboard-direccion')).toBe(true);
    expect(canAccessModule(['coordinador-operaciones'], 'dashboard-direccion')).toBe(true);
    expect(canAccessModule(['dev', 'fullservice'], 'dashboard-direccion')).toBe(true);
    expect(canAccessModule(['fullservice'], 'dashboard-direccion')).toBe(false);
    expect(canAccessModule(['ia-academy'], 'dashboard-direccion')).toBe(false);
    expect(canAccessModule(['tech-leap'], 'dashboard-direccion')).toBe(false);
    expect(canAccessModule(['hubux'], 'dashboard-direccion')).toBe(false);
    expect(canAccessModule(['red-campus'], 'dashboard-direccion')).toBe(false);
  });

  it.skipIf(!existsSync(RUTA_WIKI))('wiki/09-acceso-por-rol.md coincide con lo que realmente permite canAccessModule', () => {
    const doc = readFileSync(RUTA_WIKI, 'utf-8').replace(/\r\n/g, '\n');
    const a = doc.indexOf(INICIO);
    const b = doc.indexOf(FIN);
    expect(a, 'faltan las marcas MATRIZ en el documento').toBeGreaterThanOrEqual(0);
    expect(b).toBeGreaterThan(a);

    const esperado = `${INICIO}\n${generarMatriz()}\n${FIN}`;
    if (process.env.ACTUALIZAR_MATRIZ === '1') {
      const nuevo = doc.slice(0, a) + esperado + doc.slice(b + FIN.length);
      writeFileSync(RUTA_WIKI, nuevo.replace(/\n/g, '\r\n'), 'utf-8');
      return;
    }
    expect(doc.slice(a, b + FIN.length), 'La matriz del documento está desactualizada: ACTUALIZAR_MATRIZ=1 npx vitest run src/lib/permissions.matriz.test.ts').toBe(esperado);
  });
});

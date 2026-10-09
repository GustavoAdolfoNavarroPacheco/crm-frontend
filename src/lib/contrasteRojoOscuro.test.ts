import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Guardia del rojo como TEXTO en el tema oscuro neutro. El rojo de acción (`--destructive`) es el relleno de los botones con texto blanco y
 * como texto sobre el fondo oscuro rinde 3,7:1; `text-destructive` usa `--destructive-texto`, que debe superar 4,5:1 sobre las superficies.
 * Lee la paleta REAL de `src/index.css` (no una copia).
 */
const CSS = readFileSync(join(process.cwd(), 'src', 'index.css'), 'utf8');

function propiedades(bloque: string): Map<string, string> {
  const sinComentarios = bloque.replace(/\/\*[\s\S]*?\*\//g, '');
  const mapa = new Map<string, string>();
  for (const m of sinComentarios.matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/gi)) mapa.set(m[1], m[2].trim());
  return mapa;
}

function bloque(selector: RegExp): Map<string, string> {
  const m = CSS.match(selector);
  if (!m) throw new Error(`No se encontró el bloque ${selector}`);
  return propiedades(m[1]);
}

const OSCURO = bloque(/:root\[data-theme="dark"\],\s*\.dark\s*\{([^}]*)\}/);
const COBALTO = bloque(/:root\[data-theme="dark"\]\[data-paleta="cobalto"\],\s*\.vista-previa-cobalto\s*\{([^}]*)\}/);

type RGB = [number, number, number];

function hslARgb(token: string): RGB {
  const m = token.match(/^(\d+(?:\.\d+)?)\s+(\d+(?:\.\d+)?)%\s+(\d+(?:\.\d+)?)%$/);
  if (!m) throw new Error(`No es un HSL "H S% L%": ${token}`);
  const h = Number(m[1]);
  const s = Number(m[2]) / 100;
  const l = Number(m[3]) / 100;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    return l - a * Math.max(-1, Math.min(k - 3, Math.min(9 - k, 1)));
  };
  return [f(0), f(8), f(4)].map((v) => Math.round(v * 255)) as RGB;
}

const luminancia = ([r, g, b]: RGB) => {
  const [R, G, B] = [r, g, b].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * R + 0.7152 * G + 0.0722 * B;
};

function contraste(mapa: Map<string, string>, a: string, b: string): number {
  const [claro, oscuro] = [luminancia(hslARgb(mapa.get(`--${a}`)!)), luminancia(hslARgb(mapa.get(`--${b}`)!))].sort((x, y) => y - x);
  return (claro + 0.05) / (oscuro + 0.05);
}

const SUPERFICIES = ['background', 'card', 'popover', 'muted', 'secondary', 'sidebar-background'];

describe('rojo como texto en el tema oscuro neutro', () => {
  it('el rojo de acción NO sirve como texto sobre el fondo oscuro (por eso existe --destructive-texto)', () => {
    expect(contraste(OSCURO, 'destructive', 'background')).toBeLessThan(4.5);
  });

  it('--destructive-texto supera 4,5:1 sobre cada superficie oscura', () => {
    for (const superficie of SUPERFICIES) {
      expect(contraste(OSCURO, 'destructive-texto', superficie), `destructive-texto sobre ${superficie}`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('Cobalto define el mismo token (su rojo ya se lee como texto) y también supera 4,5:1', () => {
    expect(COBALTO.has('--destructive-texto')).toBe(true);
    // Las superficies de lectura de Cobalto (las mismas que vigila contrasteCobalto.test.ts para el rojo y el azul de marca).
    for (const superficie of ['background', 'card', 'popover', 'sidebar-background']) {
      expect(contraste(COBALTO, 'destructive-texto', superficie), `destructive-texto sobre ${superficie} (Cobalto)`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('`text-destructive` lo usa solo en el oscuro neutro, con una regla sin capa (si estuviera en una capa, perdería contra Tailwind)', () => {
    const regla = CSS.match(/(^|\n)(:root\[data-theme="dark"\]:not\(\[data-paleta="cobalto"\]\) \.text-destructive)\s*\{\s*color:\s*hsl\(var\(--destructive-texto\)\);\s*\}/);
    expect(regla, 'falta la regla de .text-destructive para el tema oscuro neutro').not.toBeNull();
    // Sin capa: ninguna llave de `@layer` queda abierta cuando empieza la regla (cada `@layer … {` se marca y se lleva la cuenta de llaves).
    const antes = CSS.slice(0, regla!.index! + 1).replace(/\/\*[\s\S]*?\*\//g, '').replace(/@layer[^{;]*\{/g, '\u0001');
    const abiertas: boolean[] = [];
    for (const ch of antes) {
      if (ch === '\u0001') abiertas.push(true);
      else if (ch === '{') abiertas.push(false);
      else if (ch === '}') abiertas.pop();
    }
    expect(abiertas.some(Boolean), 'la regla está dentro de un @layer').toBe(false);
  });
});

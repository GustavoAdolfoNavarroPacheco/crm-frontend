import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Guardia de contraste del tema Cobalto. Lee la paleta REAL de `src/index.css` (no una copia), calcula las razones de contraste
 * WCAG 2.x y falla si un valor se rompe: 4,5:1 para texto, 3:1 para íconos, gráficas y el borde de los campos.
 * También exige que Cobalto defina TODOS los tokens del tema oscuro, para que ninguno herede por olvido un gris neutro.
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

function hexARgb(token: string): RGB {
  const m = token.match(/^#([0-9a-f]{6})$/i);
  if (!m) throw new Error(`No es un hex de 6 dígitos: ${token}`);
  return [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16)) as RGB;
}

const color = (nombre: string): RGB => {
  const valor = COBALTO.get(`--${nombre}`);
  if (!valor) throw new Error(`Cobalto no define --${nombre}`);
  return valor.startsWith('#') ? hexARgb(valor) : hslARgb(valor);
};

const luminancia = ([r, g, b]: RGB) => {
  const [R, G, B] = [r, g, b].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * R + 0.7152 * G + 0.0722 * B;
};

/** Razón de contraste WCAG entre dos tokens. */
function contraste(a: string, b: string): number {
  const [claro, oscuro] = [luminancia(color(a)), luminancia(color(b))].sort((x, y) => y - x);
  return (claro + 0.05) / (oscuro + 0.05);
}

const SUPERFICIES = ['background', 'card', 'popover', 'muted', 'secondary', 'accent', 'sidebar-background'];

describe('tema Cobalto — contraste (WCAG)', () => {
  it('define todos los tokens que define el tema oscuro: ninguno hereda un gris neutro por olvido', () => {
    const faltan = [...OSCURO.keys()].filter((token) => !COBALTO.has(token));
    expect(faltan).toEqual([]);
  });

  it('todos sus colores HSL están bien formados', () => {
    for (const [token, valor] of COBALTO) {
      if (token.startsWith('--color-') || valor.startsWith('#') || valor.includes('rgba') || /^\d+px|^0 /.test(valor)) continue;
      if (/^\d/.test(valor) && valor.includes('%')) expect(() => hslARgb(valor), token).not.toThrow();
    }
  });

  it('el texto principal y el secundario superan 4,5:1 sobre cada superficie', () => {
    for (const superficie of SUPERFICIES) {
      expect(contraste('foreground', superficie), `foreground sobre ${superficie}`).toBeGreaterThanOrEqual(4.5);
      expect(contraste('muted-foreground', superficie), `muted-foreground sobre ${superficie}`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('cada par «superficie + su texto» supera 4,5:1', () => {
    const pares: Array<[string, string]> = [
      ['card-foreground', 'card'], ['popover-foreground', 'popover'], ['secondary-foreground', 'secondary'],
      ['accent-foreground', 'accent'], ['sidebar-foreground', 'sidebar-background'], ['sidebar-accent-foreground', 'sidebar-accent'],
      ['text-main', 'bg-main'], ['text-secondary', 'bg-main'], ['text-secondary', 'dark-surf-2'],
    ];
    for (const [texto, fondo] of pares) expect(contraste(texto, fondo), `${texto} sobre ${fondo}`).toBeGreaterThanOrEqual(4.5);
  });

  it('el azul de marca y el rojo, usados como texto o enlace, superan 4,5:1 sobre las superficies de lectura', () => {
    for (const superficie of ['background', 'card', 'popover', 'sidebar-background']) {
      expect(contraste('primary', superficie), `primary sobre ${superficie}`).toBeGreaterThanOrEqual(4.5);
      expect(contraste('destructive', superficie), `destructive sobre ${superficie}`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('el «azul de Campuslands» de la interfaz es BLANCO con texto azul marino: botones y encabezados de tabla se leen con 17:1', () => {
    expect(color('primary')).toEqual([255, 255, 255]);
    expect(contraste('primary-foreground', 'primary')).toBeGreaterThanOrEqual(7);
  });

  it('el texto sobre el rojo de acción (botones y burbuja de notificaciones) es azul marino y supera 4,5:1', () => {
    expect(contraste('destructive-foreground', 'destructive')).toBeGreaterThanOrEqual(4.5);
  });

  it('la burbuja de notificaciones («99+») lleva texto BLANCO sobre un rojo profundo y supera 4,5:1', () => {
    const blanco: RGB = [255, 255, 255];
    const [claro, oscuro] = [luminancia(blanco), luminancia(color('destructive-insignia'))].sort((x, y) => y - x);
    expect((claro + 0.05) / (oscuro + 0.05)).toBeGreaterThanOrEqual(4.5);
  });

  it('el azul de los acentos de cifras: como texto supera 4,5:1 sobre la tarjeta y con texto blanco encima supera 3:1', () => {
    // Un solo color no puede dar 4,5:1 como texto sobre el fondo oscuro Y como fondo de texto blanco: este equilibra ambos usos.
    expect(contraste('module', 'card'), 'módulo como texto sobre tarjeta').toBeGreaterThanOrEqual(4.5);
    expect(color('module-foreground')).toEqual([255, 255, 255]);
    expect(contraste('module-foreground', 'module')).toBeGreaterThanOrEqual(3);
  });

  it('íconos y logos van en blanco: íconos de la barra lateral y texto del ítem activo se leen', () => {
    expect(color('sidebar-primary')).toEqual([255, 255, 255]);
    expect(contraste('sidebar-primary', 'sidebar-background')).toBeGreaterThanOrEqual(7);
    // Ítem activo: píldora blanca con texto e ícono en azul marino.
    expect(contraste('sidebar-primary-foreground', 'sidebar-primary')).toBeGreaterThanOrEqual(7);
    // Las etiquetas de grupo usan el mismo token: también van en blanco.
  });

  it('el borde de los campos y las series de las gráficas superan 3:1 sobre tarjeta y fondo', () => {
    for (const superficie of ['card', 'background']) {
      expect(contraste('input', superficie), `input sobre ${superficie}`).toBeGreaterThanOrEqual(3);
      for (const serie of ['chart-1', 'chart-otros', 'chart-bien', 'chart-atencion', 'chart-critico']) {
        expect(contraste(serie, superficie), `${serie} sobre ${superficie}`).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it('las superficies se distinguen entre sí (fondo < barra < tarjeta < popover), como en el tema oscuro', () => {
    const l = (n: string) => luminancia(color(n));
    expect(l('background')).toBeLessThan(l('sidebar-background'));
    expect(l('sidebar-background')).toBeLessThan(l('card'));
    expect(l('card')).toBeLessThan(l('popover'));
  });

  it('realmente es azulado: el matiz de las superficies está en la zona azul (210°–240°)', () => {
    for (const superficie of ['background', 'card', 'popover', 'sidebar-background', 'muted']) {
      const hue = Number(COBALTO.get(`--${superficie}`)!.split(' ')[0]);
      expect(hue, superficie).toBeGreaterThanOrEqual(210);
      expect(hue, superficie).toBeLessThanOrEqual(240);
    }
  });
});

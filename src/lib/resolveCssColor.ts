/** Lee un token de color HSL de index.css (formato "H S% L%", como --primary) y lo separa en sus
 * tres componentes numéricos — para efectos decorativos (canvas/WebGL) que necesitan un string
 * hex literal y no pueden usar `hsl(var(--primary))` directamente, pero sí deben seguir el color
 * de marca vigente en vez de un valor hardcodeado. */
export function parseHslVar(varName: string): { h: number; s: number; l: number } | null {
  try {
    const raw = getComputedStyle(document.documentElement).getPropertyValue(varName).trim();
    const parts = raw.split(/\s+/);
    const h = parseFloat(parts[0]);
    const s = parseFloat(parts[1]) / 100;
    const l = parseFloat(parts[2]) / 100;
    if ([h, s, l].some((n) => Number.isNaN(n))) return null;
    return { h, s, l };
  } catch {
    return null;
  }
}

export function hslToHex(h: number, s: number, l: number): string {
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1));
  const toHex = (x: number) => Math.round(255 * x).toString(16).padStart(2, '0');
  return `#${toHex(f(0))}${toHex(f(8))}${toHex(f(4))}`;
}

/** Combina las dos funciones de arriba: hex directo de un token HSL, con fallback si no se pudo
 * leer la variable (SSR, navegador sin soporte, etc.). */
export function resolveCssVarAsHex(varName: string, fallbackHex: string): string {
  const parsed = parseHslVar(varName);
  return parsed ? hslToHex(parsed.h, parsed.s, parsed.l) : fallbackHex;
}

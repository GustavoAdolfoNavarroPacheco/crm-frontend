import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { SeguimientoStepper } from './SeguimientoStepper';
import { PASOS_STEPPER, colorPaso, colorTextoSobrePaso, tokenTextoSobrePaso } from '../data/seguimientoStepperData';

const CSS = readFileSync(join(process.cwd(), 'src', 'index.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

/** Valor de un token de `index.css`; exige que esté definido una sola vez (si no, no se sabe cuál es el que vale). */
function token(nombre: string): string {
  const definiciones = [...CSS.matchAll(new RegExp(`--${nombre}\\s*:\\s*([^;]+);`, 'g'))];
  if (definiciones.length !== 1) throw new Error(`--${nombre} está definido ${definiciones.length} veces en index.css`);
  return definiciones[0][1].trim();
}

type RGB = [number, number, number];

function hslARgb(valor: string): RGB {
  const m = valor.match(/^(\d+(?:\.\d+)?)\s+(\d+(?:\.\d+)?)%\s+(\d+(?:\.\d+)?)%$/);
  if (!m) throw new Error(`No es un HSL "H S% L%": ${valor}`);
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

function contraste(a: string, b: string): number {
  const [claro, oscuro] = [luminancia(hslARgb(a)), luminancia(hslARgb(b))].sort((x, y) => y - x);
  return (claro + 0.05) / (oscuro + 0.05);
}

describe('SeguimientoStepper — colores', () => {
  it('el número y el visto se leen sobre el relleno de cada paso (4,5:1), en la paleta real de index.css', () => {
    for (const paso of PASOS_STEPPER) {
      const relleno = token(`paso-${paso}`);
      const texto = token(tokenTextoSobrePaso(paso));
      expect(contraste(texto, relleno), `${tokenTextoSobrePaso(paso)} sobre paso-${paso}`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('el texto sobre el relleno y el relleno se resuelven con tokens (nada de colores fijos)', () => {
    for (const paso of PASOS_STEPPER) {
      expect(colorPaso(paso)).toBe(`hsl(var(--paso-${paso}))`);
      expect(colorTextoSobrePaso(paso)).toMatch(/^hsl\(var\(--paso-texto-(oscuro|claro)\)\)$/);
    }
  });
});

describe('SeguimientoStepper — lectura', () => {
  it('tiene seis pasos: «Sin Contacto» y las cinco etapas, cada uno con su nombre accesible', () => {
    render(<SeguimientoStepper currentIndex={1} onSelect={() => {}} />);
    const botones = screen.getAllByRole('button');
    expect(botones).toHaveLength(6);
    expect(screen.getByRole('button', { name: /Etapa "Sin Contacto", completada/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Etapa "Conexión", completada/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Etapa "1er Mensaje", actual/ })).toHaveAttribute('aria-current', 'step');
    expect(screen.getByRole('button', { name: /Etapa "Cotizado", pendiente/ })).not.toHaveAttribute('aria-current');
  });

  it('la etapa actual va en el texto normal y las demás en el atenuado, sin opacidad (así se leen)', () => {
    const { container } = render(<SeguimientoStepper currentIndex={1} onSelect={() => {}} />);
    expect(screen.getByText('1er Mensaje').className).toContain('text-foreground');
    const completada = screen.getByText('Conexión');
    expect(completada.className).toContain('text-muted-foreground');
    expect(completada.className).toContain('line-through');
    const pendiente = screen.getByText('Cotizado');
    expect(pendiente.className).toContain('text-muted-foreground');
    expect(pendiente.className).not.toContain('line-through');
    // Atenuar con opacidad le quitaba contraste al texto: no debe volver.
    expect(container.innerHTML).not.toMatch(/(^|[\s"'])opacity-\d/);
  });

  it('con «Sin Contacto» como etapa actual, su etiqueta va en el texto normal y los números pendientes en el atenuado', () => {
    render(<SeguimientoStepper currentIndex={-1} onSelect={() => {}} />);
    expect(screen.getByText('Sin Contacto').className).toContain('text-foreground');
    // El número del paso 1 está pendiente: sin relleno, en el color atenuado del tema (no en el tinte azul claro, que no se leía).
    expect(screen.getByText('1').className).toContain('text-muted-foreground');
    expect(screen.getByText('5').className).toContain('text-muted-foreground');
  });

  it('el número del paso actual (con relleno) no usa el color atenuado: su color lo da el relleno', () => {
    render(<SeguimientoStepper currentIndex={2} onSelect={() => {}} />);
    // (El color en sí va en línea con var(--paso-texto-…), que jsdom no conserva: se comprueba en el navegador.)
    expect(screen.getByText('3').className).not.toContain('text-muted-foreground');
  });

  it('elegir una etapa avisa con su índice (-1 es «Sin Contacto»)', () => {
    const onSelect = vi.fn();
    render(<SeguimientoStepper currentIndex={1} onSelect={onSelect} />);
    fireEvent.click(screen.getByRole('button', { name: /Etapa "Sin Contacto"/ }));
    fireEvent.click(screen.getByRole('button', { name: /Etapa "Reunión"/ }));
    expect(onSelect.mock.calls).toEqual([[-1], [3]]);
  });
});

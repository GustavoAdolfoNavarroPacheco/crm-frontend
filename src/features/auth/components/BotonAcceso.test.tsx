import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { BotonAcceso } from './BotonAcceso';

const dibujar = (extra: Partial<React.ComponentProps<typeof BotonAcceso>> = {}) =>
  render(
    <BotonAcceso
      icono={<span data-testid="icono" />}
      etiqueta="Continuar con Proveedor"
      etiquetaCargando="Conectando con Proveedor…"
      cargando={false}
      deshabilitado={false}
      onClick={() => {}}
      {...extra}
    />,
  );

describe('BotonAcceso', () => {
  it('en reposo muestra su ícono y su texto, sin spinner ni estado de espera', () => {
    const { container } = dibujar();
    const boton = screen.getByRole('button', { name: 'Continuar con Proveedor' });
    expect(boton).toBeEnabled();
    expect(boton).toHaveAttribute('aria-busy', 'false');
    expect(screen.getByTestId('icono')).toBeInTheDocument();
    expect(container.querySelector('.animate-spin')).toBeNull();
  });

  it('en curso: cambia el ícono por un spinner, dice que está conectando y queda a plena opacidad', () => {
    const { container } = dibujar({ cargando: true, deshabilitado: true });
    const boton = screen.getByRole('button', { name: 'Conectando con Proveedor…' });
    expect(boton).toBeDisabled();
    expect(boton).toHaveAttribute('aria-busy', 'true');
    expect(screen.queryByTestId('icono')).toBeNull();
    expect(container.querySelector('svg.animate-spin')).not.toBeNull();
    // El botón en curso no se apaga como el otro: se queda legible, con su spinner.
    expect(boton.className).toContain('disabled:opacity-100');
  });

  it('con otro acceso en curso queda deshabilitado, pero sin spinner ni cambio de texto', () => {
    const { container } = dibujar({ cargando: false, deshabilitado: true });
    const boton = screen.getByRole('button', { name: 'Continuar con Proveedor' });
    expect(boton).toBeDisabled();
    expect(boton).toHaveAttribute('aria-busy', 'false');
    expect(boton.className).not.toContain('disabled:opacity-100');
    expect(container.querySelector('.animate-spin')).toBeNull();
  });

  it('al pulsarlo avisa una vez; deshabilitado, no avisa', async () => {
    const user = userEvent.setup();
    const alPulsar = vi.fn();
    const { unmount } = dibujar({ onClick: alPulsar });
    await user.click(screen.getByRole('button'));
    expect(alPulsar).toHaveBeenCalledTimes(1);
    unmount();

    const alPulsarDeshabilitado = vi.fn();
    dibujar({ onClick: alPulsarDeshabilitado, deshabilitado: true });
    await user.click(screen.getByRole('button'));
    expect(alPulsarDeshabilitado).not.toHaveBeenCalled();
  });

  it('entra con retraso propio, para que varios botones aparezcan uno tras otro', () => {
    const { container, unmount } = dibujar({ retrasoEntrada: 250 });
    const entrada = container.firstElementChild as HTMLElement;
    expect(entrada.style.animationDelay).toBe('250ms');
    expect(entrada.className).toContain('animate-in');
    unmount();
    const { container: otro } = dibujar();
    expect((otro.firstElementChild as HTMLElement).style.animationDelay).toBe('0ms');
  });

  it('no lleva borde y tiene relieve: sombra en reposo y más marcada con el cursor encima', () => {
    dibujar();
    const clases = screen.getByRole('button').className.split(/\s+/);
    // Sin ninguna clase de borde (el botón base `outline` sí trae `border border-input`).
    expect(clases.filter((c) => /(^|:)border(-|$)/.test(c))).toEqual([]);
    expect(clases.some((c) => /^shadow-\[/.test(c)), 'sombra en reposo').toBe(true);
    expect(clases.some((c) => /^hover:enabled:shadow-\[/.test(c)), 'sombra con el cursor encima').toBe(true);
    expect(clases.some((c) => /^bg-gradient-to-/.test(c)), 'degradado').toBe(true);
  });

  it('por dentro lleva el ícono a la izquierda, un separador fino, el texto y una flecha a la derecha', () => {
    dibujar();
    const hijos = [...screen.getByRole('button').children];
    expect(hijos).toHaveLength(4);
    expect(hijos[0]).toContainElement(screen.getByTestId('icono'));
    // El separador y la flecha son adorno: no se anuncian ni cuentan para el nombre del botón.
    expect(hijos[1]).toHaveAttribute('aria-hidden', 'true');
    expect(hijos[2]).toHaveTextContent('Continuar con Proveedor');
    // El texto puede encogerse y bajar de línea: en pantallas estrechas no empuja la flecha fuera del botón.
    expect(hijos[2].className).toContain('min-w-0');
    expect(hijos[2].className).toContain('whitespace-normal');
    expect(hijos[3].tagName.toLowerCase()).toBe('svg');
    expect(hijos[3]).toHaveAttribute('aria-hidden', 'true');
  });

  it('tiene elevación, encogimiento al presionar y destello al pasar el cursor, solo estando habilitado', () => {
    dibujar();
    const clases = screen.getByRole('button').className;
    for (const esperada of [
      'hover:enabled:-translate-y-1',
      'active:enabled:scale-[0.985]',
      'hover:enabled:after:animate-destello-acceso',
    ]) expect(clases, esperada).toContain(esperada);
  });

  it('con «reducir movimiento» no hay desplazamiento, hundimiento, destello ni entrada; el spinner sí sigue girando', () => {
    const { container } = dibujar({ cargando: true, deshabilitado: true });
    const boton = screen.getByRole('button');
    for (const esperada of [
      'motion-reduce:hover:enabled:translate-y-0',
      'motion-reduce:active:enabled:scale-100',
      'motion-reduce:hover:enabled:after:animate-none',
    ]) expect(boton.className, esperada).toContain(esperada);
    expect((container.firstElementChild as HTMLElement).className).toContain('motion-reduce:animate-none');
    // El spinner es la señal de que algo está pasando: no se detiene.
    expect(container.querySelector('svg.animate-spin')?.getAttribute('class')).not.toContain('motion-reduce');
  });

  it('el destello usa una animación que existe en index.css (no se queda apuntando a un nombre inexistente)', () => {
    const css = readFileSync(join(process.cwd(), 'src', 'index.css'), 'utf8');
    expect(css).toMatch(/--animate-destello-acceso:\s*destello-acceso\b/);
    expect(css).toMatch(/@keyframes destello-acceso\s*\{/);
  });
});

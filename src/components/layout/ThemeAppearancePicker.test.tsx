import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { ThemeAppearancePicker } from './ThemeAppearancePicker';

/** `matchMedia` simulado: `estado.oscuro` es lo que pide el sistema; `oyentes` son los que escuchan sus cambios. */
function simularSistema(oscuro: boolean) {
  const oyentes = new Set<() => void>();
  const estado = { oscuro };
  window.matchMedia = vi.fn().mockImplementation((consulta: string) => ({
    matches: consulta.includes('prefers-color-scheme: dark') ? estado.oscuro : false,
    media: consulta,
    addEventListener: (_: string, oyente: () => void) => oyentes.add(oyente),
    removeEventListener: (_: string, oyente: () => void) => oyentes.delete(oyente),
  }));
  return { estado, oyentes };
}

const raiz = document.documentElement;
const dibujar = () => render(<MemoryRouter initialEntries={['/perfil']}><ThemeAppearancePicker /></MemoryRouter>);
const tarjeta = (nombre: string) => screen.getByRole('button', { name: new RegExp(nombre, 'i') });

describe('ThemeAppearancePicker', () => {
  const original = window.matchMedia;
  beforeEach(() => {
    localStorage.clear();
    raiz.removeAttribute('data-theme');
    raiz.removeAttribute('data-paleta');
    raiz.classList.remove('dark');
  });
  afterEach(() => {
    window.matchMedia = original;
  });

  it('muestra los cuatro temas en un mismo grupo, con encabezado y etiqueta cada uno', () => {
    simularSistema(false);
    dibujar();
    expect(screen.getByRole('group', { name: 'Tema de la aplicación' })).toBeInTheDocument();
    for (const encabezado of ['Tema claro', 'Tema oscuro', 'Tema cobalto', 'Automático']) expect(screen.getByText(encabezado)).toBeInTheDocument();
    expect(screen.getAllByRole('button')).toHaveLength(4);
    for (const etiqueta of ['Modo de luz', 'Modo oscuro', 'Modo cobalto', 'Modo automático']) expect(tarjeta(etiqueta)).toBeInTheDocument();
  });

  it('la web arranca en claro: solo esa tarjeta está marcada', () => {
    simularSistema(true);
    dibujar();
    expect(tarjeta('Modo de luz')).toHaveAttribute('aria-pressed', 'true');
    for (const otra of ['Modo oscuro', 'Modo cobalto', 'Modo automático']) expect(tarjeta(otra)).toHaveAttribute('aria-pressed', 'false');
  });

  it('elegir Cobalto lo guarda y aplica el tema oscuro con la paleta cobalto', async () => {
    simularSistema(false);
    const user = userEvent.setup();
    dibujar();
    await user.click(tarjeta('Modo cobalto'));
    expect(localStorage.getItem('tema-web')).toBe('cobalto');
    expect(raiz.getAttribute('data-theme')).toBe('dark');
    expect(raiz.getAttribute('data-paleta')).toBe('cobalto');
    expect(raiz.classList.contains('dark')).toBe(true);
    expect(tarjeta('Modo cobalto')).toHaveAttribute('aria-pressed', 'true');
    expect(tarjeta('Modo de luz')).toHaveAttribute('aria-pressed', 'false');
  });

  it('pasar de Cobalto a Oscuro o a Claro quita la paleta', async () => {
    simularSistema(false);
    const user = userEvent.setup();
    dibujar();
    await user.click(tarjeta('Modo cobalto'));
    await user.click(tarjeta('Modo oscuro'));
    expect(raiz.hasAttribute('data-paleta')).toBe(false);
    expect(raiz.getAttribute('data-theme')).toBe('dark');
    await user.click(tarjeta('Modo cobalto'));
    await user.click(tarjeta('Modo de luz'));
    expect(raiz.hasAttribute('data-paleta')).toBe(false);
    expect(raiz.getAttribute('data-theme')).toBe('light');
    expect(raiz.classList.contains('dark')).toBe(false);
  });

  it('Automático toma el tema del sistema y NO guarda un tema fijo', async () => {
    simularSistema(true);
    const user = userEvent.setup();
    dibujar();
    await user.click(tarjeta('Modo automático'));
    expect(localStorage.getItem('tema-web')).toBe('auto');
    expect(raiz.getAttribute('data-theme')).toBe('dark');
    expect(raiz.hasAttribute('data-paleta')).toBe(false);
    expect(tarjeta('Modo automático')).toHaveAttribute('aria-pressed', 'true');
  });

  it('en Automático, si el sistema cambia con la app abierta, la apariencia lo sigue sin recargar', async () => {
    const sistema = simularSistema(false);
    const user = userEvent.setup();
    dibujar();
    await user.click(tarjeta('Modo automático'));
    expect(raiz.getAttribute('data-theme')).toBe('light');
    expect(sistema.oyentes.size).toBeGreaterThan(0);

    sistema.estado.oscuro = true;
    act(() => sistema.oyentes.forEach((oyente) => oyente()));
    expect(raiz.getAttribute('data-theme')).toBe('dark');
    expect(raiz.classList.contains('dark')).toBe(true);

    sistema.estado.oscuro = false;
    act(() => sistema.oyentes.forEach((oyente) => oyente()));
    expect(raiz.getAttribute('data-theme')).toBe('light');
  });

  it('fuera de Automático no se escucha al sistema (y al salir se deja de escuchar)', async () => {
    const sistema = simularSistema(false);
    const user = userEvent.setup();
    dibujar();
    expect(sistema.oyentes.size).toBe(0);
    await user.click(tarjeta('Modo automático'));
    expect(sistema.oyentes.size).toBe(1);
    await user.click(tarjeta('Modo cobalto'));
    expect(sistema.oyentes.size).toBe(0);
    // Aunque el sistema cambie, Cobalto no se mueve.
    sistema.estado.oscuro = false;
    expect(raiz.getAttribute('data-paleta')).toBe('cobalto');
  });

  it('con una preferencia guardada de Cobalto, la tarjeta correcta aparece marcada al abrir', () => {
    simularSistema(false);
    localStorage.setItem('tema-web', 'cobalto');
    dibujar();
    expect(tarjeta('Modo cobalto')).toHaveAttribute('aria-pressed', 'true');
    expect(raiz.getAttribute('data-paleta')).toBe('cobalto');
  });
});

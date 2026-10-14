import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { aplicarPreferencia, contextoTema, preferenciaDe, resolverApariencia, sistemaPrefiereOscuro } from './tema';

/** `matchMedia` simulado: `oscuro` decide si el sistema pide tema oscuro. Devuelve los oyentes registrados para poder disparar un cambio. */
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

describe('tema', () => {
  const original = window.matchMedia;
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.removeAttribute('data-theme');
    document.documentElement.removeAttribute('data-paleta');
    document.documentElement.classList.remove('dark');
  });
  afterEach(() => {
    window.matchMedia = original;
  });

  it('el login es su propio contexto; todo lo demás es la web', () => {
    expect(contextoTema('/login')).toBe('login');
    expect(contextoTema('/')).toBe('web');
    expect(contextoTema('/hubux/agendamiento')).toBe('web');
    expect(contextoTema('/encuesta/abc')).toBe('web');
  });

  it('reconoce el login con barra final o en mayúsculas, igual que el router (si no, sale con el tema de la web)', () => {
    expect(contextoTema('/login/')).toBe('login');
    expect(contextoTema('/Login')).toBe('login');
    expect(contextoTema('/loginx')).toBe('web');
    expect(contextoTema('/login/extra')).toBe('web');
  });

  it('la web es clara por defecto y el login tiene una apariencia fija: cobalto', () => {
    expect(preferenciaDe('web')).toBe('light');
    expect(preferenciaDe('login')).toBe('cobalto');
  });

  it('la elección de la persona vale para la web; el login no la hereda ni se puede cambiar', () => {
    localStorage.setItem('tema-web', 'dark');
    expect(preferenciaDe('web')).toBe('dark');
    expect(preferenciaDe('login')).toBe('cobalto');
    // Una elección guardada antigua para el login (cuando tenía selector de tema) tampoco cuenta.
    localStorage.setItem('tema-login', 'light');
    expect(preferenciaDe('login')).toBe('cobalto');
  });

  it('reconoce las cuatro preferencias en la web: claro, oscuro, cobalto y automático', () => {
    for (const valor of ['light', 'dark', 'cobalto', 'auto']) {
      localStorage.setItem('tema-web', valor);
      expect(preferenciaDe('web')).toBe(valor);
    }
  });

  it('ignora la clave antigua y valores inválidos', () => {
    localStorage.setItem('theme', 'dark');
    localStorage.setItem('tema-web', 'azul');
    expect(preferenciaDe('web')).toBe('light');
  });

  describe('resolverApariencia', () => {
    it('claro y oscuro se aplican tal cual, sin paleta, sin importar el sistema', () => {
      expect(resolverApariencia('light', true)).toEqual({ tema: 'light', paleta: null });
      expect(resolverApariencia('dark', false)).toEqual({ tema: 'dark', paleta: null });
    });

    it('cobalto es el tema oscuro con la paleta cobalto, también sin importar el sistema', () => {
      expect(resolverApariencia('cobalto', false)).toEqual({ tema: 'dark', paleta: 'cobalto' });
      expect(resolverApariencia('cobalto', true)).toEqual({ tema: 'dark', paleta: 'cobalto' });
    });

    it('automático sigue al sistema y nunca usa la paleta cobalto', () => {
      expect(resolverApariencia('auto', true)).toEqual({ tema: 'dark', paleta: null });
      expect(resolverApariencia('auto', false)).toEqual({ tema: 'light', paleta: null });
    });
  });

  describe('sistemaPrefiereOscuro', () => {
    it('lee prefers-color-scheme', () => {
      simularSistema(true);
      expect(sistemaPrefiereOscuro()).toBe(true);
      simularSistema(false);
      expect(sistemaPrefiereOscuro()).toBe(false);
    });

    it('sin matchMedia se asume claro, sin lanzar', () => {
      // @ts-expect-error — simula un entorno sin matchMedia
      window.matchMedia = undefined;
      expect(sistemaPrefiereOscuro()).toBe(false);
    });
  });

  describe('aplicarPreferencia (documento)', () => {
    const raiz = document.documentElement;

    it('cobalto: data-theme oscuro + clase dark + data-paleta cobalto', () => {
      simularSistema(false);
      aplicarPreferencia('cobalto');
      expect(raiz.getAttribute('data-theme')).toBe('dark');
      expect(raiz.classList.contains('dark')).toBe(true);
      expect(raiz.getAttribute('data-paleta')).toBe('cobalto');
    });

    it('al salir de cobalto se quita la paleta (no queda a medias)', () => {
      simularSistema(false);
      aplicarPreferencia('cobalto');
      aplicarPreferencia('dark');
      expect(raiz.hasAttribute('data-paleta')).toBe(false);
      expect(raiz.getAttribute('data-theme')).toBe('dark');
      aplicarPreferencia('light');
      expect(raiz.getAttribute('data-theme')).toBe('light');
      expect(raiz.classList.contains('dark')).toBe(false);
    });

    it('automático toma el tema del sistema en el momento de aplicarse', () => {
      const sistema = simularSistema(true);
      aplicarPreferencia('auto');
      expect(raiz.getAttribute('data-theme')).toBe('dark');
      expect(raiz.hasAttribute('data-paleta')).toBe(false);
      sistema.estado.oscuro = false;
      aplicarPreferencia('auto');
      expect(raiz.getAttribute('data-theme')).toBe('light');
      expect(raiz.classList.contains('dark')).toBe(false);
    });
  });
});

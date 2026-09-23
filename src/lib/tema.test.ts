import { beforeEach, describe, expect, it } from 'vitest';
import { contextoTema, temaDe } from './tema';

describe('tema', () => {
  beforeEach(() => localStorage.clear());

  it('el login es su propio contexto; todo lo demás es la web', () => {
    expect(contextoTema('/login')).toBe('login');
    expect(contextoTema('/')).toBe('web');
    expect(contextoTema('/hubux/agendamiento')).toBe('web');
    expect(contextoTema('/encuesta/abc')).toBe('web');
  });

  it('predeterminados: login oscuro, web claro', () => {
    expect(temaDe('login')).toBe('dark');
    expect(temaDe('web')).toBe('light');
  });

  it('respeta la elección de la persona en cada contexto por separado', () => {
    localStorage.setItem('tema-login', 'light');
    expect(temaDe('login')).toBe('light');
    expect(temaDe('web')).toBe('light');
    localStorage.setItem('tema-web', 'dark');
    expect(temaDe('web')).toBe('dark');
  });

  it('ignora la clave antigua y valores inválidos', () => {
    localStorage.setItem('theme', 'dark');
    localStorage.setItem('tema-login', 'azul');
    expect(temaDe('web')).toBe('light');
    expect(temaDe('login')).toBe('dark');
  });
});

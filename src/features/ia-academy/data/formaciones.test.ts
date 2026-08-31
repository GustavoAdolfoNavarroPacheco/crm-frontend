import { describe, it, expect } from 'vitest';
import {
  ESTADOS_FORMACION,
  TIPOS_ORGANIZACION_FORMACION,
  MODALIDADES_FORMACION,
  PLAN_DEFAULTS,
  TRAINERS_FORMACION,
  formatDinero,
  ESTADO_FORMACION_COLOR,
  Formacion,
} from './formacionesData';

describe('Formaciones Data & Defaults', () => {
  it('contiene los 8 estados reales de formación', () => {
    expect(ESTADOS_FORMACION).toHaveLength(8);
    expect(ESTADOS_FORMACION).toContain('Pendiente');
    expect(ESTADOS_FORMACION).toContain('Pagada');
    expect(ESTADOS_FORMACION).toContain('Pago Parcial');
    expect(ESTADOS_FORMACION).toContain('Programada');
    expect(ESTADOS_FORMACION).toContain('Finalizada');
    expect(ESTADOS_FORMACION).toContain('Cancelada');
    expect(ESTADOS_FORMACION).toContain('Reprogramada');
    expect(ESTADOS_FORMACION).toContain('Gratuito');
  });

  it('cada estado tiene una clase de color definida en ESTADO_FORMACION_COLOR', () => {
    for (const estado of ESTADOS_FORMACION) {
      expect(ESTADO_FORMACION_COLOR[estado]).toBeDefined();
      expect(typeof ESTADO_FORMACION_COLOR[estado]).toBe('string');
      expect(ESTADO_FORMACION_COLOR[estado].length).toBeGreaterThan(0);
    }
  });

  it('planes Booster y Odyssey tienen horas y sesiones por defecto correctas', () => {
    expect(PLAN_DEFAULTS.Booster).toEqual({ horasTotales: 8, sesionesTotales: 4 });
    expect(PLAN_DEFAULTS.Odyssey).toEqual({ horasTotales: 16, sesionesTotales: 6 });
  });

  it('formatea montos en pesos colombianos (COP) sin decimales', () => {
    const formatted = formatDinero(2500000);
    expect(formatted).toContain('2.500.000');
    expect(formatted).not.toContain(',00');
  });

  it('tipos de organización y modalidades están configurados correctamente', () => {
    expect(TIPOS_ORGANIZACION_FORMACION).toEqual(['Natural', 'Empresa']);
    expect(MODALIDADES_FORMACION).toEqual(['Presencial', 'Virtual', 'Híbrida']);
    expect(TRAINERS_FORMACION.length).toBeGreaterThanOrEqual(4);
  });
});

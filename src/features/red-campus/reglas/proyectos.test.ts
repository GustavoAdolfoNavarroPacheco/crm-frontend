import { describe, expect, it } from 'vitest';
import {
  avanceValido, DIAS_AVISO_VIGENCIA, ESTADOS_CERRADOS_PROYECTO, ESTADOS_INICIALES_PROYECTO, ESTADOS_PROYECTO, estadoVigencia, vigenciaValida,
  vigenciasQueRequierenAtencion, type EstadoProyecto,
} from './proyectos';

const p = (vigenciaFin: string | undefined, estado: EstadoProyecto = 'En ejecución') => ({ vigenciaFin, estado });

describe('avance y vigencia', () => {
  it('el avance es un entero de 0 a 100', () => {
    for (const bueno of [0, 1, 50, 100]) expect(avanceValido(bueno), String(bueno)).toBe(true);
    for (const malo of [-1, 101, 50.5, NaN, '50', null, undefined]) expect(avanceValido(malo), String(malo)).toBe(false);
  });

  it('la vigencia es opcional; con fechas, deben existir y el fin no puede ser anterior al inicio', () => {
    expect(vigenciaValida(undefined, undefined)).toBe(true);
    expect(vigenciaValida('2026-01-01', undefined)).toBe(true);
    expect(vigenciaValida(undefined, '2026-12-31')).toBe(true);
    expect(vigenciaValida('2026-06-01', '2026-06-01')).toBe(true);
    expect(vigenciaValida('2026-06-01', '2026-05-31')).toBe(false);
    expect(vigenciaValida('2026-02-30', undefined)).toBe(false);
    expect(vigenciaValida(undefined, '31/12/2026')).toBe(false);
  });
});

describe('estados', () => {
  it('hay cinco: nace en revisión o en ejecución, y finalizado y cancelado son los cerrados', () => {
    expect(ESTADOS_PROYECTO).toEqual(['En revisión', 'En ejecución', 'Suspendido', 'Finalizado', 'Cancelado']);
    expect(ESTADOS_INICIALES_PROYECTO).toEqual(['En revisión', 'En ejecución']);
    expect(ESTADOS_CERRADOS_PROYECTO).toEqual(['Finalizado', 'Cancelado']);
  });
});

describe('estado de la vigencia', () => {
  const hoy = '2026-11-10';

  it('vigente, por vencer (hasta 30 días, el día del vencimiento incluido) y vencida', () => {
    expect(DIAS_AVISO_VIGENCIA).toBe(30);
    expect(estadoVigencia(p('2027-03-01'), hoy)).toBe('Vigente');
    expect(estadoVigencia(p('2026-12-10'), hoy)).toBe('Por vencer');
    expect(estadoVigencia(p('2026-12-11'), hoy)).toBe('Vigente');
    expect(estadoVigencia(p('2026-11-10'), hoy)).toBe('Por vencer');
    expect(estadoVigencia(p('2026-11-09'), hoy)).toBe('Vencida');
  });

  it('sin fecha de fin no hay vigencia; un proyecto finalizado o cancelado no aplica', () => {
    expect(estadoVigencia(p(undefined), hoy)).toBe('Sin vigencia');
    expect(estadoVigencia(p('2026-01-01', 'Finalizado'), hoy)).toBeNull();
    expect(estadoVigencia(p('2026-01-01', 'Cancelado'), hoy)).toBeNull();
    // Suspendido y en revisión siguen abiertos: su vigencia corre.
    expect(estadoVigencia(p('2026-01-01', 'Suspendido'), hoy)).toBe('Vencida');
    expect(estadoVigencia(p('2026-11-20', 'En revisión'), hoy)).toBe('Por vencer');
  });

  it('el horizonte de aviso se puede cambiar', () => {
    expect(estadoVigencia(p('2026-11-20'), hoy, 5)).toBe('Vigente');
    expect(estadoVigencia(p('2026-11-20'), hoy, 10)).toBe('Por vencer');
  });
});

describe('lo que requiere atención', () => {
  const hoy = '2026-11-10';
  const lista = [
    p('2026-10-01'), p('2026-11-09'), p('2026-11-10'), p('2026-12-05'), p('2027-02-01'), p(undefined),
    p('2026-10-15', 'Finalizado'), p('2026-11-12', 'Cancelado'),
  ];

  it('separa vencidos (los más viejos primero) de por vencer (el más cercano primero) y deja fuera lo cerrado, lo sin vigencia y lo lejano', () => {
    const { vencidos, porVencer } = vigenciasQueRequierenAtencion(lista, hoy);
    expect(vencidos.map((x) => x.vigenciaFin)).toEqual(['2026-10-01', '2026-11-09']);
    expect(porVencer.map((x) => x.vigenciaFin)).toEqual(['2026-11-10', '2026-12-05']);
  });

  it('sin proyectos no hay nada que atender', () => {
    expect(vigenciasQueRequierenAtencion([], hoy)).toEqual({ vencidos: [], porVencer: [] });
  });
});

import { describe, expect, it } from 'vitest';
import { ETAPAS_RED_CAMPUS, FASES_RED_CAMPUS } from './etapas';

describe('FASES_RED_CAMPUS', () => {
  it('son una partición exacta de las 12 etapas y respetan su orden: ninguna etapa falta, sobra ni se repite', () => {
    const aplanadas = FASES_RED_CAMPUS.flatMap((f) => [...f.etapas]);
    expect(aplanadas).toEqual([...ETAPAS_RED_CAMPUS]);
  });

  it('son cuatro, con nombre propio y sin fases vacías', () => {
    expect(FASES_RED_CAMPUS.map((f) => f.nombre)).toEqual(['Relación', 'Propuesta', 'Acuerdo', 'Ejecución']);
    for (const fase of FASES_RED_CAMPUS) expect(fase.etapas.length).toBeGreaterThan(0);
  });
});

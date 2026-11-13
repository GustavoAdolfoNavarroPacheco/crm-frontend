import { describe, expect, it } from 'vitest';
import { estaActivoCandidato } from './candidatosData';

describe('estaActivoCandidato', () => {
  it('un candidato sin el campo (todos los anteriores a esta función) o con activo en true está activo', () => {
    expect(estaActivoCandidato({})).toBe(true);
    expect(estaActivoCandidato({ activo: true })).toBe(true);
  });

  it('solo uno marcado como false está desactivado', () => {
    expect(estaActivoCandidato({ activo: false })).toBe(false);
  });
});

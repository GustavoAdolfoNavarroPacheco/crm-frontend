import { describe, expect, it } from 'vitest';
import { puedeVerValoresComercialesTechLeap, puedeVerValoresVinculacionTechLeap, type FuncionTechLeap } from './permissions';

const funciones: (FuncionTechLeap | undefined)[] = ['Comercial', 'Operativo', 'Líderes', 'Administrativa/Jurídica', 'Financiera', undefined];
const quienes = (fn: (f: FuncionTechLeap | undefined) => boolean) => funciones.filter(fn);

describe('valores de Tech Leap por función', () => {
  it('valores comerciales (oportunidades): solo Comercial y Líderes', () => {
    expect(quienes((f) => puedeVerValoresComercialesTechLeap(['tech-leap'], f))).toEqual(['Comercial', 'Líderes']);
  });

  it('valores de vinculación y facturación: todas las funciones menos Operativo (y sin función)', () => {
    expect(quienes((f) => puedeVerValoresVinculacionTechLeap(['tech-leap'], f))).toEqual([
      'Comercial', 'Líderes', 'Administrativa/Jurídica', 'Financiera',
    ]);
  });

  it('quien supervisa todas las áreas ve ambos', () => {
    expect(puedeVerValoresComercialesTechLeap(['ceo'], undefined)).toBe(true);
    expect(puedeVerValoresVinculacionTechLeap(['dev'], undefined)).toBe(true);
  });
});

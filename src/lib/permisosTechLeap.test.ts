import { describe, expect, it } from 'vitest';
import {
  puedeVerValoresComercialesTechLeap, puedeVerValoresVinculacionTechLeap, puedeEscribirTechLeap, puedeOmitirRequisitosTechLeap, type FuncionTechLeap,
} from './permissions';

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

describe('escritura por función', () => {
  const quienes = (area: Parameters<typeof puedeEscribirTechLeap>[0]) =>
    funciones.filter((f) => puedeEscribirTechLeap(area, ['tech-leap'], f));

  it('cada área la escriben solo las funciones de la matriz', () => {
    expect(quienes('oportunidades')).toEqual(['Comercial', 'Líderes']);
    expect(quienes('vacantes')).toEqual(['Comercial', 'Líderes']);
    expect(quienes('candidatos')).toEqual(['Operativo', 'Líderes']);
    expect(quienes('postulaciones')).toEqual(['Operativo', 'Líderes']);
    expect(quienes('vinculaciones')).toEqual(['Comercial', 'Líderes', 'Administrativa/Jurídica']);
    expect(quienes('facturacion')).toEqual(['Líderes', 'Financiera']);
  });

  it('sin función asignada no se escribe en ninguna área; el acceso total sí en todas', () => {
    (['oportunidades', 'vacantes', 'candidatos', 'postulaciones', 'vinculaciones', 'facturacion'] as const).forEach((area) => {
      expect(puedeEscribirTechLeap(area, ['tech-leap'], undefined)).toBe(false);
      expect(puedeEscribirTechLeap(area, ['ceo'], undefined)).toBe(true);
    });
  });

  it('solo Líderes o acceso total pueden saltarse los requisitos', () => {
    expect(funciones.filter((f) => puedeOmitirRequisitosTechLeap(['tech-leap'], f))).toEqual(['Líderes']);
    expect(puedeOmitirRequisitosTechLeap(['dev'], undefined)).toBe(true);
  });
});

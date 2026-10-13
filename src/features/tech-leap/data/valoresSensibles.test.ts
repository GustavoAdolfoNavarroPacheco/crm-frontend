import { describe, expect, it } from 'vitest';
import { combinarValores, separarCampos, valoresComoMapa } from './valoresSensibles';

type Oportunidad = { id: string; nombre: string; valorEstimado?: number };

describe('combinarValores', () => {
  const principales: Oportunidad[] = [
    { id: 'a', nombre: 'Alfa', valorEstimado: 1000 }, // legado: el valor aún está en el principal
    { id: 'b', nombre: 'Beta' },
  ];

  it('sin permiso (valores null) quita el campo sensible aunque el principal lo tuviera', () => {
    const resultado = combinarValores(principales, null, ['valorEstimado']);
    expect(resultado).toEqual([{ id: 'a', nombre: 'Alfa' }, { id: 'b', nombre: 'Beta' }]);
    expect('valorEstimado' in resultado[0]).toBe(false);
  });

  it('con permiso superpone el valor del documento de valores', () => {
    const valores = valoresComoMapa([{ id: 'b', valorEstimado: 500 }]);
    const resultado = combinarValores(principales, valores, ['valorEstimado']);
    expect(resultado[1]).toEqual({ id: 'b', nombre: 'Beta', valorEstimado: 500 });
  });

  it('con permiso y sin documento de valores conserva el campo legado del principal (migración pendiente)', () => {
    const resultado = combinarValores(principales, valoresComoMapa([]), ['valorEstimado']);
    expect(resultado[0].valorEstimado).toBe(1000);
  });

  it('no superpone campos que el documento de valores no trae', () => {
    const valores = valoresComoMapa([{ id: 'b', otroCampo: 1 }]);
    const resultado = combinarValores<Oportunidad>(principales, valores, ['valorEstimado']);
    expect(resultado[1]).toEqual({ id: 'b', nombre: 'Beta' });
  });

  it('no modifica los objetos originales', () => {
    combinarValores(principales, null, ['valorEstimado']);
    expect(principales[0].valorEstimado).toBe(1000);
  });
});

describe('separarCampos', () => {
  it('reparte la actualización entre el principal y los valores sensibles', () => {
    const { principal, sensible } = separarCampos(
      { nombre: 'Gamma', valorEstimado: 20, etapa: 'En gestión' },
      ['valorEstimado'],
    );
    expect(principal).toEqual({ nombre: 'Gamma', etapa: 'En gestión' });
    expect(sensible).toEqual({ valorEstimado: 20 });
  });

  it('conserva un null explícito (para borrar un salario)', () => {
    const { sensible } = separarCampos({ salarioPresupuesto: null }, ['salarioPresupuesto']);
    expect(sensible).toEqual({ salarioPresupuesto: null });
  });
});

describe('valoresComoMapa', () => {
  it('indexa por id y quita el id de los campos', () => {
    const mapa = valoresComoMapa([{ id: 'x', valorEstimado: 7 }]);
    expect(mapa.get('x')).toEqual({ valorEstimado: 7 });
  });
});

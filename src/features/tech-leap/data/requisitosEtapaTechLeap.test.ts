import { describe, expect, it } from 'vitest';
import {
  aplicarRequisitos, motivoConExcepcion, requisitosOportunidad, requisitosPostulacion, requisitosVacante, requisitosVinculacion,
  RequisitosPendientesError, esRequisitosPendientesError,
} from './requisitosEtapaTechLeap';
import type { Postulacion } from './postulacionesData';

const completa = { modalidad: 'Talent Pool', valorEstimado: 5_000_000, contactoNombre: 'Ana', contactoEmail: 'ana@acme.com' } as const;

describe('oportunidad → Ganada', () => {
  it('con todo completo puede avanzar', () => {
    expect(requisitosOportunidad(completa, 'Ganada')).toEqual([]);
  });
  it('lista lo que falta: valor, contacto y modalidad', () => {
    const faltan = requisitosOportunidad({ modalidad: '' as never, valorEstimado: 0, contactoNombre: '', contactoEmail: '' }, 'Ganada');
    expect(faltan).toHaveLength(3);
  });
  it('otras etapas no exigen nada (incluida "Perfiles enviados": las vacantes nacen al ganar)', () => {
    expect(requisitosOportunidad({ ...completa, valorEstimado: 0 }, 'Perfiles enviados')).toEqual([]);
    expect(requisitosOportunidad({ ...completa, valorEstimado: 0 }, 'Perdida')).toEqual([]);
  });
});

describe('postulación → Seleccionado', () => {
  const p = (estado: string, historial: string[] = []) => ({ estado, historialEstados: historial.map((e) => ({ estado: e })) }) as unknown as Postulacion;
  it('exige haber pasado por entrevista o prueba técnica (ahora o en el historial)', () => {
    expect(requisitosPostulacion(p('Presentado a empresa'), 'Seleccionado')).toHaveLength(1);
    expect(requisitosPostulacion(p('En entrevista'), 'Seleccionado')).toEqual([]);
    expect(requisitosPostulacion(p('Presentado a empresa', ['Identificado', 'En prueba técnica']), 'Seleccionado')).toEqual([]);
  });
  it('otros estados no exigen nada', () => {
    expect(requisitosPostulacion(p('Identificado'), 'Retirado')).toEqual([]);
  });
});

describe('vinculación → Listo / Vinculado', () => {
  const staffing = { modalidad: 'Staffing', valorAcordado: 1_000_000, fechaInicioFacturacion: '2026-10-01', periodicidadFacturacion: 'Mensual' } as const;
  const aprobado = [{ estado: 'Aprobado' }, { estado: 'Firmado' }];

  it('Staffing completo con documentos aprobados avanza', () => {
    expect(requisitosVinculacion(staffing, 'Vinculado', aprobado)).toEqual([]);
    expect(requisitosVinculacion(staffing, 'Listo para vinculación', aprobado)).toEqual([]);
  });
  it('sin documentos o con alguno pendiente, no', () => {
    expect(requisitosVinculacion(staffing, 'Vinculado', [])[0]).toContain('cargar');
    expect(requisitosVinculacion(staffing, 'Vinculado', [...aprobado, { estado: 'En revisión' }])[0]).toContain('aprobados');
  });
  it('Staffing exige valor, periodicidad y fecha; las demás modalidades no', () => {
    expect(requisitosVinculacion({ modalidad: 'Staffing' }, 'Vinculado', aprobado)).toHaveLength(3);
    expect(requisitosVinculacion({ modalidad: 'Aprendiz SENA' }, 'Vinculado', aprobado)).toEqual([]);
  });
  it('los estados intermedios no exigen nada', () => {
    expect(requisitosVinculacion({ modalidad: 'Staffing' }, 'En validación', [])).toEqual([]);
  });
});

describe('vacante → Cubierta', () => {
  it('necesita un candidato seleccionado o vinculado', () => {
    expect(requisitosVacante('Cubierta', [{ estado: 'En entrevista' }])).toHaveLength(1);
    expect(requisitosVacante('Cubierta', [{ estado: 'Seleccionado' }])).toEqual([]);
    expect(requisitosVacante('Cubierta', [{ estado: 'Vinculado' }])).toEqual([]);
    expect(requisitosVacante('Cerrada', [])).toEqual([]);
  });
});

describe('aplicarRequisitos', () => {
  it('sin faltantes devuelve el motivo tal cual', () => {
    expect(aplicarRequisitos([], undefined, 'ok')).toBe('ok');
  });
  it('con faltantes lanza, salvo que se omita: entonces deja la excepción en el motivo', () => {
    expect(() => aplicarRequisitos(['x'], undefined, 'm')).toThrow(RequisitosPendientesError);
    try { aplicarRequisitos(['x'], undefined, 'm'); } catch (e) { expect(esRequisitosPendientesError(e)).toBe(true); }
    expect(aplicarRequisitos(['x', 'y'], { omitirRequisitos: true }, 'urgente')).toBe('Excepción a requisitos (x; y). urgente');
    expect(motivoConExcepcion(undefined, ['x'])).toBe('Excepción a requisitos (x).');
  });
});

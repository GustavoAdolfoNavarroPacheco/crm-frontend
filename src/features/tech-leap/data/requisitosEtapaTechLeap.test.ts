import { describe, expect, it } from 'vitest';
import {
  aplicarRequisitos, clienteEsFormal, exigirMotivo, motivoValido, MotivoRequeridoError, REQUISITO_CLIENTE_FORMAL, motivoConExcepcion, requisitosOportunidad, requisitosPostulacion, requisitosVacante, requisitosVinculacion,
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
  const staffing = { modalidad: 'Staffing', valorAcordado: 1_000_000, fechaInicioFacturacion: '2026-10-01', periodicidadFacturacion: 'Mensual', tieneClienteFormal: true } as const;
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
    expect(requisitosVinculacion({ modalidad: 'Talent Pool' }, 'Vinculado', aprobado)).toEqual([]);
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

describe('Cliente formal y motivo (G-08): la misma regla en la web, el store y el asistente', () => {
  const aprobado = [{ estado: 'Aprobado' }];

  it('«Listo para vinculación» exige que la empresa tenga un Cliente formal; sin el dato, se asume que no', () => {
    expect(requisitosVinculacion({ modalidad: 'Talent Pool' }, 'Listo para vinculación', aprobado)).toEqual([REQUISITO_CLIENTE_FORMAL]);
    expect(requisitosVinculacion({ modalidad: 'Talent Pool', tieneClienteFormal: false }, 'Listo para vinculación', aprobado)).toEqual([REQUISITO_CLIENTE_FORMAL]);
    expect(requisitosVinculacion({ modalidad: 'Talent Pool', tieneClienteFormal: true }, 'Listo para vinculación', aprobado)).toEqual([]);
  });

  it('el Cliente formal no se pide en los demás estados', () => {
    expect(requisitosVinculacion({}, 'En validación', [])).toEqual([]);
    expect(requisitosVinculacion({ modalidad: 'Talent Pool' }, 'Vinculado', aprobado)).toEqual([]);
  });

  it('el motivo vale con al menos 3 caracteres sin contar espacios sobrantes', () => {
    expect(motivoValido('Se envió el contrato')).toBe(true);
    expect(motivoValido('ok.')).toBe(true);
    expect(motivoValido('ok')).toBe(false);
    expect(motivoValido('   a  ')).toBe(false);
    expect(motivoValido('')).toBe(false);
    expect(motivoValido(undefined)).toBe(false);
    expect(motivoValido(12345)).toBe(false);
  });

  it('exigirMotivo lanza un error claro si el motivo no sirve y no hace nada si sirve', () => {
    expect(() => exigirMotivo(undefined)).toThrow(MotivoRequeridoError);
    expect(() => exigirMotivo('  a ')).toThrow(/mínimo 3 caracteres/);
    expect(() => exigirMotivo('Cliente aprobó')).not.toThrow();
  });
});

describe('Aprendiz SENA: contrato de aprendizaje aprobado (G-09)', () => {
  const sena = { modalidad: 'Aprendiz SENA', tieneClienteFormal: true } as const;
  const contrato = (estado: string) => ({ tipo: 'Contrato de aprendizaje', estado });
  const FALTA = 'que el contrato de aprendizaje esté aprobado o firmado';

  it('sin documento de contrato de aprendizaje, no avanza (aunque haya otros documentos aprobados)', () => {
    expect(requisitosVinculacion(sena, 'Listo para vinculación', [{ tipo: 'Contrato', estado: 'Aprobado' }])).toEqual([FALTA]);
    expect(requisitosVinculacion(sena, 'Vinculado', [{ tipo: 'Contrato', estado: 'Aprobado' }])).toEqual([FALTA]);
  });

  it('con el contrato de aprendizaje en revisión, rechazado o en borrador, no avanza (y los documentos pendientes también se piden)', () => {
    expect(requisitosVinculacion(sena, 'Listo para vinculación', [contrato('En revisión')])).toContain(FALTA);
    expect(requisitosVinculacion(sena, 'Listo para vinculación', [contrato('Rechazado')])).toContain(FALTA);
    expect(requisitosVinculacion(sena, 'Listo para vinculación', [contrato('Borrador')])).toContain(FALTA);
  });

  it('con el contrato de aprendizaje aprobado o firmado avanza', () => {
    expect(requisitosVinculacion(sena, 'Listo para vinculación', [contrato('Aprobado')])).toEqual([]);
    expect(requisitosVinculacion(sena, 'Vinculado', [contrato('Firmado')])).toEqual([]);
  });

  it('otro documento de otro tipo aprobado no reemplaza al contrato de aprendizaje', () => {
    expect(requisitosVinculacion(sena, 'Listo para vinculación', [{ tipo: 'Formato de vinculación', estado: 'Aprobado' }, contrato('Borrador')])).toEqual(
      expect.arrayContaining([FALTA, 'que todos los documentos estén aprobados o firmados']),
    );
  });

  it('las demás modalidades no lo exigen, y los estados intermedios tampoco', () => {
    expect(requisitosVinculacion({ modalidad: 'Talent Pool', tieneClienteFormal: true }, 'Listo para vinculación', [{ tipo: 'Contrato', estado: 'Aprobado' }])).toEqual([]);
    expect(requisitosVinculacion(sena, 'En validación', [])).toEqual([]);
  });
});

describe('Cliente formal = RUT y Cámara de Comercio adjuntos (G-10)', () => {
  it('solo es formal con los dos documentos', () => {
    expect(clienteEsFormal({ rutArchivo: 'https://x/rut.pdf', camaraComercioArchivo: 'https://x/cc.pdf' })).toBe(true);
    expect(clienteEsFormal({ rutArchivo: 'https://x/rut.pdf' })).toBe(false);
    expect(clienteEsFormal({ camaraComercioArchivo: 'https://x/cc.pdf' })).toBe(false);
    expect(clienteEsFormal({})).toBe(false);
  });

  it('un documento vacío, solo con espacios o que no es texto no cuenta; sin cliente tampoco', () => {
    expect(clienteEsFormal({ rutArchivo: '', camaraComercioArchivo: 'https://x/cc.pdf' })).toBe(false);
    expect(clienteEsFormal({ rutArchivo: '   ', camaraComercioArchivo: 'https://x/cc.pdf' })).toBe(false);
    expect(clienteEsFormal({ rutArchivo: 1, camaraComercioArchivo: 'https://x/cc.pdf' })).toBe(false);
    expect(clienteEsFormal(null)).toBe(false);
    expect(clienteEsFormal(undefined)).toBe(false);
  });
});

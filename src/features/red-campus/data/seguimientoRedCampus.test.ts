import { describe, expect, it } from 'vitest';
import { DIAS_SIN_SEGUIMIENTO_RED_CAMPUS } from '../reglas/etapas';
import type { AliadoRedCampus, InteraccionRedCampus, OportunidadRedCampus } from './redCampusData';
import { aliadosSinSeguimiento, diasEntre, oportunidadesSinSeguimiento, seguimientosProgramados, ultimaInteraccionPorAliado } from './seguimientoRedCampus';

const HOY = new Date(2026, 10, 3, 15, 30); // 3 de noviembre de 2026, por la tarde

const aliado = (id: string, extra: Partial<AliadoRedCampus> = {}): AliadoRedCampus => ({
  id, nombre: `Aliado ${id}`, tipoOrganizacion: 'Otro', estadoGestion: 'Activo', responsable: 'a@x.co', equipo: [], visiblePara: ['a@x.co'], createdAt: new Date(2026, 9, 1), ...extra,
});
const oportunidad = (id: string, aliadoId: string, extra: Partial<OportunidadRedCampus> = {}): OportunidadRedCampus => ({
  id, aliadoId, aliadoNombre: aliadoId, nombre: `Op ${id}`, etapa: 'En relacionamiento', estadoCierre: 'Activa', responsable: 'a@x.co', equipo: [], visiblePara: ['a@x.co'], createdAt: new Date(2026, 9, 1), ...extra,
});
const inter = (aliadoId: string, fecha: string, extra: Partial<InteraccionRedCampus> = {}): InteraccionRedCampus => ({
  id: `${aliadoId}-${fecha}`, aliadoId, tipo: 'Reunión', fecha, formal: false, autor: 'a@x.co', visiblePara: ['a@x.co'], ...extra,
});

describe('días entre fechas de calendario', () => {
  it('cuenta días de calendario sin importar la hora', () => {
    expect(diasEntre('2026-11-03', HOY)).toBe(0);
    expect(diasEntre('2026-10-19', HOY)).toBe(15);
    expect(diasEntre('2026-11-10', HOY)).toBe(-7);
  });
});

describe('último contacto por aliado', () => {
  it('es la fecha más reciente de cada aliado', () => {
    const mapa = ultimaInteraccionPorAliado([inter('a', '2026-10-01'), inter('a', '2026-10-20'), inter('b', '2026-09-01')]);
    expect(mapa.get('a')).toBe('2026-10-20');
    expect(mapa.get('b')).toBe('2026-09-01');
  });
});

describe('aliados sin seguimiento', () => {
  it('el umbral provisional es de 15 días (ejemplo de la pregunta 50)', () => {
    expect(DIAS_SIN_SEGUIMIENTO_RED_CAMPUS).toBe(15);
  });

  it('un aliado con contacto reciente no aparece; uno con contacto viejo sí, con sus días', () => {
    const resultado = aliadosSinSeguimiento([aliado('reciente'), aliado('viejo')], [inter('reciente', '2026-10-30'), inter('viejo', '2026-10-01')], HOY);
    expect(resultado.map((x) => x.registro.id)).toEqual(['viejo']);
    expect(resultado[0]).toMatchObject({ dias: 33, hubo: true });
  });

  it('exactamente en el umbral ya cuenta (15 días sin contacto)', () => {
    expect(aliadosSinSeguimiento([aliado('a')], [inter('a', '2026-10-19')], HOY)).toHaveLength(1);
    expect(aliadosSinSeguimiento([aliado('a')], [inter('a', '2026-10-20')], HOY)).toHaveLength(0);
  });

  it('un aliado que nunca tuvo contacto cuenta los días desde que se creó, y se marca como «nunca»', () => {
    const [x] = aliadosSinSeguimiento([aliado('nuevo', { createdAt: new Date(2026, 9, 1) })], [], HOY);
    expect(x).toMatchObject({ dias: 33, hubo: false });
  });

  it('los inactivos no cuentan, y los más antiguos van primero', () => {
    const lista = [aliado('inactivo', { estadoGestion: 'Inactivo' }), aliado('a', { createdAt: new Date(2026, 9, 10) }), aliado('b', { createdAt: new Date(2026, 8, 1) })];
    expect(aliadosSinSeguimiento(lista, [], HOY).map((x) => x.registro.id)).toEqual(['b', 'a']);
  });
});

describe('oportunidades sin seguimiento', () => {
  it('cuenta el contacto propio o el del aliado sin oportunidad, no el de otra oportunidad', () => {
    const interacciones = [inter('a', '2026-10-30', { oportunidadId: 'otra' }), inter('a', '2026-10-01')];
    const [x] = oportunidadesSinSeguimiento([oportunidad('o1', 'a')], interacciones, HOY);
    expect(x.dias).toBe(33);
  });

  it('una oportunidad con una interacción propia reciente no aparece', () => {
    expect(oportunidadesSinSeguimiento([oportunidad('o1', 'a')], [inter('a', '2026-11-01', { oportunidadId: 'o1' })], HOY)).toHaveLength(0);
  });

  it('pausadas, rechazadas, canceladas y finalizadas no cuentan', () => {
    const lista = [
      oportunidad('pausada', 'a', { estadoCierre: 'Pausada' }), oportunidad('rechazada', 'a', { estadoCierre: 'Rechazada' }),
      oportunidad('cancelada', 'a', { estadoCierre: 'Cancelada' }), oportunidad('fin', 'a', { etapa: 'Finalizado' }), oportunidad('viva', 'a'),
    ];
    expect(oportunidadesSinSeguimiento(lista, [], HOY).map((x) => x.registro.id)).toEqual(['viva']);
  });
});

describe('seguimientos programados', () => {
  it('toma la próxima interacción de la interacción más reciente de cada aliado, con los días que faltan', () => {
    const lista = [
      inter('a', '2026-10-01', { proximaInteraccion: '2026-10-15' }), // ya superada por una interacción posterior
      inter('a', '2026-10-28', { proximaInteraccion: '2026-11-10' }),
      inter('b', '2026-10-30', { proximaInteraccion: '2026-11-02' }), // vencida
    ];
    const resultado = seguimientosProgramados(lista, HOY);
    expect(resultado.map((s) => [s.aliadoId, s.fecha, s.dias])).toEqual([['b', '2026-11-02', -1], ['a', '2026-11-10', 7]]);
  });

  it('si el contacto más reciente no deja siguiente fecha, el seguimiento anterior ya se cumplió y no aparece', () => {
    const lista = [inter('a', '2026-10-01', { proximaInteraccion: '2026-10-15' }), inter('a', '2026-10-28')];
    expect(seguimientosProgramados(lista, HOY)).toEqual([]);
  });
});

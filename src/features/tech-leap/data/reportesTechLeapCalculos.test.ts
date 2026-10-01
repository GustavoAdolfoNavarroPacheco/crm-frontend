import { describe, expect, it } from 'vitest';
import {
  calcularKpisReportes, crearFiltroReportes, desempenoPorCanal, diasDesde, pendientesPorFuncion, promedioDeDias, resultadosPorResponsable,
  tiempoCubrirVacante, type CriteriosReportes, type DatosReportes,
} from './reportesTechLeapCalculos';
import { RANGO_VACIO } from '@/components/shared/metricas/formatos';
import type { OportunidadTechLeap } from './oportunidadesData';
import type { Vacante } from './vacantesData';
import type { Postulacion } from './postulacionesData';
import type { Vinculacion } from './vinculacionesData';
import type { Candidato } from './candidatosData';
import type { FacturaTechLeap } from './facturasTechLeapData';
import type { DocumentoFormalizacion } from './documentosFormalizacionData';

const AHORA = new Date('2026-10-01T12:00:00Z').getTime();
const hace = (dias: number) => new Date(AHORA - dias * 86400000).toISOString();
const TODOS = '__todos__';
const sinFiltros: CriteriosReportes = { modalidad: TODOS, responsable: TODOS, ciudad: TODOS, empresa: TODOS, estado: TODOS, canal: TODOS, soloSinMovimiento: false, candidato: '' };

const op = (p: Partial<OportunidadTechLeap>) => ({ id: 'o', empresaId: 'e1', modalidad: 'Staffing', etapa: 'En gestión', responsable: 'a@x.com', valorEstimado: 100, createdAt: hace(10), ...p }) as unknown as OportunidadTechLeap;
const vac = (p: Partial<Vacante>) => ({ id: 'v', empresaId: 'e1', oportunidadId: 'o1', estado: 'Abierta', tipoVinculacion: 'Staffing', responsable: 'a@x.com', createdAt: hace(10), ...p }) as unknown as Vacante;
const pos = (p: Partial<Postulacion>) => ({ id: 'p', vacanteId: 'v1', candidatoId: 'c1', estado: 'Identificado', fechaPostulacion: hace(5), ...p }) as unknown as Postulacion;
const vin = (p: Partial<Vinculacion>) => ({ id: 'vi', empresaId: 'e1', vacanteId: 'v1', oportunidadId: 'o1', candidatoId: 'c1', modalidad: 'Staffing', estado: 'Vinculado', createdAt: hace(5), ...p }) as unknown as Vinculacion;

const datos = (p: Partial<DatosReportes>): DatosReportes => ({
  oportunidades: [], vacantes: [], postulaciones: [], vinculaciones: [], candidatos: [], ciudadPorEmpresa: new Map(), ...p,
});

describe('crearFiltroReportes', () => {
  it('sin criterios devuelve todo lo que cae en el rango', () => {
    const d = datos({ oportunidades: [op({ id: 'a' }), op({ id: 'b' })] });
    expect(crearFiltroReportes(d, sinFiltros, TODOS, AHORA)(RANGO_VACIO).oportunidades).toHaveLength(2);
  });

  it('filtra por modalidad y responsable', () => {
    const d = datos({ oportunidades: [op({ id: 'a', modalidad: 'Talent Pool' }), op({ id: 'b', responsable: 'z@x.com' }), op({ id: 'c' })] });
    const f = crearFiltroReportes(d, { ...sinFiltros, modalidad: 'Staffing', responsable: 'a@x.com' }, TODOS, AHORA);
    expect(f(RANGO_VACIO).oportunidades.map((o) => o.id)).toEqual(['c']);
  });

  it('la ciudad se resuelve por la empresa de cada entidad', () => {
    const d = datos({
      oportunidades: [op({ id: 'a', empresaId: 'e1' }), op({ id: 'b', empresaId: 'e2' })],
      ciudadPorEmpresa: new Map([['e1', 'Bogotá'], ['e2', 'Cali']]),
    });
    expect(crearFiltroReportes(d, { ...sinFiltros, ciudad: 'Cali' }, TODOS, AHORA)(RANGO_VACIO).oportunidades.map((o) => o.id)).toEqual(['b']);
  });

  it('las postulaciones heredan responsable y canal de su vacante/oportunidad', () => {
    const d = datos({
      oportunidades: [op({ id: 'o1', canalProspeccion: 'LinkedIn' })],
      vacantes: [vac({ id: 'v1', oportunidadId: 'o1', responsable: 'a@x.com' })],
      postulaciones: [pos({ id: 'p1', vacanteId: 'v1' }), pos({ id: 'p2', vacanteId: 'otra' })],
    });
    const f = crearFiltroReportes(d, { ...sinFiltros, canal: 'LinkedIn' }, TODOS, AHORA)(RANGO_VACIO);
    expect(f.postulaciones.map((p) => p.id)).toEqual(['p1']);
  });

  it('«sin movimiento» deja solo lo abierto y quieto 7+ días', () => {
    const d = datos({
      oportunidades: [
        op({ id: 'vieja', etapa: 'En gestión', updatedAt: hace(9) }),
        op({ id: 'reciente', etapa: 'En gestión', updatedAt: hace(2) }),
        op({ id: 'cerrada', etapa: 'Ganada', updatedAt: hace(30) }),
      ],
    });
    const f = crearFiltroReportes(d, { ...sinFiltros, soloSinMovimiento: true }, TODOS, AHORA)(RANGO_VACIO);
    expect(f.oportunidades.map((o) => o.id)).toEqual(['vieja']);
  });

  it('buscar un candidato arrastra sus postulaciones, vinculaciones, vacantes y oportunidades', () => {
    const d = datos({
      candidatos: [{ id: 'c1', nombreCompleto: 'Ana Ruiz', documento: '1', habilidadesTecnicas: 'React' } as Candidato, { id: 'c2', nombreCompleto: 'Beto', documento: '2', habilidadesTecnicas: 'Java' } as Candidato],
      oportunidades: [op({ id: 'o1' }), op({ id: 'o2' })],
      vacantes: [vac({ id: 'v1', oportunidadId: 'o1' }), vac({ id: 'v2', oportunidadId: 'o2' })],
      postulaciones: [pos({ id: 'p1', vacanteId: 'v1', candidatoId: 'c1' }), pos({ id: 'p2', vacanteId: 'v2', candidatoId: 'c2' })],
      vinculaciones: [vin({ id: 'x1', candidatoId: 'c1' }), vin({ id: 'x2', candidatoId: 'c2' })],
    });
    const f = crearFiltroReportes(d, { ...sinFiltros, candidato: 'react' }, TODOS, AHORA)(RANGO_VACIO);
    expect(f.postulaciones.map((p) => p.id)).toEqual(['p1']);
    expect(f.vinculaciones.map((v) => v.id)).toEqual(['x1']);
    expect(f.vacantes.map((v) => v.id)).toEqual(['v1']);
    expect(f.oportunidades.map((o) => o.id)).toEqual(['o1']);
  });
});

describe('calcularKpisReportes', () => {
  it('la conversión es el % de oportunidades ganadas con alguna vinculación efectiva (nunca pasa de 100 %)', () => {
    const f = {
      oportunidades: [op({ id: 'g1', etapa: 'Ganada' }), op({ id: 'g2', etapa: 'Ganada' }), op({ id: 'x', etapa: 'En gestión', estadoTechLeap: 'Interesado' })],
      vacantes: [],
      postulaciones: [],
      // Dos vinculaciones efectivas de la MISMA oportunidad ganada cuentan una sola vez.
      vinculaciones: [vin({ id: 'a', oportunidadId: 'g1' }), vin({ id: 'b', oportunidadId: 'g1', estado: 'Finalizado' }), vin({ id: 'c', oportunidadId: 'g2', estado: 'Pendiente de documentos' })],
    };
    const k = calcularKpisReportes(f, { cantidadGanadas: 2 }, AHORA);
    expect(k.ganadasConVinculacion).toBe(1);
    expect(k.tasaConversion).toBe(50);
    expect(k.vinculacionesEfectivas).toBe(2);
    expect(k.empresasContactadas).toBe(1);
  });

  it('sin ganadas la conversión es 0 y no hay división por cero', () => {
    expect(calcularKpisReportes({ oportunidades: [], vacantes: [], postulaciones: [], vinculaciones: [] }, { cantidadGanadas: 0 }, AHORA).tasaConversion).toBe(0);
  });

  it('cuenta procesos sin movimiento solo en oportunidades y vacantes activas', () => {
    const f = {
      oportunidades: [op({ updatedAt: hace(8) }), op({ etapa: 'Perdida', updatedAt: hace(40) })],
      vacantes: [vac({ updatedAt: hace(9) }), vac({ estado: 'Cubierta', updatedAt: hace(40) })],
      postulaciones: [],
      vinculaciones: [],
    };
    expect(calcularKpisReportes(f, { cantidadGanadas: 0 }, AHORA).procesosSinMovimiento).toBe(2);
  });
});

describe('tiempos y agrupaciones', () => {
  it('tiempo para cubrir: solo vacantes cubiertas con evento en el historial; ignora negativos', () => {
    const vacantes = [
      vac({ id: 'a', estado: 'Cubierta', createdAt: hace(20) }),
      vac({ id: 'b', estado: 'Cubierta', createdAt: hace(10) }),
      vac({ id: 'sinEvento', estado: 'Cubierta', createdAt: hace(10) }),
      vac({ id: 'abierta', estado: 'Abierta', createdAt: hace(10) }),
      vac({ id: 'raro', estado: 'Cubierta', createdAt: hace(1) }),
    ];
    const fechas = new Map([['a', new Date(AHORA - 10 * 86400000)], ['b', new Date(AHORA - 6 * 86400000)], ['raro', new Date(AHORA - 5 * 86400000)]]);
    expect(tiempoCubrirVacante(vacantes, fechas)).toEqual({ promedio: 7, muestra: 2 });
  });

  it('promedioDeDias redondea y marca la muestra; vacío = sin promedio', () => {
    expect(promedioDeDias([1, 2])).toEqual({ promedio: 2, muestra: 2 });
    expect(promedioDeDias([])).toEqual({ promedio: null, muestra: 0 });
  });

  it('resultados por responsable y por canal', () => {
    const ops = [
      op({ responsable: 'a@x.com', etapa: 'Ganada', valorEstimado: 50, canalProspeccion: 'Referido' }),
      op({ responsable: 'a@x.com', etapa: 'Perdida', canalProspeccion: 'Referido' }),
      op({ responsable: '', etapa: 'Ganada', valorEstimado: 10 }),
    ];
    expect(resultadosPorResponsable(ops)).toEqual([
      { responsable: 'a@x.com', total: 2, ganadas: 1, perdidas: 1, valorGanado: 50 },
      { responsable: 'Sin asignar', total: 1, ganadas: 1, perdidas: 0, valorGanado: 10 },
    ]);
    expect(desempenoPorCanal(ops)).toEqual([{ canal: 'Referido', total: 2, ganadas: 1 }, { canal: 'Sin especificar', total: 1, ganadas: 1 }]);
  });

  it('pendientes por función: sin movimiento, documentos por quien los aprueba y facturas por gestionar', () => {
    const r = pendientesPorFuncion({
      oportunidades: [op({ updatedAt: hace(9) })],
      vacantes: [vac({ updatedAt: hace(1) })],
      documentosEnRevision: [{ tipo: 'Contrato' } as DocumentoFormalizacion, { tipo: 'Otro' } as DocumentoFormalizacion],
      facturas: [{ estado: 'Pendiente de facturar' } as FacturaTechLeap, { estado: 'Pagado' } as FacturaTechLeap, { estado: 'Con novedad' } as FacturaTechLeap],
    }, AHORA);
    const por = Object.fromEntries(r.map((x) => [x.funcion, x.pendientes]));
    expect(por).toEqual({ Comercial: 1, Operativo: 0, Líderes: 1, 'Administrativa/Jurídica': 1, Financiera: 2 });
  });

  it('diasDesde cuenta días completos', () => {
    expect(diasDesde(hace(3), AHORA)).toBe(3);
  });
});

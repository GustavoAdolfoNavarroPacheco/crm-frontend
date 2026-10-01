import { describe, expect, it } from 'vitest';
import { resumirCandidatos, resumirVacantes, resumirVinculaciones } from './resumenesTechLeap';
import type { Vacante } from './vacantesData';
import type { Vinculacion } from './vinculacionesData';
import type { Candidato } from './candidatosData';

const vac = (id: string, estado: string, cantidadVacantes = 1) => ({ id, estado, cantidadVacantes }) as unknown as Vacante;
const vin = (estado: string) => ({ estado }) as unknown as Vinculacion;
const cand = (id: string, disponibilidad: string) => ({ id, disponibilidad }) as unknown as Candidato;

describe('resumirVacantes', () => {
  it('cuenta activas, cubiertas, sin postulados y puestos abiertos', () => {
    const r = resumirVacantes(
      [vac('a', 'Abierta', 2), vac('b', 'Perfiles presentados', 3), vac('c', 'Cubierta'), vac('d', 'Pausada'), vac('e', 'En búsqueda de perfiles')],
      new Map([['b', { total: 2 }]]),
    );
    expect(r).toEqual({ total: 5, activas: 3, cubiertas: 1, sinPostulados: 2, puestosAbiertos: 6 });
  });
  it('lista vacía = ceros', () => {
    expect(resumirVacantes([], new Map())).toEqual({ total: 0, activas: 0, cubiertas: 0, sinPostulados: 0, puestosAbiertos: 0 });
  });
  it('cantidad inválida cuenta como un puesto', () => {
    expect(resumirVacantes([vac('x', 'Abierta', 0)], new Map()).puestosAbiertos).toBe(1);
  });
});

describe('resumirCandidatos', () => {
  it('separa disponibles ya, en proceso y sin postulaciones', () => {
    const r = resumirCandidatos(
      [cand('1', 'Inmediata'), cand('2', ' inmediata '), cand('3', '30 días'), cand('4', '15 días')],
      new Map([['1', { activas: [1] }], ['3', { activas: [] }]]),
      new Set(['1', '3']),
    );
    expect(r).toEqual({ total: 4, disponiblesYa: 2, enProceso: 1, sinPostulaciones: 2 });
  });
});

describe('resumirVinculaciones', () => {
  it('agrupa por fase del proceso', () => {
    const r = resumirVinculaciones([
      vin('Pendiente de documentos'), vin('En validación'), vin('Pendiente de acuerdo o contrato'), vin('Listo para vinculación'),
      vin('Vinculado'), vin('En seguimiento'), vin('En seguimiento'), vin('Finalizado'),
    ]);
    expect(r).toEqual({ total: 8, enTramite: 4, esperandoDocumentos: 2, vigentes: 3, finalizadas: 1 });
  });
});

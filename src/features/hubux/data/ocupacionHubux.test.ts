import { describe, expect, it } from 'vitest';
import { AgendamientoHubux } from './agendamientosHubuxData';
import { EspacioHubux } from './espaciosHubuxData';
import { HORAS_POR_DIA_HUBUX, calcularReporteOcupacionHubux, diasEnRango, horasAgendamiento } from './ocupacionHubuxData';

const espacio = (id: string, nombre: string, activo = true): EspacioHubux =>
  ({ id, nombre, tipo: 'Salón', capacidad: 20, ubicacion: 'Piso 1', activo }) as EspacioHubux;

const ag = (espacioId: string, fecha: string, horaInicio: string, horaFin: string, estado: AgendamientoHubux['estado'] = 'Reservado'): AgendamientoHubux => ({
  id: `${espacioId}-${fecha}-${horaInicio}`,
  espacioId,
  fecha,
  horaInicio,
  horaFin,
  estado,
  origen: 'manual',
  createdAt: '2026-09-01T00:00:00.000Z',
});

describe('diasEnRango', () => {
  it('incluye ambos extremos y cruza de mes', () => {
    expect(diasEnRango('2026-09-29', '2026-10-02')).toEqual(['2026-09-29', '2026-09-30', '2026-10-01', '2026-10-02']);
  });
  it('rango invertido o incompleto = vacío', () => {
    expect(diasEnRango('2026-10-02', '2026-09-29')).toEqual([]);
    expect(diasEnRango('', '2026-09-29')).toEqual([]);
  });
});

describe('horasAgendamiento', () => {
  it('calcula la duración en horas', () => {
    expect(horasAgendamiento({ horaInicio: '08:00', horaFin: '12:00' })).toBe(4);
  });
});

describe('calcularReporteOcupacionHubux', () => {
  const espacios = [espacio('a', 'Sputnik'), espacio('b', 'Apolo'), espacio('c', 'Viejo', false), espacio('d', 'Inactivo sin uso', false)];
  const agendamientos = [
    ag('a', '2026-09-26', '08:00', '12:00'),
    ag('a', '2026-09-27', '08:00', '10:00', 'Confirmado'),
    ag('a', '2026-09-27', '14:00', '15:00', 'Bloqueado'),
    ag('c', '2026-09-26', '09:00', '10:00'),
    ag('b', '2026-10-05', '08:00', '09:00'), // fuera del rango
  ];
  const r = calcularReporteOcupacionHubux(agendamientos, espacios, '2026-09-26', '2026-09-27');

  it('solo toma los agendamientos del rango, ordenados', () => {
    expect(r.agendamientos.map((a) => a.id)).toEqual(['a-2026-09-26-08:00', 'c-2026-09-26-09:00', 'a-2026-09-27-08:00', 'a-2026-09-27-14:00']);
  });

  it('incluye activos e inactivos con uso, ordenados por nombre; omite inactivos sin uso', () => {
    expect(r.porEspacio.map((f) => f.espacio.nombre)).toEqual(['Apolo', 'Sputnik', 'Viejo']);
  });

  it('separa horas ocupadas (Reservado/Confirmado) de bloqueadas y calcula el %', () => {
    const sputnik = r.porEspacio.find((f) => f.espacio.id === 'a')!;
    expect(sputnik.horasDisponibles).toBe(2 * HORAS_POR_DIA_HUBUX);
    expect(sputnik.horasOcupadas).toBe(6);
    expect(sputnik.horasBloqueadas).toBe(1);
    expect(sputnik.agendamientos).toBe(3);
    expect(sputnik.porcentaje).toBe(Math.round((6 / (2 * HORAS_POR_DIA_HUBUX)) * 100));
  });

  it('totaliza todos los espacios incluidos', () => {
    expect(r.total.horasOcupadas).toBe(7);
    expect(r.total.agendamientos).toBe(4);
    expect(r.total.horasDisponibles).toBe(3 * 2 * HORAS_POR_DIA_HUBUX);
  });

  it('matriz diaria: una columna por día', () => {
    const sputnik = r.diario.find((d) => d.espacio.id === 'a')!;
    expect(sputnik.porcentajes).toHaveLength(2);
    expect(sputnik.porcentajes[0]).toBeGreaterThan(0);
  });
});

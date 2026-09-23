import { describe, expect, it } from 'vitest';
import {
  AgendamientoHubux,
  MAX_SEMANAS_REPETICION_HUBUX,
  buscarConflictoAgendamientoHubux,
  clasificarSlotsAgendamientoHubux,
  generarSlotsAgendamientoHubux,
  sumarDiasISO,
} from './agendamientosHubuxData';

const existente = (espacioId: string, fecha: string, horaInicio: string, horaFin: string): AgendamientoHubux => ({
  id: `${espacioId}-${fecha}-${horaInicio}`,
  espacioId,
  fecha,
  horaInicio,
  horaFin,
  estado: 'Reservado',
  origen: 'manual',
  createdAt: '2026-01-01T00:00:00.000Z',
});

describe('sumarDiasISO', () => {
  it('cruza de mes y de año sin corrimiento por zona horaria', () => {
    expect(sumarDiasISO('2026-09-26', 7)).toBe('2026-10-03');
    expect(sumarDiasISO('2026-12-26', 7)).toBe('2027-01-02');
  });
});

describe('generarSlotsAgendamientoHubux', () => {
  it('genera espacio × semana, el mismo día de la semana', () => {
    const slots = generarSlotsAgendamientoHubux({
      espacioIds: ['sputnik', 'skylab'],
      fechaInicial: '2026-09-26',
      horaInicio: '08:00',
      horaFin: '12:00',
      semanas: 3,
    });
    expect(slots).toHaveLength(6);
    expect(slots.map((s) => s.fecha)).toEqual(['2026-09-26', '2026-09-26', '2026-10-03', '2026-10-03', '2026-10-10', '2026-10-10']);
    expect(slots.map((s) => s.espacioId)).toEqual(['sputnik', 'skylab', 'sputnik', 'skylab', 'sputnik', 'skylab']);
  });

  it('una sola semana = solo la fecha elegida', () => {
    expect(generarSlotsAgendamientoHubux({ espacioIds: ['a'], fechaInicial: '2026-09-26', horaInicio: '08:00', horaFin: '09:00', semanas: 1 })).toHaveLength(1);
  });

  it('limita las semanas al máximo y no genera nada sin datos completos', () => {
    expect(
      generarSlotsAgendamientoHubux({ espacioIds: ['a'], fechaInicial: '2026-01-03', horaInicio: '08:00', horaFin: '09:00', semanas: 999 }),
    ).toHaveLength(MAX_SEMANAS_REPETICION_HUBUX);
    expect(generarSlotsAgendamientoHubux({ espacioIds: [], fechaInicial: '2026-01-03', horaInicio: '08:00', horaFin: '09:00', semanas: 2 })).toEqual([]);
    expect(generarSlotsAgendamientoHubux({ espacioIds: ['a'], fechaInicial: '', horaInicio: '08:00', horaFin: '09:00', semanas: 2 })).toEqual([]);
  });
});

describe('conflictos', () => {
  const agendamientos = [existente('sputnik', '2026-10-03', '09:00', '11:00')];

  it('detecta solapes parciales y deja pasar los rangos contiguos', () => {
    expect(buscarConflictoAgendamientoHubux(agendamientos, { espacioId: 'sputnik', fecha: '2026-10-03', horaInicio: '10:00', horaFin: '12:00' })).toBeDefined();
    expect(buscarConflictoAgendamientoHubux(agendamientos, { espacioId: 'sputnik', fecha: '2026-10-03', horaInicio: '11:00', horaFin: '12:00' })).toBeUndefined();
    expect(buscarConflictoAgendamientoHubux(agendamientos, { espacioId: 'skylab', fecha: '2026-10-03', horaInicio: '09:00', horaFin: '10:00' })).toBeUndefined();
  });

  it('separa un lote en libres y ocupados', () => {
    const slots = generarSlotsAgendamientoHubux({
      espacioIds: ['sputnik', 'skylab'],
      fechaInicial: '2026-09-26',
      horaInicio: '08:00',
      horaFin: '12:00',
      semanas: 2,
    });
    const { libres, ocupados } = clasificarSlotsAgendamientoHubux(agendamientos, slots);
    expect(libres).toHaveLength(3);
    expect(ocupados).toHaveLength(1);
    expect(ocupados[0].slot).toMatchObject({ espacioId: 'sputnik', fecha: '2026-10-03' });
  });
});

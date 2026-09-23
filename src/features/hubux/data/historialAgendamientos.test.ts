import { describe, expect, it } from 'vitest';
import { AgendamientoHubux } from './agendamientosHubuxData';
import { diferenciasAgendamientoHubux, fotoHistorialAgendamientoHubux } from './historialAgendamientosHubuxData';

const base: AgendamientoHubux = {
  id: 'ag1',
  espacioId: 'skylab',
  fecha: '2026-09-26',
  horaInicio: '08:00',
  horaFin: '12:00',
  estado: 'Reservado',
  cliente: 'Empresa A',
  origen: 'manual',
  serieId: 'serie_1',
  createdAt: '2026-09-20T10:00:00.000Z',
};

describe('diferenciasAgendamientoHubux', () => {
  it('registra solo los campos que cambiaron, con etiquetas legibles', () => {
    expect(diferenciasAgendamientoHubux(base, { estado: 'Confirmado', cliente: 'Empresa A' })).toEqual([
      { campo: 'Estado', antes: 'Reservado', despues: 'Confirmado' },
    ]);
  });

  it('muestra "—" al borrar o al llenar un campo vacío', () => {
    expect(diferenciasAgendamientoHubux(base, { cliente: undefined, observaciones: 'Montaje en U' })).toEqual([
      { campo: 'Cliente', antes: 'Empresa A', despues: '—' },
      { campo: 'Observaciones', antes: '—', despues: 'Montaje en U' },
    ]);
  });

  it('formatea las horas en AM/PM', () => {
    expect(diferenciasAgendamientoHubux(base, { horaFin: '14:00' })).toEqual([
      { campo: 'Hora de fin', antes: '12:00 PM', despues: '2:00 PM' },
    ]);
  });

  it('sin cambios reales no genera nada (ni por espacios sobrantes)', () => {
    expect(diferenciasAgendamientoHubux(base, { estado: 'Reservado', cliente: ' Empresa A ' })).toEqual([]);
    expect(diferenciasAgendamientoHubux(base, {})).toEqual([]);
  });
});

describe('fotoHistorialAgendamientoHubux', () => {
  it('conserva los datos del agendamiento para que el registro se entienda aunque se elimine', () => {
    expect(fotoHistorialAgendamientoHubux(base, 'ag1', 'Eliminado', 'paola@campuslands.com', 'Skylab')).toEqual({
      agendamientoId: 'ag1',
      serieId: 'serie_1',
      accion: 'Eliminado',
      usuario: 'paola@campuslands.com',
      espacioId: 'skylab',
      espacioNombre: 'Skylab',
      fecha: '2026-09-26',
      horaInicio: '08:00',
      horaFin: '12:00',
      cliente: 'Empresa A',
      estado: 'Reservado',
      cambios: undefined,
    });
  });
});

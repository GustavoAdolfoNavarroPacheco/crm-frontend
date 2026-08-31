import { describe, it, expect } from 'vitest';
import {
  getMondayOfWeek,
  validarConflictoAgendaTrainer,
  esDomingo,
  toMinutes,
  addHoras,
  parseFechaCortaToISO,
  formatFechaLarga,
  BloqueCalendario,
} from './calendarioData';

describe('Calendario Data & Week Calculation', () => {
  it('calcula correctamente el lunes de la semana para cualquier día de la semana', () => {
    // 31 de agosto de 2026 es Lunes
    const lunes = new Date(2026, 7, 31);
    const resLunes = getMondayOfWeek(lunes);
    expect(resLunes.getFullYear()).toBe(2026);
    expect(resLunes.getMonth()).toBe(7);
    expect(resLunes.getDate()).toBe(31);

    // 1 de septiembre de 2026 es Martes -> lunes debe ser 31 ago 2026
    const martes = new Date(2026, 8, 1);
    const resMartes = getMondayOfWeek(martes);
    expect(resMartes.getFullYear()).toBe(2026);
    expect(resMartes.getMonth()).toBe(7);
    expect(resMartes.getDate()).toBe(31);

    // 5 de septiembre de 2026 es Sábado -> lunes debe ser 31 ago 2026
    const sabado = new Date(2026, 8, 5);
    const resSabado = getMondayOfWeek(sabado);
    expect(resSabado.getFullYear()).toBe(2026);
    expect(resSabado.getMonth()).toBe(7);
    expect(resSabado.getDate()).toBe(31);

    // 30 de agosto de 2026 es Domingo -> lunes de esa semana fue 24 ago 2026
    const domingo = new Date(2026, 7, 30);
    const resDomingo = getMondayOfWeek(domingo);
    expect(resDomingo.getFullYear()).toBe(2026);
    expect(resDomingo.getMonth()).toBe(7);
    expect(resDomingo.getDate()).toBe(24);
  });

  it('detecta domingos correctamente', () => {
    expect(esDomingo('2026-08-30')).toBe(true);
    expect(esDomingo('2026-08-31')).toBe(false);
    expect(esDomingo('2026-09-06')).toBe(true);
  });

  it('convierte horas a minutos y suma duraciones', () => {
    expect(toMinutes('08:00')).toBe(480);
    expect(toMinutes('10:30')).toBe(630);
    expect(addHoras('08:00', 2)).toBe('10:00');
    expect(addHoras('14:30', 3)).toBe('17:30');
  });

  it('convierte fechas cortas y largas', () => {
    expect(parseFechaCortaToISO('31 ago 2026')).toBe('2026-08-31');
    expect(formatFechaLarga('2026-08-31')).toBe('31 ago 2026');
  });
});

describe('validarConflictoAgendaTrainer', () => {
  const bloques: BloqueCalendario[] = [
    {
      id: 'b1',
      trainer: 'Jorge Cristancho',
      dia: '2026-08-31',
      horaInicio: '08:00',
      horaFin: '10:00',
      empresa: 'Empresa A',
      sesion: 'Sesión 1',
      sesionId: 's1',
    },
  ];

  const permisos = [
    {
      id: 'p1',
      trainer: 'Juan Florez',
      fecha: '31 ago 2026',
      horaInicio: '14:00',
      horaFin: '18:00',
      motivo: 'Cita médica',
      estado: 'Aprobado',
    },
    {
      id: 'p2',
      trainer: 'Sergio Rojas',
      fecha: '31 ago 2026',
      horaInicio: '08:00',
      horaFin: '12:00',
      motivo: 'Vacaciones',
      estado: 'Pendiente', // No debe bloquear porque no está aprobado
    },
  ];

  it('detecta cruce de horario con otra sesión del mismo trainer', () => {
    const conflicto = validarConflictoAgendaTrainer(
      'Jorge Cristancho',
      '2026-08-31',
      '09:00',
      '11:00',
      bloques,
      permisos,
    );
    expect(conflicto).not.toBeNull();
    expect(conflicto?.tipo).toBe('sesion');
    expect(conflicto?.descripcion).toContain('Jorge Cristancho ya tiene la sesión');
  });

  it('ignora la misma sesión si se pasa ignoreSesionId durante edición', () => {
    const conflicto = validarConflictoAgendaTrainer(
      'Jorge Cristancho',
      '2026-08-31',
      '08:00',
      '10:00',
      bloques,
      permisos,
      's1', // Sesión actual editándose
    );
    expect(conflicto).toBeNull();
  });

  it('permite horarios contiguos sin solapamiento', () => {
    const conflicto = validarConflictoAgendaTrainer(
      'Jorge Cristancho',
      '2026-08-31',
      '10:00',
      '12:00',
      bloques,
      permisos,
    );
    expect(conflicto).toBeNull();
  });

  it('detecta conflicto con permiso aprobado del trainer', () => {
    const conflicto = validarConflictoAgendaTrainer(
      'Juan Florez',
      '2026-08-31',
      '15:00',
      '17:00',
      bloques,
      permisos,
    );
    expect(conflicto).not.toBeNull();
    expect(conflicto?.tipo).toBe('permiso');
    expect(conflicto?.descripcion).toContain('Juan Florez tiene un permiso aprobado');
  });

  it('no bloquea si el permiso del trainer está en estado Pendiente', () => {
    const conflicto = validarConflictoAgendaTrainer(
      'Sergio Rojas',
      '2026-08-31',
      '09:00',
      '11:00',
      bloques,
      permisos,
    );
    expect(conflicto).toBeNull();
  });

  it('retorna null si trainer es "Sin asignar" o no está definido', () => {
    expect(validarConflictoAgendaTrainer('Sin asignar', '2026-08-31', '08:00', '10:00', bloques, permisos)).toBeNull();
    expect(validarConflictoAgendaTrainer(null, '2026-08-31', '08:00', '10:00', bloques, permisos)).toBeNull();
  });
});

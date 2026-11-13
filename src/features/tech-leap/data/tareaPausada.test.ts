import { describe, expect, it } from 'vitest';
import {
  ESTADOS_TAREA_TECH_LEAP, ESTADO_TAREA_TECH_LEAP_STYLES, calcularMetricasTareasTechLeap, esTareaTechLeapVencida, estiloEstadoTarea, formatVencimientoRelativo,
  type TareaTechLeap,
} from './tareasTechLeapData';

const enDias = (dias: number) => {
  const f = new Date();
  f.setDate(f.getDate() + dias);
  return `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, '0')}-${String(f.getDate()).padStart(2, '0')}`;
};

const tarea = (extra: Partial<TareaTechLeap> = {}): TareaTechLeap => ({
  id: 't1', titulo: 'Llamar a Acme', entidadTipo: 'General', prioridad: 'Media', estado: 'Pendiente', responsable: 'ana@campuslands.com', creadoPor: 'ana@campuslands.com',
  fechaVencimiento: enDias(-5), createdAt: new Date(), ...extra,
});

describe('estado «Pausada» de las tareas', () => {
  it('es un estado más, entre En progreso y Completada, con su propio estilo', () => {
    expect(ESTADOS_TAREA_TECH_LEAP).toEqual(['Pendiente', 'En progreso', 'Pausada', 'Completada']);
    expect(ESTADO_TAREA_TECH_LEAP_STYLES.Pausada.badge).toContain('amber');
    expect(estiloEstadoTarea('Pausada')).toBe(ESTADO_TAREA_TECH_LEAP_STYLES.Pausada);
  });

  it('una tarea pausada no está vencida aunque su fecha ya pasó; una pendiente con la misma fecha sí', () => {
    expect(esTareaTechLeapVencida(tarea({ estado: 'Pausada' }))).toBe(false);
    expect(esTareaTechLeapVencida(tarea({ estado: 'Pendiente' }))).toBe(true);
    expect(esTareaTechLeapVencida(tarea({ estado: 'En progreso' }))).toBe(true);
  });

  it('en el tablero dice «Pausada» en vez de «Vencida hace N días»', () => {
    expect(formatVencimientoRelativo(tarea({ estado: 'Pausada' }))).toBe('Pausada');
    expect(formatVencimientoRelativo(tarea({ estado: 'Pendiente' }))).toBe('Vencida hace 5 días');
  });

  it('las pausadas no suman a las vencidas, a las pendientes ni a las en progreso', () => {
    const m = calcularMetricasTareasTechLeap([tarea({ estado: 'Pausada' }), tarea({ id: 't2' })]);
    expect(m).toMatchObject({ totalVencidas: 1, totalPendientes: 1, totalEnProgreso: 0 });
  });
});

import { describe, expect, it } from 'vitest';
import { estiloEstadoTarea, estiloPrioridadTarea, ESTADO_TAREA_TECH_LEAP_STYLES, PRIORIDAD_TAREA_TECH_LEAP_STYLES } from './tareasTechLeapData';

describe('estilos de una tarea, también con datos que ya no existen', () => {
  it('cada prioridad y cada estado válidos devuelven su propio estilo', () => {
    for (const [prioridad, estilo] of Object.entries(PRIORIDAD_TAREA_TECH_LEAP_STYLES)) expect(estiloPrioridadTarea(prioridad)).toBe(estilo);
    for (const [estado, estilo] of Object.entries(ESTADO_TAREA_TECH_LEAP_STYLES)) expect(estiloEstadoTarea(estado)).toBe(estilo);
  });

  it('una prioridad desconocida se muestra como Media y un estado desconocido, como Pendiente', () => {
    for (const rara of ['Inventada', '', 'alta', 'URGENTE']) expect(estiloPrioridadTarea(rara)).toBe(PRIORIDAD_TAREA_TECH_LEAP_STYLES.Media);
    for (const raro of ['En curso', '', 'completada']) expect(estiloEstadoTarea(raro)).toBe(ESTADO_TAREA_TECH_LEAP_STYLES.Pendiente);
  });
});

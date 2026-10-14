import { describe, expect, it } from 'vitest';
import { CONFIG_ASISTENTE_AREAS, type AreaAsistente } from './asistenteAreasData';

const AREAS: AreaAsistente[] = ['fullservice', 'ia-academy', 'hubux'];

describe('configuración del asistente por áreas', () => {
  it('hay exactamente tres áreas, cada una con su nombre, su alcance y su placeholder', () => {
    expect(Object.keys(CONFIG_ASISTENTE_AREAS).sort()).toEqual([...AREAS].sort());
    expect(CONFIG_ASISTENTE_AREAS.fullservice.nombre).toBe('FullService');
    expect(CONFIG_ASISTENTE_AREAS['ia-academy'].nombre).toBe('IA Academy');
    expect(CONFIG_ASISTENTE_AREAS.hubux.nombre).toBe('Hubux');
    for (const area of AREAS) {
      expect(CONFIG_ASISTENTE_AREAS[area].alcance.length, area).toBeGreaterThan(10);
      expect(CONFIG_ASISTENTE_AREAS[area].placeholder.length, area).toBeGreaterThan(10);
    }
  });

  it('cada área tiene preguntas sugeridas propias y sin repetirse, y ninguna menciona datos de otra área', () => {
    const ajenas: Record<AreaAsistente, RegExp> = {
      fullservice: /formaci|estudiante|sesi[oó]n|espacio|agendamiento|candidato|vacante/i,
      'ia-academy': /factura|recaudo|proyecto|espacio|agendamiento|candidato|vacante/i,
      hubux: /factura|recaudo|proyecto|formaci|estudiante|sesi[oó]n|candidato|vacante/i,
    };
    for (const area of AREAS) {
      const { sugeridas } = CONFIG_ASISTENTE_AREAS[area];
      expect(sugeridas.length, area).toBe(4);
      expect(new Set(sugeridas).size, area).toBe(sugeridas.length);
      for (const pregunta of sugeridas) expect(pregunta, `${area}: ${pregunta}`).not.toMatch(ajenas[area]);
    }
  });
});

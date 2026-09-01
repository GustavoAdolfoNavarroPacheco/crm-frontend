import { describe, it, expect } from 'vitest';
import { IA_TOOLS_CATALOG, CATEGORIAS_IA_TOOLS } from './iaToolsData';

describe('Herramientas de IA & Catálogo Curricular', () => {
  it('contiene herramientas en todas las categorías oficiales', () => {
    expect(CATEGORIAS_IA_TOOLS.length).toBe(6);

    CATEGORIAS_IA_TOOLS.forEach((cat) => {
      const toolsInCat = IA_TOOLS_CATALOG.filter((t) => t.category === cat);
      expect(toolsInCat.length).toBeGreaterThan(0);
    });
  });

  it('cada herramienta cuenta con estructura modular por niveles y duración', () => {
    IA_TOOLS_CATALOG.forEach((tool) => {
      expect(tool.id).toBeTruthy();
      expect(tool.name).toBeTruthy();
      expect(tool.provider).toBeTruthy();
      expect(tool.objective).toBeTruthy();
      expect(tool.totalHours).toBeTruthy();

      expect(tool.levels.length).toBeGreaterThanOrEqual(2);
      tool.levels.forEach((level) => {
        expect(level.name).toBeTruthy();
        expect(level.duration).toBeTruthy();
        expect(level.sections.length).toBeGreaterThan(0);
        level.sections.forEach((sec) => {
          expect(sec.title).toBeTruthy();
          expect(sec.description).toBeTruthy();
          expect(sec.hours).toBeTruthy();
        });
      });
    });
  });

  it('cada herramienta cuenta con una ruta rápida (FastTrack) bien definida', () => {
    IA_TOOLS_CATALOG.forEach((tool) => {
      expect(tool.fastTrack).toBeDefined();
      expect(tool.fastTrack.objective).toBeTruthy();
      expect(tool.fastTrack.total).toBeTruthy();
      expect(tool.fastTrack.blocks.length).toBeGreaterThan(0);
    });
  });

});

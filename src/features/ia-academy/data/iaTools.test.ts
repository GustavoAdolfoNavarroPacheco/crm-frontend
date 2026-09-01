import { describe, it, expect } from 'vitest';
import {
  IA_TOOLS_CATALOG,
  CATEGORIAS_IA_TOOLS,
  PROMPT_TEMPLATES,
} from './iaToolsData';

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

  it('las plantillas de Prompt Studio contienen variables estructuradas', () => {
    expect(PROMPT_TEMPLATES.length).toBeGreaterThanOrEqual(3);

    PROMPT_TEMPLATES.forEach((tmpl) => {
      expect(tmpl.id).toBeTruthy();
      expect(tmpl.titulo).toBeTruthy();
      expect(tmpl.variables.length).toBeGreaterThan(0);

      tmpl.variables.forEach((v) => {
        expect(tmpl.prompt).toContain(`{{${v}}}`);
      });
    });
  });

  it('la compilación de un prompt reemplaza correctamente los placeholders', () => {
    const syllabusTmpl = PROMPT_TEMPLATES.find((t) => t.id === 'diseno_syllabus')!;
    expect(syllabusTmpl).toBeDefined();

    let compiled = syllabusTmpl.prompt;
    const values: Record<string, string> = {
      Tema: 'Deep Learning',
      'Empresa/Sector': 'Salud',
      'Nivel (Básico/Avanzado)': 'Avanzado',
      'Horas Totales': '30',
    };

    Object.entries(values).forEach(([k, v]) => {
      compiled = compiled.replaceAll(`{{${k}}}`, v);
    });

    expect(compiled).toContain('Deep Learning');
    expect(compiled).toContain('Salud');
    expect(compiled).toContain('30 horas');
    expect(compiled).not.toContain('{{Tema}}');
  });
});

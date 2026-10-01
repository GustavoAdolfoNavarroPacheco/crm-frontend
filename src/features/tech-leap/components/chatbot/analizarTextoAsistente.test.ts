import { describe, expect, it } from 'vitest';
import { analizarTexto } from './analizarTextoAsistente';
import { etiquetaDia } from '../../data/chatbotTechLeapFormato';

describe('analizarTexto', () => {
  it('reconoce títulos, viñetas y listas numeradas', () => {
    const b = analizarTexto('**Resumen**\n- Primera\n1. Paso uno');
    expect(b).toEqual([
      { tipo: 'titulo', texto: 'Resumen' },
      { tipo: 'vineta', texto: 'Primera' },
      { tipo: 'numero', n: '1', texto: 'Paso uno' },
    ]);
  });

  it('agrupa filas «Etiqueta: valor» consecutivas en un solo panel de datos', () => {
    const b = analizarTexto('Estado: Abierta\nCiudad: Cali');
    expect(b).toEqual([{ tipo: 'datos', filas: [{ etiqueta: 'Estado', valor: 'Abierta' }, { etiqueta: 'Ciudad', valor: 'Cali' }] }]);
  });

  it('descarta espacios al inicio, al final y repetidos', () => {
    const b = analizarTexto('\nHola\n\n\nAdiós\n');
    expect(b.map((x) => x.tipo)).toEqual(['parrafo', 'espacio', 'parrafo']);
  });
});

describe('etiquetaDia', () => {
  it('distingue hoy y ayer', () => {
    const hoy = new Date();
    const ayer = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - 1, 12);
    expect(etiquetaDia(hoy)).toBe('Hoy');
    expect(etiquetaDia(ayer)).toBe('Ayer');
  });
});

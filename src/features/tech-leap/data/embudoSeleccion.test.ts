import { describe, expect, it } from 'vitest';
import { resumirEmbudoSeleccion, type EstadoPostulacion, type Postulacion } from './postulacionesData';

const post = (id: string, estado: EstadoPostulacion, historial: EstadoPostulacion[]): Postulacion => ({
  id,
  candidatoId: id,
  candidatoNombre: id,
  candidatoDocumento: '1',
  vacanteId: 'v1',
  vacanteTitulo: 'React',
  empresaNombre: 'Acme',
  estado,
  fechaPostulacion: '2026-09-01',
  historialEstados: historial.map((e, i) => ({ id: `${id}-${i}`, estado: e, fecha: '2026-09-01', responsable: 'a@b.co' })),
  createdAt: '2026-09-01',
});

describe('resumirEmbudoSeleccion', () => {
  it('cuenta por historial: quien pasó por una etapa sigue contando aunque luego salga del proceso', () => {
    const embudo = resumirEmbudoSeleccion([
      post('solo-identificado', 'Identificado', ['Identificado']),
      post('rechazado-tras-entrevista', 'No seleccionado', ['Identificado', 'Presentado a empresa', 'En entrevista', 'No seleccionado']),
      post('retirado-en-prueba', 'Retirado', ['Presentado a empresa', 'En entrevista', 'En prueba técnica', 'Retirado']),
      post('vinculado', 'Vinculado', ['Presentado a empresa', 'En entrevista', 'Seleccionado', 'Vinculado']),
      post('seleccionado-sin-historial', 'Seleccionado', []),
    ]);
    expect(embudo).toEqual({ presentados: 4, entrevistados: 3, enPruebaTecnica: 1, seleccionados: 2, vinculados: 1 });
  });
});

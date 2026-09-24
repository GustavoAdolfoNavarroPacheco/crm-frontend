import { describe, expect, it } from 'vitest';
import { resumirPostulados, resumirProcesosCandidato, type Postulacion } from './postulacionesData';

const post = (vacanteId: string, candidatoNombre: string, estado: Postulacion['estado']): Postulacion => ({
  id: `${vacanteId}-${candidatoNombre}`,
  candidatoId: candidatoNombre,
  candidatoNombre,
  candidatoDocumento: '1',
  vacanteId,
  vacanteTitulo: 'React',
  empresaNombre: 'Acme',
  estado,
  fechaPostulacion: '',
  historialEstados: [],
  createdAt: '',
});

describe('resumirPostulados', () => {
  it('cuenta, muestra el avance más relevante y las iniciales de los más avanzados', () => {
    const r = resumirPostulados([
      post('v1', 'Esteban Pardo (prueba)', 'No seleccionado'),
      post('v1', 'Daniela Rojas', 'Presentado a empresa'),
      post('v1', 'Ana Ruiz (prueba)', 'En entrevista'),
      post('v1', 'Carlos Mejía', 'En entrevista'),
    ]).get('v1')!;
    expect(r.total).toBe(4);
    expect(r.avance).toBe('2 en entrevista');
    expect(r.iniciales).toEqual(['AR', 'CM', 'DR']);
  });

  it('agrupa los estados iniciales como preselección y pluraliza', () => {
    expect(resumirPostulados([post('v', 'A B', 'Identificado'), post('v', 'C D', 'Validado')]).get('v')?.avance).toBe('2 en preselección');
    expect(resumirPostulados([post('v', 'A B', 'Seleccionado')]).get('v')?.avance).toBe('1 seleccionado');
  });

  it('sin candidatos activos cuando todos quedaron fuera', () => {
    expect(resumirPostulados([post('v', 'A B', 'Retirado'), post('v', 'C D', 'No seleccionado')]).get('v')?.avance).toBe('Sin candidatos activos');
  });
});

describe('resumirProcesosCandidato', () => {
  const deCandidato = (candidatoId: string, vacanteId: string, estado: Postulacion['estado']) => ({ ...post(vacanteId, candidatoId, estado), candidatoId });

  it('separa activas (más avanzada primero) de la vinculación y descarta las cerradas', () => {
    const r = resumirProcesosCandidato([
      deCandidato('c1', 'v1', 'Validado'),
      deCandidato('c1', 'v2', 'En entrevista'),
      deCandidato('c1', 'v3', 'No seleccionado'),
      deCandidato('c2', 'v4', 'Vinculado'),
    ]);
    expect(r.get('c1')?.activas.map((p) => p.vacanteId)).toEqual(['v2', 'v1']);
    expect(r.get('c1')?.vinculada).toBeUndefined();
    expect(r.get('c2')?.activas).toEqual([]);
    expect(r.get('c2')?.vinculada?.vacanteId).toBe('v4');
  });
});

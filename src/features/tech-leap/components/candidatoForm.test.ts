import { describe, expect, it } from 'vitest';
import type { Candidato } from '../data/candidatosData';
import { EMPTY_FORM, formDeCandidato, parcheCandidato } from './candidatoForm';

const candidato = (extra: Partial<Candidato> = {}): Candidato => ({
  id: 'c1',
  nombreCompleto: 'Ana Ruiz',
  experiencia: '3 años en backend',
  habilidadesTecnicas: 'React',
  disponibilidad: 'Inmediata',
  createdAt: '2026-09-01T00:00:00.000Z',
  ...extra,
} as Candidato);

const formulario = {
  ...EMPTY_FORM,
  nombreCompleto: '  Ana Ruiz  ',
  documento: '1020304050',
  email: ' ana@correo.com ',
  telefono: ' 3001234567 ',
  experiencia: ' 3 años ',
  habilidadesTecnicas: ' React ',
  disponibilidad: ' Inmediata ',
  resultadosEvaluacion: ' Aprobó la prueba ',
  observaciones: '   ',
  experienciaAnios: '2',
  movilidad: '' as const,
  fechaIngresoEtapaElectiva: '2026-09-01',
};

describe('formDeCandidato', () => {
  it('sin datos personales el documento queda vacío en vez de «undefined»', () => {
    const { documento } = formDeCandidato(candidato());
    expect(documento).toBe('');
  });

  it('con datos personales copia el documento guardado', () => {
    expect(formDeCandidato(candidato({ documento: '555' })).documento).toBe('555');
  });
});

describe('parcheCandidato', () => {
  it('con datos personales incluye el principal y los datos recortados, sin documento', () => {
    const p = parcheCandidato(formulario, { verDatosPersonales: true, hojaVidaUrl: 'https://x/cv.pdf', hojaVidaNombre: 'cv.pdf' });
    expect(p).toMatchObject({
      nombreCompleto: 'Ana Ruiz',
      experiencia: '3 años',
      email: 'ana@correo.com',
      telefono: '3001234567',
      resultadosEvaluacion: 'Aprobó la prueba',
      hojaVidaUrl: 'https://x/cv.pdf',
      hojaVidaNombre: 'cv.pdf',
      experienciaAnios: 2,
      movilidad: null,
    });
    expect(p).not.toHaveProperty('documento');
    expect(p.observaciones).toBeUndefined();
  });

  it('sin datos personales no incluye ninguna clave sensible, aunque el formulario tenga valores', () => {
    const p = parcheCandidato(formulario, { verDatosPersonales: false, hojaVidaUrl: 'https://x/cv.pdf', hojaVidaNombre: 'cv.pdf' });
    for (const clave of ['documento', 'email', 'telefono', 'hojaVidaUrl', 'hojaVidaNombre', 'resultadosEvaluacion', 'observaciones', 'soportes']) {
      expect(p).not.toHaveProperty(clave);
    }
    expect(p).toMatchObject({ nombreCompleto: 'Ana Ruiz', experienciaAnios: 2, disponibilidad: 'Inmediata' });
  });

  it('años vacíos se guardan como null para poder borrarlos', () => {
    expect(parcheCandidato({ ...formulario, experienciaAnios: '' }, { verDatosPersonales: false }).experienciaAnios).toBeNull();
    expect(parcheCandidato({ ...formulario, experienciaAnios: '0' }, { verDatosPersonales: false }).experienciaAnios).toBe(0);
  });
});

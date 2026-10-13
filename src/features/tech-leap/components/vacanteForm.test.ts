import { describe, expect, it } from 'vitest';
import type { Vacante } from '../data/vacantesData';
import { EMPTY_FORM, formDeVacante, parcheVacante } from './vacanteForm';

const vacante = (extra: Partial<Vacante> = {}): Vacante => ({
  id: 'v1',
  oportunidadId: 'o1',
  titulo: 'Desarrollador Backend',
  perfilRequerido: 'Backend con Node.js y PostgreSQL, 3 años de experiencia',
  modalidadTrabajo: 'Remoto',
  tipoVinculacion: 'Staffing',
  fechaEsperadaInicio: '2026-11-01',
  cantidadVacantes: 2,
  estado: 'Abierta',
  responsable: 'ana@campuslands.com',
  ...extra,
} as Vacante);

describe('formDeVacante', () => {
  it('copia los datos guardados al formulario, con respaldo para los opcionales ausentes', () => {
    const f = formDeVacante(vacante());
    expect(f).toMatchObject({ titulo: 'Desarrollador Backend', modalidadTrabajo: 'Remoto', cantidadVacantes: 2, salarioPresupuesto: 0, duracionEstimada: '', observaciones: '', jornada: '', areasRequeridas: [], tecnologiasDeseables: [] });
  });

  it('en vacantes anteriores propone tecnologías y años leídos del perfil en texto', () => {
    const f = formDeVacante(vacante());
    expect(f.tecnologiasRequeridas.length).toBeGreaterThan(0);
    expect(f.experienciaMinimaAnios).toBe('3');
  });

  it('si la vacante ya trae sus requisitos, no los pisa con lo inferido', () => {
    const f = formDeVacante(vacante({ tecnologiasRequeridas: ['react'], experienciaMinimaAnios: 5 }));
    expect(f.tecnologiasRequeridas).toEqual(['react']);
    expect(f.experienciaMinimaAnios).toBe('5');
  });
});

describe('parcheVacante', () => {
  const base = { ...EMPTY_FORM, titulo: '  Título  ', responsable: 'a@x.com', fechaEsperadaInicio: ' 2026-12-01 ', perfilRequerido: ' perfil ' };

  it('recorta los textos y convierte los vacíos en `null` (así se borran de Firestore, no se ignoran)', () => {
    const p = parcheVacante({ ...base, observaciones: '   ', duracionEstimada: '', salarioPresupuesto: 0, jornada: '' }, true);
    expect(p).toMatchObject({ titulo: 'Título', fechaEsperadaInicio: '2026-12-01', perfilRequerido: 'perfil', observaciones: null, duracionEstimada: null, salarioPresupuesto: null, jornada: null });
  });

  it('conserva los valores con contenido', () => {
    const p = parcheVacante({ ...base, observaciones: ' nota ', duracionEstimada: ' 6 meses ', salarioPresupuesto: 5000000, jornada: 'completa' as never }, true);
    expect(p).toMatchObject({ observaciones: 'nota', duracionEstimada: '6 meses', salarioPresupuesto: 5000000, jornada: 'completa' });
  });

  it('la cantidad nunca baja de 1 y los años vacíos son `null` (0 años sí es un valor)', () => {
    expect(parcheVacante({ ...base, cantidadVacantes: 0 }, true).cantidadVacantes).toBe(1);
    expect(parcheVacante({ ...base, cantidadVacantes: 4 }, true).cantidadVacantes).toBe(4);
    expect(parcheVacante({ ...base, experienciaMinimaAnios: '' }, true).experienciaMinimaAnios).toBeNull();
    expect(parcheVacante({ ...base, experienciaMinimaAnios: '0' }, true).experienciaMinimaAnios).toBe(0);
    expect(parcheVacante({ ...base, experienciaMinimaAnios: '4' }, true).experienciaMinimaAnios).toBe(4);
  });

  it('sin permiso sobre el salario no lo envía, así el guardado no lo toca', () => {
    const sinPermiso = parcheVacante({ ...base, salarioPresupuesto: 5000000 }, false);
    expect(sinPermiso).not.toHaveProperty('salarioPresupuesto');
    expect(sinPermiso).toMatchObject({ titulo: 'Título', responsable: 'a@x.com' });
  });

  it('con permiso sobre el salario lo envía, y 0 lo borra (null)', () => {
    expect(parcheVacante({ ...base, salarioPresupuesto: 5000000 }, true)).toMatchObject({ salarioPresupuesto: 5000000 });
    expect(parcheVacante({ ...base, salarioPresupuesto: 0 }, true)).toMatchObject({ salarioPresupuesto: null });
  });

  it('ida y vuelta: abrir y guardar sin cambios no altera los datos de la vacante', () => {
    const v = vacante({ observaciones: 'nota', duracionEstimada: '6 meses', salarioPresupuesto: 4000000, tecnologiasRequeridas: ['react'], experienciaMinimaAnios: 2 });
    const p = parcheVacante(formDeVacante(v), true);
    expect(p).toMatchObject({ titulo: v.titulo, estado: v.estado, responsable: v.responsable, cantidadVacantes: 2, observaciones: 'nota', duracionEstimada: '6 meses', salarioPresupuesto: 4000000, tecnologiasRequeridas: ['react'], experienciaMinimaAnios: 2 });
  });
});

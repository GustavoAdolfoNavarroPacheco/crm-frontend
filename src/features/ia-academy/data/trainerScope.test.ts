import { describe, it, expect } from 'vitest';
import {
  resolveTrainerScope,
  filterFormacionesByScope,
  filterEstudiantesByScope,
  TrainerScope,
} from './trainerScope';
import { Formacion } from './formacionesData';
import { Estudiante } from './estudiantesData';
import { UsuarioIaAcademy } from './usuariosIaAcademyData';

describe('Trainer Scope & Access Restrictions', () => {
  const formacionesMock: Formacion[] = [
    {
      id: 'f1',
      nombre: 'IA para Desarrolladores',
      estado: 'En ejecución',
      dinero: 5000000,
      tipoOrganizacion: 'Empresa',
      fechaInicio: '01/08/2026',
      fechaFin: '30/08/2026',
      trainer: 'Jorge Cristancho',
      horasRealizadas: 20,
      horasTotales: 40,
      plan: 'Personalizado',
    },
    {
      id: 'f2',
      nombre: 'Prompt Engineering Avanzado',
      estado: 'Planificada',
      dinero: 3500000,
      tipoOrganizacion: 'Empresa',
      fechaInicio: '10/09/2026',
      fechaFin: '30/09/2026',
      trainer: 'Juan Florez',
      horasRealizadas: 0,
      horasTotales: 30,
      plan: 'Personalizado',
    },
  ];

  const estudiantesMock: Estudiante[] = [
    {
      id: 'e1',
      nombre: 'Carlos Perez',
      correo: 'carlos@empresa.com',
      cedula: '1098765432',
      empresa: 'Tech Corp',
      subCompania: 'Dev',
      estado: 'Activo',
      plan: 'Personalizado',
      formacionNombre: 'IA para Desarrolladores',
      inscritoDesde: '01/08/2026',
      fechaFinalizacion: '30/08/2026',
      totalSesiones: 10,
    },
    {
      id: 'e2',
      nombre: 'Maria Gomez',
      correo: 'maria@empresa.com',
      cedula: '1098765433',
      empresa: 'Data Corp',
      subCompania: 'Data',
      estado: 'Activo',
      plan: 'Personalizado',
      formacionNombre: 'Prompt Engineering Avanzado',
      inscritoDesde: '10/09/2026',
      fechaFinalizacion: '30/09/2026',
      totalSesiones: 8,
    },
  ];

  const usuariosIaAcademyMock: UsuarioIaAcademy[] = [
    {
      id: 'u1',
      nombre: 'Jorge Cristancho',
      correo: 'jorge.cristancho@campuslands.com',
      rol: 'Trainer',
      estado: 'Activo',
      ultimoIngreso: '—',
      creado: '01 de ago de 2026',
    },
    {
      id: 'u2',
      nombre: 'Alexandra Villamizar',
      correo: 'alexandra.villamizar@campuslands.com',
      rol: 'Admin',
      estado: 'Activo',
      ultimoIngreso: '—',
      creado: '01 de ago de 2026',
    },
  ];

  it('resuelve alcance global para administradores DEV, CEO o Coordinación', () => {
    const scopeDev = resolveTrainerScope({ email: 'dev@campuslands.com' }, ['dev'], []);
    expect(scopeDev.isRestrictedTrainer).toBe(false);
    expect(scopeDev.canViewAll).toBe(true);
    expect(scopeDev.trainerName).toBeNull();

    const scopeCeo = resolveTrainerScope({ email: 'ceo@campuslands.com' }, ['ceo'], []);
    expect(scopeCeo.isRestrictedTrainer).toBe(false);
    expect(scopeCeo.canViewAll).toBe(true);
  });

  it('resuelve alcance global para administradores de IA Academy por correo', () => {
    const scopeAdmin = resolveTrainerScope(
      { email: 'alexandra.villamizar@campuslands.com' },
      ['ia-academy'],
      usuariosIaAcademyMock,
    );
    expect(scopeAdmin.isRestrictedTrainer).toBe(false);
    expect(scopeAdmin.canViewAll).toBe(true);
    expect(scopeAdmin.trainerName).toBeNull();
  });

  it('resuelve alcance restringido cuando el usuario tiene rol Trainer en ia_academy_usuarios', () => {
    const scopeTrainer = resolveTrainerScope(
      { email: 'jorge.cristancho@campuslands.com' },
      ['ia-academy'],
      usuariosIaAcademyMock,
    );
    expect(scopeTrainer.isRestrictedTrainer).toBe(true);
    expect(scopeTrainer.canViewAll).toBe(false);
    expect(scopeTrainer.trainerName).toBe('Jorge Cristancho');
  });

  it('filtra correctamente las formaciones según el alcance del trainer', () => {
    const scopeAdmin: TrainerScope = {
      isRestrictedTrainer: false,
      canViewAll: true,
      trainerName: null,
      userEmail: 'admin@test.com',
    };
    expect(filterFormacionesByScope(formacionesMock, scopeAdmin)).toHaveLength(2);

    const scopeJorge: TrainerScope = {
      isRestrictedTrainer: true,
      canViewAll: false,
      trainerName: 'Jorge Cristancho',
      userEmail: 'jorge@test.com',
    };
    const formacionesJorge = filterFormacionesByScope(formacionesMock, scopeJorge);
    expect(formacionesJorge).toHaveLength(1);
    expect(formacionesJorge[0].nombre).toBe('IA para Desarrolladores');
  });

  it('filtra correctamente los estudiantes inscritos en los cursos del trainer', () => {
    const scopeJorge: TrainerScope = {
      isRestrictedTrainer: true,
      canViewAll: false,
      trainerName: 'Jorge Cristancho',
      userEmail: 'jorge@test.com',
    };

    const estudiantesJorge = filterEstudiantesByScope(estudiantesMock, formacionesMock, scopeJorge);
    expect(estudiantesJorge).toHaveLength(1);
    expect(estudiantesJorge[0].nombre).toBe('Carlos Perez');
  });
});

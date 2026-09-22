import { describe, it, expect } from 'vitest';
import {
  calcularMetricasEstudiante,
  calcularMetricasFormacion,
  generarCSVMatrizAsistencia,
} from './asistenciaStore';
import { RegistroAsistencia } from './asistenciaData';
import { Estudiante } from './estudiantesData';
import { Sesion } from './formacionesData';

describe('Asistencia Data & Matrix Logic', () => {
  const estudiantes: Estudiante[] = [
    {
      id: 'e1',
      nombre: 'Carlos Perez',
      cedula: '1098765432',
      telefono: '3001234567',
      correo: 'carlos@empresa.com',
      empresa: 'Tech Corp',
      subCompania: 'IT',
      estado: 'En formación',
      plan: 'Booster',
      inscritoDesde: '2026-08-01',
      fechaFinalizacion: null,
      formacionesCount: 1,
      formacionNombre: 'AI Mastery',
      cargo: 'Developer',
    },
    {
      id: 'e2',
      nombre: 'Maria Gomez',
      cedula: '1098765433',
      telefono: '3007654321',
      correo: 'maria@empresa.com',
      empresa: 'Tech Corp',
      subCompania: 'Data',
      estado: 'En formación',
      plan: 'Booster',
      inscritoDesde: '2026-08-01',
      fechaFinalizacion: null,
      formacionesCount: 1,
      formacionNombre: 'AI Mastery',
      cargo: 'Analyst',
    },
  ];

  const sesiones: Sesion[] = [
    {
      id: 's1',
      formacionId: 'f1',
      estado: 'Realizada',
      modalidad: 'Virtual',
      nombre: 'Sesión 1 - Fundamentos',
      descripcion: 'Intro',
      fecha: '31 ago 2026',
      horaInicio: '08:00',
      horaFin: '10:00',
      responsable: 'Jorge Cristancho',
      participantesActuales: 2,
      participantesCapacidad: 20,
      ubicacion: 'Teams',
    },
    {
      id: 's2',
      formacionId: 'f1',
      estado: 'Realizada',
      modalidad: 'Virtual',
      nombre: 'Sesión 2 - Casos de uso',
      descripcion: 'Avanzado',
      fecha: '2 sep 2026',
      horaInicio: '08:00',
      horaFin: '10:00',
      responsable: 'Jorge Cristancho',
      participantesActuales: 2,
      participantesCapacidad: 20,
      ubicacion: 'Teams',
    },
  ];

  const registros: RegistroAsistencia[] = [
    { id: 's1_e1', sesionId: 's1', estudianteId: 'e1', presente: true },
    { id: 's2_e1', sesionId: 's2', estudianteId: 'e1', presente: true },
    { id: 's1_e2', sesionId: 's1', estudianteId: 'e2', presente: true },
    { id: 's2_e2', sesionId: 's2', estudianteId: 'e2', presente: false }, // Ausente
  ];

  it('calcula métricas individuales por estudiante correctamente', () => {
    const sesionIds = ['s1', 's2'];

    // Carlos: 2 de 2 asistencias (100%)
    const metricasCarlos = calcularMetricasEstudiante('e1', sesionIds, registros);
    expect(metricasCarlos.totalSesiones).toBe(2);
    expect(metricasCarlos.asistencias).toBe(2);
    expect(metricasCarlos.inasistencias).toBe(0);
    expect(metricasCarlos.porcentaje).toBe(100);

    // Maria: 1 de 2 asistencias (50%)
    const metricasMaria = calcularMetricasEstudiante('e2', sesionIds, registros);
    expect(metricasMaria.totalSesiones).toBe(2);
    expect(metricasMaria.asistencias).toBe(1);
    expect(metricasMaria.inasistencias).toBe(1);
    expect(metricasMaria.porcentaje).toBe(50);
  });

  it('calcula métricas consolidadas de la formación e identifica estudiantes en riesgo', () => {
    const metricasFormacion = calcularMetricasFormacion(estudiantes, sesiones, registros);

    expect(metricasFormacion.totalEstudiantes).toBe(2);
    expect(metricasFormacion.totalSesiones).toBe(2);
    // Promedio de 100% y 50% = 75%
    expect(metricasFormacion.porcentajePromedio).toBe(75);
    expect(metricasFormacion.totalAsistenciasRegistradas).toBe(3);
    // Maria tiene 50% (< 60%), por tanto está en riesgo
    expect(metricasFormacion.estudiantesEnRiesgo).toBe(1);
  });

  it('genera un CSV estructurado y protegido contra fórmulas', () => {
    const estudianteConFormula: Estudiante = {
      ...estudiantes[0],
      id: 'e3',
      nombre: '=CMD|calc!A0', // Intento de inyección de fórmula
    };

    const csv = generarCSVMatrizAsistencia(
      'AI Mastery 2026',
      [estudianteConFormula, estudiantes[1]],
      sesiones,
      registros,
    );

    // Debe contener las cabeceras
    expect(csv).toContain('"Documento","Nombre Completo","Correo Electrónico"');
    // La columna Documento sale de la cédula del estudiante (antes leía un campo inexistente
    // y exportaba "N/A" para todos).
    expect(csv).toContain('"1098765433"');
    expect(csv).toContain('"31 ago 2026 - Sesión 1 - Fundamentos"');
    expect(csv).toContain('"2 sep 2026 - Sesión 2 - Casos de uso"');

    // Debe neutralizar la fórmula con apóstrofe
    expect(csv).toContain("\"'=CMD|calc!A0\"");

    // Debe contener las columnas de asistencia
    expect(csv).toContain('"Presente"');
    expect(csv).toContain('"Ausente"');
  });

  it('maneja listas vacías de estudiantes o sesiones sin fallar', () => {
    const metricasVacias = calcularMetricasFormacion([], [], []);
    expect(metricasVacias.totalEstudiantes).toBe(0);
    expect(metricasVacias.porcentajePromedio).toBe(0);
    expect(metricasVacias.estudiantesEnRiesgo).toBe(0);
  });
});

import { describe, it, expect } from 'vitest';
import {
  calcularMetricasCrm,
  generarChecklistInicial,
  formatMonedaCop,
  OportunidadCrm,
  ETAPAS_OPORTUNIDAD,
} from './crmOportunidadesData';

describe('CRM Oportunidades & Pipeline Logic', () => {
  const mockOportunidades: OportunidadCrm[] = [
    {
      id: 'op_1',
      nombre: 'Taller IA Generativa',
      empresa: 'Tech Corp',
      contactoNombre: 'Carlos Gómez',
      contactoEmail: 'carlos@tech.com',
      valorEstimado: 10000000,
      etapa: 'Identificación',
      probabilidad: 'Baja',
      plan: 'In-Company',
      horasEstimadas: 20,
      personasCount: 15,
      fechaEstimadaCierre: '15/09/2026',
      checklist: [],
      bitacora: [],
      createdAt: '2026-08-31T10:00:00.000Z',
    },
    {
      id: 'op_2',
      nombre: 'Diplomado Prompt Engineering',
      empresa: 'Data Corp',
      contactoNombre: 'Laura Pérez',
      contactoEmail: 'laura@data.com',
      valorEstimado: 20000000,
      etapa: 'Propuesta',
      probabilidad: 'Media',
      plan: 'Personalizado',
      horasEstimadas: 40,
      personasCount: 25,
      fechaEstimadaCierre: '30/09/2026',
      checklist: [],
      bitacora: [],
      createdAt: '2026-08-31T10:05:00.000Z',
    },
    {
      id: 'op_3',
      nombre: 'Masterclass Directiva',
      empresa: 'Finance Group',
      contactoNombre: 'Pedro Morales',
      contactoEmail: 'pedro@finance.com',
      valorEstimado: 15000000,
      etapa: 'Ganada',
      probabilidad: 'Ganada',
      plan: 'Masterclass',
      horasEstimadas: 10,
      personasCount: 30,
      fechaEstimadaCierre: '30/08/2026',
      checklist: [],
      bitacora: [],
      createdAt: '2026-08-31T10:10:00.000Z',
    },
    {
      id: 'op_4',
      nombre: 'Capacitación Básica',
      empresa: 'Small Biz',
      contactoNombre: 'Ana Rivas',
      contactoEmail: 'ana@small.com',
      valorEstimado: 5000000,
      etapa: 'Perdida',
      probabilidad: 'Perdida',
      motivoPerdida: 'Presupuesto',
      plan: 'In-Company',
      horasEstimadas: 10,
      personasCount: 5,
      fechaEstimadaCierre: '20/08/2026',
      checklist: [],
      bitacora: [],
      createdAt: '2026-08-31T10:15:00.000Z',
    },
  ];

  it('calcula métricas de pipeline activo, ganados y perdidos con precisión', () => {
    const metricas = calcularMetricasCrm(mockOportunidades);

    expect(metricas.cantidadOportunidades).toBe(4);
    // Pipeline activo = op_1 (10M) + op_2 (20M) = 30M
    expect(metricas.totalPipelineActivo).toBe(30000000);
    // Ganado = op_3 (15M)
    expect(metricas.totalGanado).toBe(15000000);
    expect(metricas.cantidadGanadas).toBe(1);
    // Perdido = op_4 (5M)
    expect(metricas.totalPerdido).toBe(5000000);
    expect(metricas.cantidadPerdidas).toBe(1);

    // Tasa de conversión: 1 ganada de 2 cerradas = 50%
    expect(metricas.tasaConversion).toBe(50);

    // Ticket promedio: 15M / 1 = 15M
    expect(metricas.ticketPromedio).toBe(15000000);
  });

  it('agrupa montos y cantidades por cada una de las 7 etapas', () => {
    const metricas = calcularMetricasCrm(mockOportunidades);

    expect(metricas.porEtapa['Identificación'].cantidad).toBe(1);
    expect(metricas.porEtapa['Identificación'].totalValor).toBe(10000000);

    expect(metricas.porEtapa['Propuesta'].cantidad).toBe(1);
    expect(metricas.porEtapa['Propuesta'].totalValor).toBe(20000000);

    expect(metricas.porEtapa['Ganada'].cantidad).toBe(1);
    expect(metricas.porEtapa['Ganada'].totalValor).toBe(15000000);

    expect(metricas.porEtapa['Perdida'].cantidad).toBe(1);
    expect(metricas.porEtapa['Perdida'].totalValor).toBe(5000000);

    expect(metricas.porEtapa['Primer Contacto'].cantidad).toBe(0);
    expect(metricas.porEtapa['Primer Contacto'].totalValor).toBe(0);
  });

  it('genera checklist inicial estructurado por etapas', () => {
    const checklist = generarChecklistInicial();
    expect(checklist.length).toBeGreaterThanOrEqual(15);
    expect(checklist.every((item) => item.completada === false)).toBe(true);
    expect(checklist[0].etapa).toBe('Identificación');
  });

  it('formatea moneda COP sin decimales', () => {
    const formatted = formatMonedaCop(15000000);
    expect(formatted).toContain('15.000.000');
  });

  it('contiene las 7 etapas oficiales del embudo de ventas', () => {
    expect(ETAPAS_OPORTUNIDAD).toHaveLength(7);
    expect(ETAPAS_OPORTUNIDAD).toContain('Identificación');
    expect(ETAPAS_OPORTUNIDAD).toContain('Ganada');
    expect(ETAPAS_OPORTUNIDAD).toContain('Perdida');
  });
});

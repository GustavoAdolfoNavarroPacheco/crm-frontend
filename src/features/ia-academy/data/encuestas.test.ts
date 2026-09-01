import { describe, it, expect } from 'vitest';
import {
  calcularMetricasSatisfaccion,
  PREGUNTAS_ENCUESTA,
  RespuestaEncuesta,
} from './encuestasData';

describe('Encuestas de Satisfacción & NPS Logic', () => {
  const respuestasMock: RespuestaEncuesta[] = [
    {
      id: 'enc_1',
      formacionId: 'f1',
      formacionNombre: 'IA Academy Master',
      sesionId: 's1',
      sesionNombre: 'Sesión 1 - Intro',
      estudianteNombre: 'Carlos Gomez',
      q1SatisfaccionGeneral: 5,
      q2RelevanciaContenido: 5,
      q3EnfoquePedagogico: 5,
      q4AplicabilidadPractica: 5,
      q5RecomendacionNps: 10, // Promotor
      puntuacionPromedio: 5.0,
      comentarios: 'Excelente clase y contenido',
      fechaCreacion: '2026-08-31T10:00:00.000Z',
    },
    {
      id: 'enc_2',
      formacionId: 'f1',
      formacionNombre: 'IA Academy Master',
      sesionId: 's1',
      sesionNombre: 'Sesión 1 - Intro',
      estudianteNombre: 'Laura Perez',
      q1SatisfaccionGeneral: 4,
      q2RelevanciaContenido: 4,
      q3EnfoquePedagogico: 4,
      q4AplicabilidadPractica: 4,
      q5RecomendacionNps: 8, // Pasivo
      puntuacionPromedio: 4.0,
      comentarios: 'Muy buen taller',
      fechaCreacion: '2026-08-31T10:05:00.000Z',
    },
    {
      id: 'enc_3',
      formacionId: 'f1',
      formacionNombre: 'IA Academy Master',
      sesionId: 's1',
      sesionNombre: 'Sesión 1 - Intro',
      estudianteNombre: 'Pedro Morales',
      q1SatisfaccionGeneral: 2, // Alerta baja
      q2RelevanciaContenido: 3,
      q3EnfoquePedagogico: 2, // Alerta baja
      q4AplicabilidadPractica: 2,
      q5RecomendacionNps: 4, // Detractor
      puntuacionPromedio: 2.2,
      comentarios: 'Faltaron ejemplos prácticos',
      fechaCreacion: '2026-08-31T10:10:00.000Z',
    },
  ];

  it('calcula métricas consolidadas CSAT, promedios por dimensión y alertas', () => {
    const metricas = calcularMetricasSatisfaccion(respuestasMock);

    expect(metricas.totalRespuestas).toBe(3);
    // (5.0 + 4.0 + 2.2) / 3 = 3.733 -> 3.7
    expect(metricas.promedioGeneral).toBe(3.7);
    // Q1: (5 + 4 + 2)/3 = 3.666 -> 3.7
    expect(metricas.promedioSatisfaccion).toBe(3.7);
    // Q2: (5 + 4 + 3)/3 = 4.0
    expect(metricas.promedioContenido).toBe(4.0);
    // Q3: (5 + 4 + 2)/3 = 3.7
    expect(metricas.promedioPedagogia).toBe(3.7);
    // Q4: (5 + 4 + 2)/3 = 3.7
    expect(metricas.promedioAplicabilidad).toBe(3.7);

    // Debe detectar 1 respuesta con alerta baja (enc_3)
    expect(metricas.alertasBajas).toBe(1);
  });

  it('calcula el Net Promoter Score (NPS) correctamente', () => {
    const metricas = calcularMetricasSatisfaccion(respuestasMock);

    // 1 Promotor (10), 1 Pasivo (8), 1 Detractor (4)
    // % Promotores = 33%, % Detractores = 33% -> NPS = 0
    expect(metricas.porcentajePromotores).toBe(33);
    expect(metricas.porcentajePasivos).toBe(33);
    expect(metricas.porcentajeDetractores).toBe(33);
    expect(metricas.npsScore).toBe(0);
  });

  it('calcula la distribución de estrellas por calificación', () => {
    const metricas = calcularMetricasSatisfaccion(respuestasMock);

    // enc_1 (5), enc_2 (4), enc_3 (2)
    expect(metricas.distribucionEstrellas[5]).toBe(1);
    expect(metricas.distribucionEstrellas[4]).toBe(1);
    expect(metricas.distribucionEstrellas[2]).toBe(1);
    expect(metricas.distribucionEstrellas[1]).toBe(0);
  });

  it('maneja listas vacías de respuestas sin errores', () => {
    const metricasVacias = calcularMetricasSatisfaccion([]);
    expect(metricasVacias.totalRespuestas).toBe(0);
    expect(metricasVacias.promedioGeneral).toBe(0);
    expect(metricasVacias.npsScore).toBe(0);
    expect(metricasVacias.alertasBajas).toBe(0);
  });

  it('expone las 5 preguntas oficiales de satisfacción', () => {
    expect(PREGUNTAS_ENCUESTA).toHaveLength(5);
    expect(PREGUNTAS_ENCUESTA[0].key).toBe('q1SatisfaccionGeneral');
    expect(PREGUNTAS_ENCUESTA[4].key).toBe('q5RecomendacionNps');
  });
});

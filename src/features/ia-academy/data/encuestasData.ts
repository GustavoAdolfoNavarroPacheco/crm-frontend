export interface RespuestaEncuesta {
  id: string;
  formacionId: string;
  formacionNombre: string;
  sesionId?: string;
  sesionNombre?: string;
  estudianteId?: string;
  estudianteNombre?: string;
  estudianteDocumento?: string;
  estudianteCorreo?: string;
  // Calificaciones en escala 1 a 5
  q1SatisfaccionGeneral: number; // Satisfacción general con la formación
  q2RelevanciaContenido: number; // Claridad y relevancia de temas
  q3EnfoquePedagogico: number;   // Metodología y dominio del trainer
  q4AplicabilidadPractica: number; // Utilidad práctica para el trabajo
  q5RecomendacionNps: number;    // Escala 1 a 10 (NPS) o 1 a 5
  comentarios?: string;
  puntuacionPromedio: number;    // Promedio de las 5 preguntas
  fechaCreacion: string;         // ISO String
}

export interface MetricasSatisfaccion {
  totalRespuestas: number;
  promedioGeneral: number; // CSAT (1.0 a 5.0)
  npsScore: number;        // Net Promoter Score (-100 a +100)
  promedioSatisfaccion: number;
  promedioContenido: number;
  promedioPedagogia: number;
  promedioAplicabilidad: number;
  promedioRecomendacion: number;
  distribucionEstrellas: Record<number, number>; // 1: n, 2: n, 3: n, 4: n, 5: n
  alertasBajas: number;    // Calificaciones con promedio < 3.0 o respuestas <= 2
  porcentajePromotores: number;
  porcentajePasivos: number;
  porcentajeDetractores: number;
}

export const PREGUNTAS_ENCUESTA = [
  {
    key: 'q1SatisfaccionGeneral',
    titulo: '1. Satisfacción General',
    descripcion: '¿Qué tan satisfecho estás con la experiencia general de aprendizaje?',
    tipo: 'estrellas',
  },
  {
    key: 'q2RelevanciaContenido',
    titulo: '2. Calidad y Relevancia del Contenido',
    descripcion: '¿Los temas explicados fueron claros, actualizados y pertinentes?',
    tipo: 'estrellas',
  },
  {
    key: 'q3EnfoquePedagogico',
    titulo: '3. Dominio y Metodología del Trainer',
    descripcion: '¿El instructor demostró dominio del tema y facilitó la comprensión?',
    tipo: 'estrellas',
  },
  {
    key: 'q4AplicabilidadPractica',
    titulo: '4. Aplicabilidad Práctica',
    descripcion: '¿Podrás aplicar lo aprendido en tus proyectos o trabajo diario?',
    tipo: 'estrellas',
  },
  {
    key: 'q5RecomendacionNps',
    titulo: '5. Probabilidad de Recomendación (NPS)',
    descripcion: 'Del 1 al 10, ¿con qué probabilidad recomendarías esta formación a un colega?',
    tipo: 'nps',
  },
] as const;

/** Calcula métricas consolidadas de satisfacción, CSAT y NPS */
export function calcularMetricasSatisfaccion(respuestas: RespuestaEncuesta[]): MetricasSatisfaccion {
  if (respuestas.length === 0) {
    return {
      totalRespuestas: 0,
      promedioGeneral: 0,
      npsScore: 0,
      promedioSatisfaccion: 0,
      promedioContenido: 0,
      promedioPedagogia: 0,
      promedioAplicabilidad: 0,
      promedioRecomendacion: 0,
      distribucionEstrellas: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
      alertasBajas: 0,
      porcentajePromotores: 0,
      porcentajePasivos: 0,
      porcentajeDetractores: 0,
    };
  }

  let sumGeneral = 0;
  let sumQ1 = 0;
  let sumQ2 = 0;
  let sumQ3 = 0;
  let sumQ4 = 0;
  let sumQ5 = 0;
  let alertas = 0;

  let promotores = 0;
  let pasivos = 0;
  let detractores = 0;

  const distribucion: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };

  respuestas.forEach((r) => {
    sumGeneral += r.puntuacionPromedio;
    sumQ1 += r.q1SatisfaccionGeneral;
    sumQ2 += r.q2RelevanciaContenido;
    sumQ3 += r.q3EnfoquePedagogico;
    sumQ4 += r.q4AplicabilidadPractica;
    sumQ5 += r.q5RecomendacionNps;

    // Conteo de estrellas redondeado (1 a 5)
    const starRounded = Math.min(5, Math.max(1, Math.round(r.puntuacionPromedio)));
    distribucion[starRounded] = (distribucion[starRounded] || 0) + 1;

    // Alerta de baja calificación
    if (
      r.puntuacionPromedio < 3 ||
      r.q1SatisfaccionGeneral <= 2 ||
      r.q2RelevanciaContenido <= 2 ||
      r.q3EnfoquePedagogico <= 2
    ) {
      alertas += 1;
    }

    // Cálculo de NPS estándar (Escala 1 a 10)
    const npsVal = r.q5RecomendacionNps;
    if (npsVal >= 9) {
      promotores += 1;
    } else if (npsVal >= 7) {
      pasivos += 1;
    } else {
      detractores += 1;
    }
  });

  const total = respuestas.length;
  const pctPromotores = Math.round((promotores / total) * 100);
  const pctPasivos = Math.round((pasivos / total) * 100);
  const pctDetractores = Math.round((detractores / total) * 100);
  const npsScore = pctPromotores - pctDetractores;

  return {
    totalRespuestas: total,
    promedioGeneral: Number((sumGeneral / total).toFixed(1)),
    npsScore,
    promedioSatisfaccion: Number((sumQ1 / total).toFixed(1)),
    promedioContenido: Number((sumQ2 / total).toFixed(1)),
    promedioPedagogia: Number((sumQ3 / total).toFixed(1)),
    promedioAplicabilidad: Number((sumQ4 / total).toFixed(1)),
    promedioRecomendacion: Number((sumQ5 / total).toFixed(1)),
    distribucionEstrellas: distribucion,
    alertasBajas: alertas,
    porcentajePromotores: pctPromotores,
    porcentajePasivos: pctPasivos,
    porcentajeDetractores: pctDetractores,
  };
}

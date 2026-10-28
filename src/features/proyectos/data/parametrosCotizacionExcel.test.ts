import { describe, expect, it } from 'vitest';
import { PARAMETROS_COTIZACION_POR_DEFECTO as P, valorHoraRol } from './parametrosCotizacionData';

/**
 * Referencia: la hoja «Comultrasan Digital.xlsx» (Días de Trabajo por especialidad). Los números de abajo son los valores calculados que
 * guarda el propio archivo, no los de este código:
 *   · Valor Hora (columna P, filas 125-134)  = M / O123 × (1 + AIU), con M = básico × (1 + SS 18 % + prima 2,7/12) + bono + otros + costos fijos
 *     (520.000) + auxilio de transporte si el básico no pasa de 2 salarios mínimos.
 *   · Costo de un módulo (columna A)          = Σ (días del perfil × valor hora del perfil) × 8 horas.
 *   · Costo del proyecto (Y1 = W135)           = Σ de los módulos; precio (Y122) = costo ÷ 0,6 (margen 40 %).
 * Si esta prueba falla, el Cotizador de la web ya no da lo mismo que el Excel.
 */
const VALOR_HORA_EXCEL: Record<string, number> = {
  DB: 75301.51515151517,
  UX: 41232.05357142858,
  FM: 41232.05357142858,
  BS: 57751.51515151515,
  BM: 48615.63852813853,
  QA: 40073.44967532468,
  IM: 39693.57954545455,
  MS: 99839.01515151517,
  MM: 45959.32629870131,
  IA: 45030.75487012987,
};

/** Total de días por perfil de todo el proyecto (fila 121 del Excel). */
const DIAS_TOTALES_EXCEL: Record<string, number> = { DB: 8, UX: 5, FM: 12.5, BS: 35.5, BM: 8, QA: 3.5, IM: 7.5, MS: 0, MM: 0, IA: 41 };

const costo = (dias: Record<string, number>) => Object.entries(dias).reduce((suma, [rol, d]) => suma + d * P.jornada * valorHoraRol(rol, P), 0);

describe('Cotizador = hoja de cálculo «Comultrasan Digital»', () => {
  it('los parámetros por defecto son los de la hoja (carga 1,405; 156,369 horas; jornada 8; costos fijos; mínimo; auxilio; AIU 10 %)', () => {
    expect(P).toMatchObject({ cargaLaboral: 1 + 0.18 + 2.7 / 12, jornada: 8, costosFijos: 400000 + 120000, salarioMinimo: 1750905, auxilioTransporte: 249095, aiu: 0.1 });
    expect(P.horasMensuales).toBeCloseTo(40 * 4.2 * ((244 - 2) / 260), 10);
  });

  it.each(Object.entries(VALOR_HORA_EXCEL))('valor hora del perfil %s', (rol, esperado) => {
    expect(valorHoraRol(rol, P)).toBeCloseTo(esperado, 6);
  });

  it('módulos de la hoja: filas 2 a 5 (Estructura, UX, Implementación, Agente IA)', () => {
    expect(costo({ DB: 6 })).toBeCloseTo(3614472.727272728, 4);
    expect(costo({ UX: 5 })).toBeCloseTo(1649282.1428571432, 4);
    expect(costo({ IM: 6 })).toBeCloseTo(1905291.8181818184, 4);
    expect(costo({ DB: 2, IA: 6 })).toBeCloseTo(3366300.4761904767, 4);
  });

  it('un módulo con varios perfiles (fila 10 de la hoja: BS 4, QA 1,5, IA 6)', () => {
    expect(costo({ BS: 4, QA: 1.5, IA: 6 })).toBeCloseTo(4490406.114718615, 4);
  });

  it('costo total del proyecto = 48.378.374,60 y precio con 40 % de margen = 80.630.624,33', () => {
    const total = costo(DIAS_TOTALES_EXCEL);
    expect(total).toBeCloseTo(48378374.5995671, 3);
    expect(total / (1 - 40 / 100)).toBeCloseTo(80630624.33261184, 3);
  });
});

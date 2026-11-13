// Datos financieros de los proyectos y convenios de Red Campus (Fase 2): el presupuesto de cada proyecto (en un documento aparte, con lectura
// restringida) y los movimientos ejecutados (aportes recibidos, inversiones y desembolsos). Funciones puras: los montos son pesos colombianos
// enteros. firestore.rules no puede importar este código; reglas.test.ts comprueba que las listas de estados y tipos de las reglas coinciden.
//
// PROVISIONAL, a confirmar con el área: que el presupuesto lo elabora y valida Dirección Financiera sin otro aprobador, y la forma de medir la
// ejecución (lo desembolsado más lo invertido). El levantamiento solo dice que Dirección Financiera «valida y aprueba presupuestos y
// modificaciones financieras» (preg. 17 y 19).

export const ESTADOS_VALIDACION = ['En elaboración', 'Validado'] as const;
export type EstadoValidacion = (typeof ESTADOS_VALIDACION)[number];

export const TIPOS_MOVIMIENTO = ['Aporte recibido', 'Inversión', 'Desembolso'] as const;
export type TipoMovimiento = (typeof TIPOS_MOVIMIENTO)[number];

/** Tope de cordura de un monto (10 billones de pesos): evita errores de digitación como un cero de más repetido. */
export const MONTO_MAXIMO = 10_000_000_000_000;

/** Un monto en pesos: entero, no negativo y dentro del tope. Un presupuesto o un aporte pueden ser 0; un movimiento debe ser mayor que 0. */
export const montoValido = (monto: unknown): monto is number => typeof monto === 'number' && Number.isInteger(monto) && monto >= 0 && monto <= MONTO_MAXIMO;
export const montoDeMovimientoValido = (monto: unknown): monto is number => montoValido(monto) && monto > 0;

export interface Presupuesto {
  presupuestoTotal: number;
  aporteCampuslands: number;
  aporteAliado: number;
  aporteTerceros: number;
}

/** Cuánto está comprometido a aportar entre las tres partes. */
export const totalAportes = (p: Pick<Presupuesto, 'aporteCampuslands' | 'aporteAliado' | 'aporteTerceros'>): number => p.aporteCampuslands + p.aporteAliado + p.aporteTerceros;

/** Lo que falta por financiar del presupuesto (negativo si los aportes superan el presupuesto). */
export const faltantePorFinanciar = (p: Presupuesto): number => p.presupuestoTotal - totalAportes(p);

export interface MovimientoMonto {
  tipo: TipoMovimiento;
  monto: number;
}

export interface ResumenFinanciero {
  /** Lo que ya entró como aporte. */
  recibido: number;
  /** Lo que ya se gastó: inversiones más desembolsos. */
  ejecutado: number;
  /** Presupuesto menos lo ejecutado (negativo si se pasó). */
  saldo: number;
  /** Ejecutado sobre presupuesto, de 0 a más de 100 si se pasó; null si el presupuesto es 0. */
  porcentajeEjecutado: number | null;
  /** Se ejecutó más de lo presupuestado. */
  sobreejecutado: boolean;
}

/** Cómo va el proyecto en plata: lo recibido, lo ejecutado (inversiones y desembolsos), el saldo y el porcentaje ejecutado. */
export function resumenFinanciero(presupuestoTotal: number, movimientos: readonly MovimientoMonto[]): ResumenFinanciero {
  const suma = (tipos: readonly TipoMovimiento[]) => movimientos.filter((m) => tipos.includes(m.tipo)).reduce((total, m) => total + m.monto, 0);
  const recibido = suma(['Aporte recibido']);
  const ejecutado = suma(['Inversión', 'Desembolso']);
  return {
    recibido,
    ejecutado,
    saldo: presupuestoTotal - ejecutado,
    porcentajeEjecutado: presupuestoTotal > 0 ? Math.round((ejecutado / presupuestoTotal) * 100) : null,
    sobreejecutado: ejecutado > presupuestoTotal,
  };
}

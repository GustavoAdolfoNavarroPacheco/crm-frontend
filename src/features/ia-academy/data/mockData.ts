// Datos estáticos del Dashboard de IA Academy. Estructurados como objetos/arrays
// (no repetidos en JSX) para poder conectarlos a una API más adelante sin tocar
// los componentes de presentación.
//
// Los colores categóricos (donut, iconos de acciones, barras de "En foco") se
// toman de la paleta compartida de Métricas (CHART_COLORS) en vez de valores
// propios, para que este dashboard use la misma identidad visual que el resto
// de la app.
import { CHART_COLORS } from '@/lib/chartColors';

export interface TrainerHoras {
  nombre: string;
  porcentaje: number;
  color: string;
  /** Horas acumuladas en el período — detalle mostrado en el pop-up de la tarjeta. */
  horas: number;
  /** Estudiantes atendidos en el período — detalle mostrado en el pop-up de la tarjeta. */
  estudiantes: number;
}

// Reiniciado a 0 (sin registros) a pedido explícito. Copia de los valores anteriores en
// backups/ia-academy-datos-2026-08-27/mockData.ts.bak por si hace falta restaurarla.
export const TRAINERS_HORAS: TrainerHoras[] = [];

export interface FormacionActiva {
  nombre: string;
  sesionesCompletadas: number;
  sesionesTotales: number;
  /** Fecha de la próxima sesión, ya formateada (p. ej. "25 de ago") — detalle mostrado en el pop-up. */
  proximaSesion: string;
}

export const FORMACIONES_ACTIVAS: FormacionActiva[] = [];

/** % de avance de una formación (sin redondear) — cada consumidor decide su precisión. */
export function getFormacionAvance(f: FormacionActiva): number {
  return (f.sesionesCompletadas / f.sesionesTotales) * 100;
}

export const PERFORMANCE_SUMMARY = {
  avancePromedio: 0,
  activos: 0,
  sesionesRealizadas: 0,
  sesionesTotales: 0,
  ingresos: 0,
  clientes: 0,
  promedio: 0,
};

export interface QuickAction {
  key: string;
  nombre: string;
  descripcion: string;
  color: string;
}

export const QUICK_ACTIONS: QuickAction[] = [
  { key: 'nueva-formacion', nombre: 'Nueva Formación', descripcion: 'Crea una nueva formación', color: CHART_COLORS[0] }, // azul
  { key: 'nueva-sesion', nombre: 'Nueva Sesión', descripcion: 'Añade una sesión a una formación', color: CHART_COLORS[3] }, // morado
  { key: 'calendario', nombre: 'Calendario', descripcion: 'Organiza tu agenda', color: CHART_COLORS[6] }, // naranja
  { key: 'nuevo-estudiante', nombre: 'Nuevo Estudiante', descripcion: 'Crea un nuevo estudiante', color: CHART_COLORS[1] }, // verde
  { key: 'nueva-empresa', nombre: 'Nueva Empresa', descripcion: 'Crea una nueva empresa', color: CHART_COLORS[5] }, // rosa
];

export interface IngresoPeriodo {
  periodo: string;
  individual: number;
  empresa: number;
}

export const INGRESOS_DATA: IngresoPeriodo[] = [];

export interface IngresoCategoria {
  monto: number;
  porcentaje: number;
  costoPorParticipante: number;
  participantes: number;
}

export const INGRESOS_DETALLE: { individual: IngresoCategoria; empresa: IngresoCategoria } = {
  individual: { monto: 0, porcentaje: 0, costoPorParticipante: 0, participantes: 0 },
  empresa: { monto: 0, porcentaje: 0, costoPorParticipante: 0, participantes: 0 },
};

export interface FocusMetric {
  key: string;
  label: string;
  nombre: string;
  valor: number;
  detalle: string;
  progreso: number;
}

// Las 3 barras usan el color de marca por defecto (igual que Performance Hub):
// el color de una barra de progreso es el mismo en todo el dashboard, no varía
// por categoría.
export const FOCUS_METRICS: FocusMetric[] = [];

export interface PlanDistribucion {
  nombre: string;
  formaciones: number;
}

// Detalle del bloque "Tipo de plan" — Odyssey (15) coincide con el 60% del
// total ya mostrado en la tarjeta ("En Foco"): 15 / (15 + 10) = 60%.
export const PLANES_DISTRIBUCION: PlanDistribucion[] = [];

export interface ClienteEstado {
  key: string;
  nombre: string;
  cantidad: number;
  color: string;
}

// Snapshot actual de clientes por estado (no es un embudo histórico: un
// cliente está en un único estado, no "pasó" por todos). Base: 199 clientes.
export const CLIENTES_ESTADOS: ClienteEstado[] = [];

function findEstadoCantidad(key: string): number {
  return CLIENTES_ESTADOS.find((e) => e.key === key)?.cantidad ?? 0;
}

export function getClientesTotal(): number {
  return CLIENTES_ESTADOS.reduce((acc, e) => acc + e.cantidad, 0);
}

/** % de un estado sobre el total de clientes (sin redondear). */
export function getEstadoPorcentaje(estado: ClienteEstado): number {
  const total = getClientesTotal();
  return total > 0 ? (estado.cantidad / total) * 100 : 0;
}

/** Conversión: formados sobre el total de clientes. */
export function getConversion(): number {
  const total = getClientesTotal();
  return total > 0 ? (findEstadoCantidad('formados') / total) * 100 : 0;
}

/** Clientes que ya avanzaron más allá de "Interesado" — denominador de finalización y pérdida. */
function getClientesAccionables(): number {
  return getClientesTotal() - findEstadoCantidad('interesados');
}

/** Finalización: formados sobre clientes accionables (ya avanzaron más allá de interesado). */
export function getFinalizacion(): number {
  const accionables = getClientesAccionables();
  return accionables > 0 ? (findEstadoCantidad('formados') / accionables) * 100 : 0;
}

/** Pérdida: retirados + desertó sobre clientes accionables. */
export function getPerdida(): number {
  const accionables = getClientesAccionables();
  return accionables > 0
    ? ((findEstadoCantidad('retirados') + findEstadoCantidad('deserto')) / accionables) * 100
    : 0;
}

export const RESUMEN_SUMMARY = {
  conversion: Math.round(getConversion() * 10) / 10,
  conversionLabel: 'Interesados vs formados',
  modalidad: '0 horas',
  modalidadLabel: 'Formato principal',
  sesiones: '0 sesiones',
};

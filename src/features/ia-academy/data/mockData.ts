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

export const TRAINERS_HORAS: TrainerHoras[] = [
  { nombre: 'Juan Florez', porcentaje: 40, color: CHART_COLORS[0], horas: 81.5, estudiantes: 75 }, // azul
  { nombre: 'Santiago Laguado', porcentaje: 32, color: CHART_COLORS[3], horas: 65.5, estudiantes: 2 }, // morado
  { nombre: 'Jorge Cristancho', porcentaje: 28, color: CHART_COLORS[1], horas: 58, estudiantes: 71 }, // verde
];

export interface FormacionActiva {
  nombre: string;
  sesionesCompletadas: number;
  sesionesTotales: number;
  /** Fecha de la próxima sesión, ya formateada (p. ej. "25 de ago") — detalle mostrado en el pop-up. */
  proximaSesion: string;
}

export const FORMACIONES_ACTIVAS: FormacionActiva[] = [
  { nombre: 'CJ - Formación Zona Franca Grupo 1', sesionesCompletadas: 3, sesionesTotales: 4, proximaSesion: '25 de ago' },
  { nombre: 'Claude IA - Consuegra VIP', sesionesCompletadas: 5, sesionesTotales: 9, proximaSesion: '25 de ago' },
  { nombre: 'Mapeñalosa', sesionesCompletadas: 5, sesionesTotales: 12, proximaSesion: '27 de ago' },
];

/** % de avance de una formación (sin redondear) — cada consumidor decide su precisión. */
export function getFormacionAvance(f: FormacionActiva): number {
  return (f.sesionesCompletadas / f.sesionesTotales) * 100;
}

export const PERFORMANCE_SUMMARY = {
  avancePromedio: 25.1,
  activos: 10,
  sesionesRealizadas: 18,
  sesionesTotales: 66,
  ingresos: 22_600_000,
  clientes: 199,
  promedio: 4.9,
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

export const INGRESOS_DATA: IngresoPeriodo[] = [
  { periodo: 'ago de 26', individual: 0, empresa: 22_600_000 },
];

export interface IngresoCategoria {
  monto: number;
  porcentaje: number;
  costoPorParticipante: number;
  participantes: number;
}

export const INGRESOS_DETALLE: { individual: IngresoCategoria; empresa: IngresoCategoria } = {
  individual: { monto: 0, porcentaje: 0, costoPorParticipante: 0, participantes: 0 },
  empresa: { monto: 22_600_000, porcentaje: 100, costoPorParticipante: 0, participantes: 36 },
};

export interface FocusMetric {
  key: string;
  label: string;
  nombre: string;
  valor: number;
  detalle: string;
  progreso: number;
  color: string;
}

export const FOCUS_METRICS: FocusMetric[] = [
  { key: 'rol-top', label: 'ROL TOP', nombre: 'OPERATIVO', valor: 17, detalle: '50% del total', progreso: 50, color: CHART_COLORS[0] }, // azul
  { key: 'tipo-plan', label: 'TIPO DE PLAN', nombre: 'Odyssey', valor: 15, detalle: '60% del total', progreso: 60, color: CHART_COLORS[4] }, // cian
  { key: 'gratuitas', label: 'GRATUITAS', nombre: '34 formaciones', valor: 34, detalle: '10% sobre la base disponible', progreso: 10, color: CHART_COLORS[1] }, // verde
];

export const RESUMEN_SUMMARY = {
  conversion: 18.1,
  conversionLabel: 'Interesados vs formados',
  modalidad: '8 horas',
  modalidadLabel: 'Formato principal',
  sesiones: '31 sesiones',
};

export const DASHBOARD_PERIODO = 'Agosto 2026';

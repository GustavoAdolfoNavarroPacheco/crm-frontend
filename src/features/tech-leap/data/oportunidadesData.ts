// Pipeline comercial de Tech Leap — arquitectura adaptada de crmOportunidadesData.ts (IA
// Academy), con dos diferencias deliberadas: 1) la Empresa se referencia por `empresaId` real
// (no texto libre) porque Tech Leap reutiliza el apartado Empresas ya existente, y 2) no se
// incluye "probabilidad" — en el original nunca alimentaba el cálculo de métricas (solo
// decoraba la tarjeta), así que aquí se omite en vez de copiar un campo que no aporta.

import { EstadoTechLeap } from '@/types/techLeap';
import { ETAPAS_OPORTUNIDAD_ACTIVAS as ETAPAS_ACTIVAS_REGLAS, DIAS_SIN_MOVIMIENTO_TECH_LEAP as DIAS_SIN_MOVIMIENTO_REGLAS } from '../reglas/alertas';

export type EtapaOportunidadTechLeap =
  | 'Identificada'
  | 'Requerimiento levantado'
  | 'En gestión'
  | 'Perfiles enviados'
  | 'En entrevistas'
  | 'En negociación'
  | 'Ganada'
  | 'Perdida'
  | 'Pausada';

export const ETAPAS_OPORTUNIDAD_TECH_LEAP: EtapaOportunidadTechLeap[] = [
  'Identificada',
  'Requerimiento levantado',
  'En gestión',
  'Perfiles enviados',
  'En entrevistas',
  'En negociación',
  'Ganada',
  'Perdida',
  'Pausada',
];

/** Etapas en las que una Oportunidad sigue "viva" (ni ganada ni perdida) — usado por Reportes
 * (KPI "sin movimiento") y por el Dashboard (feed "Requiere tu atención") para detectar
 * oportunidades estancadas. Ambos deben mirar exactamente el mismo criterio. */
export const ETAPAS_OPORTUNIDAD_ACTIVAS = new Set<EtapaOportunidadTechLeap>([...ETAPAS_ACTIVAS_REGLAS] as EtapaOportunidadTechLeap[]);

/** Días sin actualizar (`updatedAt`/`createdAt`) para considerar una Oportunidad o Vacante
 * activa como "sin movimiento" / estancada. Un solo umbral compartido entre Reportes y el
 * Dashboard. */
export const DIAS_SIN_MOVIMIENTO_TECH_LEAP = DIAS_SIN_MOVIMIENTO_REGLAS;

/** Etapas en las que termina (o se detiene) una oportunidad: el tablero las resume aparte en vez de
 * dedicarles una columna a cada una. */
export const ETAPAS_RESULTADO_TECH_LEAP: EtapaOportunidadTechLeap[] = ['Ganada', 'Perdida', 'Pausada'];

export type ModalidadVinculacion = 'Aprendiz SENA' | 'Talent Pool' | 'Staffing';

export const MODALIDADES_VINCULACION: ModalidadVinculacion[] = ['Aprendiz SENA', 'Talent Pool', 'Staffing'];

/** Fuente por la que llegó el contacto inicial con la empresa — alimenta el KPI "desempeño por
 * canal de prospección" de Reportes (§8.2/§10 de la especificación). Lista genérica inicial;
 * se ajusta si no calza con cómo trabaja realmente el área. */
export type CanalProspeccionTechLeap = 'Referido' | 'LinkedIn' | 'Llamada en frío' | 'Feria/Evento' | 'Página web' | 'Otro';

export const CANALES_PROSPECCION_TECH_LEAP: CanalProspeccionTechLeap[] = [
  'Referido', 'LinkedIn', 'Llamada en frío', 'Feria/Evento', 'Página web', 'Otro',
];

export interface ChecklistItemTechLeap {
  id: string;
  etapa: EtapaOportunidadTechLeap;
  tarea: string;
  completada: boolean;
  fechaCompletada?: string;
}

export interface NotaBitacoraTechLeap {
  id: string;
  fecha: string;
  usuario: string;
  comentario: string;
}

export interface OportunidadTechLeap {
  id: string;
  nombre: string;
  empresaId: string;
  /** Desnormalizado desde Empresa al crear, para no depender de un join al listar/filtrar. */
  empresaNombre: string;
  contactoNombre: string;
  contactoEmail: string;
  contactoTelefono?: string;
  /** A quién se le asignó esta oportunidad — alimenta el KPI "resultados por responsable" de
   * Reportes (§8.2). Por defecto, quien la crea; reasignable desde el detalle. */
  responsable: string;
  canalProspeccion?: CanalProspeccionTechLeap;
  modalidad: ModalidadVinculacion;
  /** Sensible: vive en `tech_leap_oportunidades_valores` (ver coleccionesSensibles.ts). Solo llega al store si el
   * usuario puede ver valores comerciales. */
  valorEstimado?: number;
  /** Estimación aproximada de perfiles a cubrir, dada en el levantamiento inicial — el desglose
   * formal por Vacante llega en el siguiente incremento del módulo. */
  cantidadPerfilesEstimada?: number;
  etapa: EtapaOportunidadTechLeap;
  fechaEstimadaCierre: string;
  fechaCierreReal?: string;
  motivoPerdida?: string;
  /** Estado de relación de la EMPRESA con Tech Leap (prospecto → cliente activo), independiente
   * de `etapa` (que es el avance de ESTA oportunidad puntual) — una empresa puede seguir siendo
   * "cliente activo" mucho después de que una oportunidad concreta ya se cerró. Vive aquí (y no
   * en Empresa, el apartado general) porque es un dato exclusivo de Tech Leap. */
  estadoTechLeap?: EstadoTechLeap;
  observaciones?: string;
  checklist: ChecklistItemTechLeap[];
  bitacora: NotaBitacoraTechLeap[];
  createdAt: string;
  updatedAt?: string;
}

export const ETAPA_TECH_LEAP_COLOR: Record<EtapaOportunidadTechLeap, { badge: string; border: string; bg: string; text: string }> = {
  Identificada: {
    badge: 'border-slate-400/40 bg-slate-500/10 text-slate-700 dark:text-slate-300',
    border: 'border-slate-300 dark:border-slate-700',
    bg: 'bg-slate-500/5',
    text: 'text-slate-700 dark:text-slate-300',
  },
  'Requerimiento levantado': {
    badge: 'border-blue-400/40 bg-blue-500/10 text-blue-700 dark:text-blue-300',
    border: 'border-blue-300 dark:border-blue-700',
    bg: 'bg-blue-500/5',
    text: 'text-blue-700 dark:text-blue-300',
  },
  'En gestión': {
    badge: 'border-cyan-400/40 bg-cyan-500/10 text-cyan-700 dark:text-cyan-300',
    border: 'border-cyan-300 dark:border-cyan-700',
    bg: 'bg-cyan-500/5',
    text: 'text-cyan-700 dark:text-cyan-300',
  },
  'Perfiles enviados': {
    badge: 'border-indigo-400/40 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300',
    border: 'border-indigo-300 dark:border-indigo-700',
    bg: 'bg-indigo-500/5',
    text: 'text-indigo-700 dark:text-indigo-300',
  },
  'En entrevistas': {
    badge: 'border-purple-400/40 bg-purple-500/10 text-purple-700 dark:text-purple-300',
    border: 'border-purple-300 dark:border-purple-700',
    bg: 'bg-purple-500/5',
    text: 'text-purple-700 dark:text-purple-300',
  },
  'En negociación': {
    badge: 'border-amber-400/40 bg-amber-500/10 text-amber-700 dark:text-amber-300',
    border: 'border-amber-300 dark:border-amber-700',
    bg: 'bg-amber-500/5',
    text: 'text-amber-700 dark:text-amber-300',
  },
  Ganada: {
    badge: 'border-emerald-400/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
    border: 'border-emerald-300 dark:border-emerald-700',
    bg: 'bg-emerald-500/5',
    text: 'text-emerald-700 dark:text-emerald-300',
  },
  Perdida: {
    badge: 'border-rose-400/40 bg-rose-500/10 text-rose-700 dark:text-rose-300',
    border: 'border-rose-300 dark:border-rose-700',
    bg: 'bg-rose-500/5',
    text: 'text-rose-700 dark:text-rose-300',
  },
  Pausada: {
    badge: 'border-zinc-400/40 bg-zinc-500/10 text-zinc-700 dark:text-zinc-300',
    border: 'border-zinc-300 dark:border-zinc-700',
    bg: 'bg-zinc-500/5',
    text: 'text-zinc-700 dark:text-zinc-300',
  },
};

export const ETAPA_TECH_LEAP_COLOR_FALLBACK = {
  badge: 'border-muted-foreground/30 bg-muted text-muted-foreground',
  border: 'border-muted-foreground/30',
  bg: 'bg-muted/40',
  text: 'text-muted-foreground',
};

export const CHECKLIST_DEFAULT_ETAPAS_TECH_LEAP: { etapa: EtapaOportunidadTechLeap; tareas: string[] }[] = [
  {
    etapa: 'Identificada',
    tareas: ['Investigar la necesidad de talento de la empresa', 'Identificar interlocutor clave (RRHH / líder técnico)'],
  },
  {
    etapa: 'Requerimiento levantado',
    tareas: [
      'Registrar perfil requerido, conocimientos técnicos y experiencia',
      'Definir modalidad de vinculación (SENA / Talent Pool / Staffing)',
      'Confirmar presupuesto y fecha esperada de inicio',
    ],
  },
  {
    etapa: 'En gestión',
    tareas: ['Buscar y validar candidatos con el equipo de Talento', 'Preseleccionar perfiles que cumplan el requerimiento'],
  },
  {
    etapa: 'Perfiles enviados',
    tareas: ['Presentar los perfiles preseleccionados a la empresa'],
  },
  {
    etapa: 'En entrevistas',
    tareas: ['Coordinar entrevistas y pruebas técnicas', 'Dar seguimiento a los resultados de cada etapa'],
  },
  {
    etapa: 'En negociación',
    tareas: ['Confirmar el candidato seleccionado y las condiciones finales', 'Validar la modalidad final de vinculación'],
  },
  {
    etapa: 'Ganada',
    tareas: ['Registrar la(s) vacante(s) formales', 'Iniciar el proceso de formalización'],
  },
];

export function generarChecklistInicialTechLeap(): ChecklistItemTechLeap[] {
  const items: ChecklistItemTechLeap[] = [];
  CHECKLIST_DEFAULT_ETAPAS_TECH_LEAP.forEach((grupo) => {
    grupo.tareas.forEach((tarea, index) => {
      items.push({
        id: `${grupo.etapa.toLowerCase().replace(/\s+/g, '_')}_${index + 1}`,
        etapa: grupo.etapa,
        tarea,
        completada: false,
      });
    });
  });
  return items;
}

/** Datos para crear una oportunidad. `checklist`, `bitacora` y `createdAt` los genera `crearOportunidadTechLeap`. */
export type NuevaOportunidadTechLeap = Omit<OportunidadTechLeap, 'id' | 'checklist' | 'bitacora' | 'createdAt'>;

/** ¿La oportunidad está a cargo de esta persona? Compara el responsable con su correo sin distinguir mayúsculas. Base de la «Vista comercial». */
export function esOportunidadDe(oportunidad: Pick<OportunidadTechLeap, 'responsable'>, email: string | null | undefined): boolean {
  return !!email && (oportunidad.responsable || '').trim().toLowerCase() === email.trim().toLowerCase();
}

export interface MetricasTechLeap {
  totalPipelineActivo: number;
  totalGanado: number;
  totalPerdido: number;
  cantidadOportunidades: number;
  cantidadGanadas: number;
  cantidadPerdidas: number;
  tasaConversion: number;
  ticketPromedio: number;
  porEtapa: Record<EtapaOportunidadTechLeap, { cantidad: number; totalValor: number }>;
}

export function calcularMetricasTechLeap(oportunidades: OportunidadTechLeap[]): MetricasTechLeap {
  let totalPipelineActivo = 0;
  let totalGanado = 0;
  let totalPerdido = 0;
  let cantidadGanadas = 0;
  let cantidadPerdidas = 0;

  const porEtapa = ETAPAS_OPORTUNIDAD_TECH_LEAP.reduce((acc, etapa) => {
    acc[etapa] = { cantidad: 0, totalValor: 0 };
    return acc;
  }, {} as Record<EtapaOportunidadTechLeap, { cantidad: number; totalValor: number }>);

  oportunidades.forEach((op) => {
    const v = op.valorEstimado || 0;
    if (porEtapa[op.etapa]) {
      porEtapa[op.etapa].cantidad += 1;
      porEtapa[op.etapa].totalValor += v;
    }
    if (op.etapa === 'Ganada') {
      totalGanado += v;
      cantidadGanadas += 1;
    } else if (op.etapa === 'Perdida') {
      totalPerdido += v;
      cantidadPerdidas += 1;
    } else {
      totalPipelineActivo += v;
    }
  });

  const cerradas = cantidadGanadas + cantidadPerdidas;
  const tasaConversion = cerradas > 0 ? Math.round((cantidadGanadas / cerradas) * 100) : 0;
  const ticketPromedio = cantidadGanadas > 0 ? Math.round(totalGanado / cantidadGanadas) : 0;

  return {
    totalPipelineActivo,
    totalGanado,
    totalPerdido,
    cantidadOportunidades: oportunidades.length,
    cantidadGanadas,
    cantidadPerdidas,
    tasaConversion,
    ticketPromedio,
    porEtapa,
  };
}

export function formatMonedaCop(valor: number): string {
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  }).format(valor);
}

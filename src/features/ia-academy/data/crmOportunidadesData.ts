export type EtapaOportunidad =
  | 'Identificación'
  | 'Primer Contacto'
  | 'Reunión'
  | 'Propuesta'
  | 'Negociación'
  | 'Ganada'
  | 'Perdida';

export type ProbabilidadOportunidad = 'Baja' | 'Media' | 'Alta' | 'Ganada' | 'Perdida';

export type RolDecisionContacto = 'Estratégico' | 'Táctico' | 'Operativo' | 'Tomador de Decisión';

export interface ChecklistItem {
  id: string;
  etapa: EtapaOportunidad;
  tarea: string;
  completada: boolean;
  fechaCompletada?: string;
  comentario?: string;
}

export interface NotaBitacora {
  id: string;
  fecha: string;
  usuario: string;
  comentario: string;
}

export interface OportunidadCrm {
  id: string;
  nombre: string;
  empresa: string;
  contactoId?: string;
  contactoNombre: string;
  contactoEmail: string;
  contactoTelefono?: string;
  valorEstimado: number;
  etapa: EtapaOportunidad;
  probabilidad: ProbabilidadOportunidad;
  plan: string;
  horasEstimadas: number;
  personasCount: number;
  fechaEstimadaCierre: string; // DD/MM/YYYY o ISO
  fechaCierreReal?: string;
  motivoPerdida?: string;
  observaciones?: string;
  checklist: ChecklistItem[];
  bitacora: NotaBitacora[];
  convertidaAFormacion?: boolean;
  formacionIdCreada?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface ContactoCrm {
  id: string;
  nombre: string;
  documento?: string;
  correo: string;
  telefono: string;
  empresa: string;
  cargo: string;
  rolDecision: RolDecisionContacto;
  esTomadorDecision: boolean;
  cumpleanos?: string; // DD/MM
  activo: boolean;
  createdAt: string;
}

export const ETAPAS_OPORTUNIDAD: EtapaOportunidad[] = [
  'Identificación',
  'Primer Contacto',
  'Reunión',
  'Propuesta',
  'Negociación',
  'Ganada',
  'Perdida',
];

export const PROBABILIDADES_OPORTUNIDAD: ProbabilidadOportunidad[] = ['Baja', 'Media', 'Alta', 'Ganada', 'Perdida'];

export const ROLES_DECISION_CONTACTO: RolDecisionContacto[] = [
  'Tomador de Decisión',
  'Estratégico',
  'Táctico',
  'Operativo',
];

export const ETAPA_COLOR: Record<EtapaOportunidad, { badge: string; border: string; bg: string; text: string }> = {
  Identificación: {
    badge: 'border-slate-400/40 bg-slate-500/10 text-slate-700 dark:text-slate-300',
    border: 'border-slate-300 dark:border-slate-700',
    bg: 'bg-slate-500/5',
    text: 'text-slate-700 dark:text-slate-300',
  },
  'Primer Contacto': {
    badge: 'border-blue-400/40 bg-blue-500/10 text-blue-700 dark:text-blue-300',
    border: 'border-blue-300 dark:border-blue-700',
    bg: 'bg-blue-500/5',
    text: 'text-blue-700 dark:text-blue-300',
  },
  Reunión: {
    badge: 'border-indigo-400/40 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300',
    border: 'border-indigo-300 dark:border-indigo-700',
    bg: 'bg-indigo-500/5',
    text: 'text-indigo-700 dark:text-indigo-300',
  },
  Propuesta: {
    badge: 'border-amber-400/40 bg-amber-500/10 text-amber-700 dark:text-amber-300',
    border: 'border-amber-300 dark:border-amber-700',
    bg: 'bg-amber-500/5',
    text: 'text-amber-700 dark:text-amber-300',
  },
  Negociación: {
    badge: 'border-purple-400/40 bg-purple-500/10 text-purple-700 dark:text-purple-300',
    border: 'border-purple-300 dark:border-purple-700',
    bg: 'bg-purple-500/5',
    text: 'text-purple-700 dark:text-purple-300',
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
};

// Estilo de respaldo para una etapa que no coincide con ninguna clave conocida (p. ej. datos
// legados o corregidos manualmente en Firestore) — evita un crash por `undefined.badge`.
export const ETAPA_COLOR_FALLBACK = {
  badge: 'border-muted-foreground/30 bg-muted text-muted-foreground',
  border: 'border-muted-foreground/30',
  bg: 'bg-muted/40',
  text: 'text-muted-foreground',
};

export const PROBABILIDAD_CONFIG: Record<ProbabilidadOportunidad, { porcentaje: number; color: string }> = {
  Baja: { porcentaje: 20, color: 'text-slate-600 dark:text-slate-400' },
  Media: { porcentaje: 50, color: 'text-amber-700 dark:text-amber-400' },
  Alta: { porcentaje: 80, color: 'text-blue-700 dark:text-blue-400' },
  Ganada: { porcentaje: 100, color: 'text-emerald-700 dark:text-emerald-400' },
  Perdida: { porcentaje: 0, color: 'text-rose-700 dark:text-rose-400' },
};

export const CHECKLIST_DEFAULT_ETAPAS: { etapa: EtapaOportunidad; tareas: string[] }[] = [
  {
    etapa: 'Identificación',
    tareas: ['Investigación del cliente y sector', 'Identificar interlocutor clave', 'Definir necesidad inicial de formación'],
  },
  {
    etapa: 'Primer Contacto',
    tareas: ['Envío de presentación de IA Academy', 'Llamada o correo de prospección', 'Agendar sesión de diagnóstico'],
  },
  {
    etapa: 'Reunión',
    tareas: ['Reunión de levantamiento de requerimientos', 'Dimensionar número de participantes y horas', 'Definir modalidad (Presencial/Virtual)'],
  },
  {
    etapa: 'Propuesta',
    tareas: ['Elaborar cotización formal y propuesta técnica', 'Enviar propuesta comercial al tomador de decisión', 'Presentar alcance del programa formativo'],
  },
  {
    etapa: 'Negociación',
    tareas: ['Ajuste de presupuesto y condiciones de pago', 'Revisión jurídica/contrato', 'Aprobación de orden de compra o carta de compromiso'],
  },
  {
    etapa: 'Ganada',
    tareas: ['Firmar acuerdo comercial', 'Crear formación en plataforma', 'Asignar trainer y fijar cronograma'],
  },
];

export function generarChecklistInicial(): ChecklistItem[] {
  const items: ChecklistItem[] = [];
  CHECKLIST_DEFAULT_ETAPAS.forEach((grupo) => {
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

export interface MetricasCrm {
  totalPipelineActivo: number;
  totalGanado: number;
  totalPerdido: number;
  cantidadOportunidades: number;
  cantidadGanadas: number;
  cantidadPerdidas: number;
  tasaConversion: number; // Porcentaje
  ticketPromedio: number;
  porEtapa: Record<EtapaOportunidad, { cantidad: number; totalValor: number }>;
}

export function calcularMetricasCrm(oportunidades: OportunidadCrm[]): MetricasCrm {
  let totalPipelineActivo = 0;
  let totalGanado = 0;
  let totalPerdido = 0;
  let cantidadGanadas = 0;
  let cantidadPerdidas = 0;

  const porEtapa: Record<EtapaOportunidad, { cantidad: number; totalValor: number }> = {
    Identificación: { cantidad: 0, totalValor: 0 },
    'Primer Contacto': { cantidad: 0, totalValor: 0 },
    Reunión: { cantidad: 0, totalValor: 0 },
    Propuesta: { cantidad: 0, totalValor: 0 },
    Negociación: { cantidad: 0, totalValor: 0 },
    Ganada: { cantidad: 0, totalValor: 0 },
    Perdida: { cantidad: 0, totalValor: 0 },
  };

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

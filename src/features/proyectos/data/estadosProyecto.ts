export interface EstadoProyectoItem {
  value: string;
  label: string;
  shortLabel: string;
  step: number | null;
  grupo: 'flujo' | 'especial';
  dotColor: string;
  badgeColor: string;
  description: string;
}

export const ESTADOS_PROYECTO_ORDENADOS: EstadoProyectoItem[] = [
  // ── Flujo de Avance del Proyecto (de menor a mayor avance) ──
  {
    value: 'identificación',
    label: '1. Identificación',
    shortLabel: 'Identificación',
    step: 1,
    grupo: 'flujo',
    dotColor: 'bg-sky-500',
    badgeColor: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30',
    description: 'Fase inicial de prospección y levantamiento de necesidad',
  },
  {
    value: 'negociación',
    label: '2. Negociación',
    shortLabel: 'Negociación',
    step: 2,
    grupo: 'flujo',
    dotColor: 'bg-amber-500',
    badgeColor: 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30',
    description: 'En propuesta técnico-económica y negociación comercial',
  },
  {
    value: 'activo',
    label: '3. Activo',
    shortLabel: 'Activo',
    step: 3,
    grupo: 'flujo',
    dotColor: 'bg-emerald-500',
    badgeColor: 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border-emerald-500/30',
    description: 'Proyecto formalizado y en ejecución operativa activa',
  },
  {
    value: 'facturado',
    label: '4. Facturado',
    shortLabel: 'Facturado',
    step: 4,
    grupo: 'flujo',
    dotColor: 'bg-purple-500',
    badgeColor: 'bg-purple-500/15 text-purple-700 dark:text-purple-300 border-purple-500/30',
    description: 'Entregables completados con facturación emitida',
  },
  {
    value: 'cerrado',
    label: '5. Cerrado',
    shortLabel: 'Cerrado',
    step: 5,
    grupo: 'flujo',
    dotColor: 'bg-blue-500',
    badgeColor: 'bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/30',
    description: 'Proyecto culminado exitosamente con recaudos al día',
  },

  // ── Estados Especiales y Excepciones ──
  {
    value: 'pausado',
    label: 'Pausado',
    shortLabel: 'Pausado',
    step: null,
    grupo: 'especial',
    dotColor: 'bg-orange-500',
    badgeColor: 'bg-orange-500/15 text-orange-800 dark:text-orange-300 border-orange-500/30',
    description: 'Proyecto detenido temporalmente a la espera de reactivación',
  },
  {
    value: 'perdido',
    label: 'Perdido',
    shortLabel: 'Perdido',
    step: null,
    grupo: 'especial',
    dotColor: 'bg-rose-500',
    badgeColor: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30',
    description: 'Propuesta no aprobada o negociación declinada',
  },
  {
    value: 'cancelado',
    label: 'Cancelado',
    shortLabel: 'Cancelado',
    step: null,
    grupo: 'especial',
    dotColor: 'bg-slate-500',
    badgeColor: 'bg-slate-500/15 text-slate-700 dark:text-slate-300 border-slate-500/30',
    description: 'Proyecto anulado o descartado definitivamente',
  },
];

const DEFAULT_ESTADO_CONFIG: EstadoProyectoItem = {
  value: 'activo',
  label: '3. Activo',
  shortLabel: 'Activo',
  step: 3,
  grupo: 'flujo',
  dotColor: 'bg-emerald-500',
  badgeColor: 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border-emerald-500/30',
  description: 'Proyecto en curso',
};

export function getEstadoProyectoConfig(estadoRaw?: string): EstadoProyectoItem {
  if (!estadoRaw) return DEFAULT_ESTADO_CONFIG;
  const normalized = estadoRaw.trim().toLowerCase();

  // Mapeos específicos o variantes
  if (normalized === 'perdida') return getEstadoProyectoConfig('perdido');
  if (normalized === 'cancelada') return getEstadoProyectoConfig('cancelado');
  if (normalized === 'archivado' || normalized === 'archivada') {
    return {
      value: 'archivado',
      label: 'Archivado',
      shortLabel: 'Archivado',
      step: null,
      grupo: 'especial',
      dotColor: 'bg-muted-foreground/50',
      badgeColor: 'bg-muted text-muted-foreground border-border',
      description: 'Proyecto archivado en historial',
    };
  }

  const match = ESTADOS_PROYECTO_ORDENADOS.find(
    e => e.value === normalized || e.label.toLowerCase() === normalized || e.shortLabel.toLowerCase() === normalized
  );

  if (match) return match;

  // Fallback para cualquier estado no estándar
  return {
    value: normalized,
    label: estadoRaw.charAt(0).toUpperCase() + estadoRaw.slice(1),
    shortLabel: estadoRaw,
    step: null,
    grupo: 'especial',
    dotColor: 'bg-slate-400',
    badgeColor: 'bg-slate-500/15 text-slate-700 dark:text-slate-300 border-slate-500/30',
    description: '',
  };
}

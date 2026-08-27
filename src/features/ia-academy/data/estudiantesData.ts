export type EstadoEstudiante = 'En formación' | 'Inscrito' | 'Formado' | 'Retirado' | 'Sin iniciar';
export type PlanEstudiante = 'Odyssey' | 'Booster';

export interface Estudiante {
  id: string;
  nombre: string;
  cedula: string;
  telefono: string;
  correo: string;
  empresa: string;
  subCompania: string;
  estado: EstadoEstudiante;
  plan: PlanEstudiante;
  inscritoDesde: string;
  fechaFinalizacion: string | null;
  formacionesCount: number;
  formacionNombre?: string;
}

export const ESTADO_ESTUDIANTE_STYLES: Record<
  EstadoEstudiante,
  { badge: string; dot?: string }
> = {
  'En formación': {
    badge: 'border-sky-500/40 bg-sky-500/10 text-sky-400',
    dot: 'bg-sky-400',
  },
  Inscrito: {
    badge: 'border-slate-600/50 bg-slate-700/20 text-slate-300',
    dot: 'bg-slate-400',
  },
  Formado: {
    badge: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-400',
    dot: 'bg-emerald-400',
  },
  Retirado: {
    badge: 'border-rose-500/40 bg-rose-500/10 text-rose-400',
    dot: 'bg-rose-400',
  },
  'Sin iniciar': {
    badge: 'border-amber-500/40 bg-amber-500/10 text-amber-300',
    dot: 'bg-amber-400',
  },
};

// Reiniciado a 0 (sin registros) a pedido explícito. Copia de la semilla anterior (22
// estudiantes) en backups/ia-academy-datos-2026-08-27/estudiantesData.ts.bak.
export const ESTUDIANTES_SEED: Estudiante[] = [];

// Reiniciado a 0 (sin registros) a pedido explícito — valores anteriores en el backup citado arriba.
export const METRICAS_BASE_ESTUDIANTES = {
  total: 0,
  formados: 0,
  enFormacion: 0,
  sinIniciar: 0,
};

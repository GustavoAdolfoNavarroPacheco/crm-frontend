import type { RoleSlug } from '@/lib/permissions';

// Colores de etiqueta por rol (puramente visual, no afecta la lógica de permisos).
export const COLOR_ETIQUETA_ROL: Record<RoleSlug, string> = {
  dev: 'border-amber-400/40 bg-amber-500/10 text-amber-700 dark:text-amber-300',
  ceo: 'border-rose-400/40 bg-rose-500/10 text-rose-700 dark:text-rose-300',
  'coordinador-operaciones': 'border-orange-400/40 bg-orange-500/10 text-orange-700 dark:text-orange-300',
  fullservice: 'border-violet-400/40 bg-violet-500/10 text-violet-700 dark:text-violet-300',
  'fullservice-desarrollo': 'border-indigo-400/40 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300',
  'ia-academy': 'border-sky-400/40 bg-sky-500/10 text-sky-700 dark:text-sky-300',
  'tech-leap': 'border-cyan-400/40 bg-cyan-500/10 text-cyan-700 dark:text-cyan-300',
  formacion: 'border-fuchsia-400/40 bg-fuchsia-500/10 text-fuchsia-700 dark:text-fuchsia-300',
  'area-ti': 'border-blue-400/40 bg-blue-500/10 text-blue-700 dark:text-blue-300',
  'area-cartera': 'border-teal-400/40 bg-teal-500/10 text-teal-700 dark:text-teal-300',
  'area-gerencia': 'border-lime-400/40 bg-lime-500/10 text-lime-700 dark:text-lime-300',
  hubux: 'border-emerald-400/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  'red-campus': 'border-pink-400/40 bg-pink-500/10 text-pink-700 dark:text-pink-300',
};

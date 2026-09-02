// Estado de relación de Empresas propio del área Tech Leap (Empleabilidad) — independiente
// del embudo comercial general (ver etapa.ts, EtapaSeguimiento): una misma Empresa puede estar
// "Cotizado" en el comercial general de Campuslands y, a la vez, "Interesado" para Tech Leap —
// son procesos distintos que comparten la misma ficha de Empresa. Ver CLAUDE.md / especificación
// funcional del módulo Tech Leap, sección 5.2.

export type EstadoTechLeap =
  | 'Prospecto'
  | 'Contactado'
  | 'Interesado'
  | 'En seguimiento'
  | 'Cliente activo'
  | 'Cliente inactivo'
  | 'Descartado';

export const ESTADOS_TECH_LEAP: EstadoTechLeap[] = [
  'Prospecto',
  'Contactado',
  'Interesado',
  'En seguimiento',
  'Cliente activo',
  'Cliente inactivo',
  'Descartado',
];

// Mismo patrón de badge (border/40 + bg/10 + texto claro/oscuro) que ESTADO_ESTUDIANTE_STYLES
// en ia-academy — no inventar otra paleta para estados nuevos.
export const ESTADO_TECH_LEAP_STYLES: Record<EstadoTechLeap, { badge: string }> = {
  Prospecto: { badge: 'border-slate-500/40 bg-slate-500/10 text-slate-700 dark:text-slate-300' },
  Contactado: { badge: 'border-sky-500/40 bg-sky-500/10 text-sky-700 dark:text-sky-400' },
  Interesado: { badge: 'border-cyan-500/40 bg-cyan-500/10 text-cyan-700 dark:text-cyan-400' },
  'En seguimiento': { badge: 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300' },
  'Cliente activo': { badge: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400' },
  'Cliente inactivo': { badge: 'border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-400' },
  Descartado: { badge: 'border-zinc-500/40 bg-zinc-500/10 text-zinc-500 dark:text-zinc-400' },
};

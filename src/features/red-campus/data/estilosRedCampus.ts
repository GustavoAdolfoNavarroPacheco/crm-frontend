import type { EstadoCierreRedCampus, EtapaRedCampus } from '../reglas/etapas';
import type { EstadoAliado } from './redCampusData';

// Colores semánticos (tokens de Tailwind sobre el patrón borde /40, fondo /10, texto 700/400 de dark): grises al inicio, azules mientras se
// relaciona, ámbar mientras se estructura y negocia, verdes cuando se formaliza y ejecuta.
const GRIS = { badge: 'border-slate-400/40 bg-slate-500/10 text-slate-700 dark:text-slate-300', border: 'border-slate-300 dark:border-slate-700', bg: 'bg-slate-500/5', text: 'text-slate-700 dark:text-slate-300' };
const AZUL = { badge: 'border-sky-400/40 bg-sky-500/10 text-sky-700 dark:text-sky-300', border: 'border-sky-300 dark:border-sky-700', bg: 'bg-sky-500/5', text: 'text-sky-700 dark:text-sky-300' };
const AMBAR = { badge: 'border-amber-400/40 bg-amber-500/10 text-amber-700 dark:text-amber-300', border: 'border-amber-300 dark:border-amber-700', bg: 'bg-amber-500/5', text: 'text-amber-700 dark:text-amber-300' };
const VERDE = { badge: 'border-emerald-400/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300', border: 'border-emerald-300 dark:border-emerald-700', bg: 'bg-emerald-500/5', text: 'text-emerald-700 dark:text-emerald-300' };
const ROJO = { badge: 'border-rose-400/40 bg-rose-500/10 text-rose-700 dark:text-rose-300', border: 'border-rose-300 dark:border-rose-700', bg: 'bg-rose-500/5', text: 'text-rose-700 dark:text-rose-300' };

export const ESTILO_ETAPA_RED_CAMPUS: Record<EtapaRedCampus, typeof GRIS> = {
  Identificado: GRIS,
  Contactado: GRIS,
  'En relacionamiento': AZUL,
  'Oportunidad identificada': AZUL,
  'Propuesta en estructuración': AMBAR,
  'Propuesta presentada': AMBAR,
  'En negociación': AMBAR,
  'Pendiente de aprobación': AMBAR,
  Formalizado: VERDE,
  'En ejecución': VERDE,
  'En seguimiento': VERDE,
  Finalizado: GRIS,
};

export const ESTILO_CIERRE_RED_CAMPUS: Record<EstadoCierreRedCampus, string> = {
  Activa: VERDE.badge,
  Pausada: AMBAR.badge,
  Rechazada: ROJO.badge,
  Cancelada: ROJO.badge,
};

export const ESTILO_ESTADO_ALIADO: Record<EstadoAliado, string> = {
  Potencial: AZUL.badge,
  Activo: VERDE.badge,
  Inactivo: GRIS.badge,
};

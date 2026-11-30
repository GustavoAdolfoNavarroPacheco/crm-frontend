import type { EstadoActividad } from '../reglas/actividades';
import type { EstadoCompromiso } from '../reglas/compromisos';
import type { EstadoDocumentoRedCampus } from '../reglas/documentos';
import type { EstadoValidacion, TipoMovimiento } from '../reglas/finanzas';
import type { EstadoProyecto, EstadoVigencia } from '../reglas/proyectos';
import type { EstadoCierreRedCampus, EtapaRedCampus } from '../reglas/etapas';
import type { TonoPlazo } from '../components/comunes/formatoRedCampus';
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

/** El plazo se pinta según lo urgente que es: rojo vencido, ámbar esta semana, azul el resto. Lo usan compromisos, cronograma y tablero de atención. */
export const ESTILO_PLAZO_RED_CAMPUS: Record<TonoPlazo, string> = {
  vencido: ROJO.badge,
  urgente: AMBAR.badge,
  normal: AZUL.badge,
};

/** Pendiente en azul, cumplido en verde, cancelado en gris; «vencido» (un pendiente que ya pasó su fecha) en rojo. */
export const ESTILO_ESTADO_COMPROMISO: Record<EstadoCompromiso | 'Vencido', string> = {
  Pendiente: AZUL.badge,
  Cumplido: VERDE.badge,
  Cancelado: GRIS.badge,
  Vencido: ROJO.badge,
};

/** Pendiente en azul, en curso en ámbar, completada en verde, cancelada en gris; «atrasada» (abierta y con el fin ya pasado) en rojo. */
export const ESTILO_ESTADO_ACTIVIDAD: Record<EstadoActividad | 'Atrasada', string> = {
  Pendiente: AZUL.badge,
  'En curso': AMBAR.badge,
  Completada: VERDE.badge,
  Cancelada: GRIS.badge,
  Atrasada: ROJO.badge,
};

/** Un presupuesto en elaboración en ámbar, validado en verde, y un proyecto aún sin presupuesto en gris. */
export const ESTILO_VALIDACION_PRESUPUESTO: Record<EstadoValidacion | 'Sin presupuesto', string> = {
  'En elaboración': AMBAR.badge,
  Validado: VERDE.badge,
  'Sin presupuesto': GRIS.badge,
};

/** Lo que entra (aporte recibido) en verde, lo que se gasta en azul (inversión) y en ámbar (desembolso). */
export const ESTILO_TIPO_MOVIMIENTO: Record<TipoMovimiento, string> = {
  'Aporte recibido': VERDE.badge,
  Inversión: AZUL.badge,
  Desembolso: AMBAR.badge,
};

/** En revisión en ámbar, en ejecución en verde, suspendido en azul, finalizado y cancelado en gris. */
export const ESTILO_ESTADO_PROYECTO: Record<EstadoProyecto, string> = {
  'En revisión': AMBAR.badge,
  'En ejecución': VERDE.badge,
  Suspendido: AZUL.badge,
  Finalizado: GRIS.badge,
  Cancelado: GRIS.badge,
};

/** La vigencia: vigente en verde, por vencer en ámbar, vencida en rojo. */
export const ESTILO_VIGENCIA_PROYECTO: Record<Exclude<EstadoVigencia, 'Sin vigencia'>, string> = {
  Vigente: VERDE.badge,
  'Por vencer': AMBAR.badge,
  Vencida: ROJO.badge,
};

export const ESTILO_ESTADO_ALIADO: Record<EstadoAliado, string> = {
  Potencial: AZUL.badge,
  Activo: VERDE.badge,
  Inactivo: GRIS.badge,
};

/** Borrador en gris, en revisión en azul, pendiente de firma en ámbar, aprobado y firmado en verde y rechazado en rojo. */
export const ESTILO_ESTADO_DOCUMENTO: Record<EstadoDocumentoRedCampus, string> = {
  Borrador: GRIS.badge,
  'En revisión': AZUL.badge,
  Aprobado: VERDE.badge,
  Rechazado: ROJO.badge,
  'Pendiente de firma': AMBAR.badge,
  Firmado: VERDE.badge,
};

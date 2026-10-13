// Vacante: hija de una Oportunidad GANADA (ver oportunidadesData.ts) y, a través de ella, de
// una Empresa real. Una Oportunidad puede dar lugar a varias Vacantes (p. ej. una empresa que
// pide 3 perfiles distintos en el mismo proceso comercial) — ver especificación funcional del
// módulo Tech Leap, sección 5.4.

import { ModalidadVinculacion } from './oportunidadesData';
import type { Jornada } from './matchingCatalogos';
import { ESTADOS_VACANTE_ACTIVOS as ESTADOS_ACTIVOS_REGLAS } from '../reglas/alertas';

export type EstadoVacante =
  | 'Abierta'
  | 'En búsqueda de perfiles'
  | 'Perfiles presentados'
  | 'En evaluación por la empresa'
  | 'Cubierta'
  | 'Pausada'
  | 'Cerrada';

export const ESTADOS_VACANTE: EstadoVacante[] = [
  'Abierta',
  'En búsqueda de perfiles',
  'Perfiles presentados',
  'En evaluación por la empresa',
  'Cubierta',
  'Pausada',
  'Cerrada',
];

/** Estados en los que una Vacante sigue en proceso (ni cubierta, pausada ni cerrada) — usado
 * por Reportes (KPI "vacantes activas"/"sin movimiento") y por el Dashboard (feed "Requiere tu
 * atención"). Ambos deben mirar exactamente el mismo criterio. */
export const ESTADOS_VACANTE_ACTIVOS = new Set<EstadoVacante>([...ESTADOS_ACTIVOS_REGLAS] as EstadoVacante[]);

export type ModalidadTrabajo = 'Presencial' | 'Remoto' | 'Híbrido';

export const MODALIDADES_TRABAJO: ModalidadTrabajo[] = ['Presencial', 'Remoto', 'Híbrido'];

export interface Vacante {
  id: string;
  oportunidadId: string;
  empresaId: string;
  /** Desnormalizado desde Empresa/Oportunidad, para no depender de un join al listar/filtrar. */
  empresaNombre: string;
  titulo: string;
  perfilRequerido: string;
  modalidadTrabajo: ModalidadTrabajo;
  /** Misma modalidad de vinculación de la Oportunidad que la originó (SENA/Talent Pool/Staffing) —
   * se precarga desde ahí pero puede ajustarse por vacante si el requerimiento lo exige. */
  tipoVinculacion: ModalidadVinculacion;
  // ── Requisitos del perfil para el matching (valores de matchingCatalogos.ts). Opcionales: las
  // vacantes anteriores solo traen `perfilRequerido` en texto libre y el motor lo interpreta. ──
  /** Áreas técnicas que debe cubrir el candidato (ids de AREAS_TECNICAS). */
  areasRequeridas?: string[];
  /** Tecnologías indispensables (ids de TECNOLOGIAS): pesan el doble que las deseables. */
  tecnologiasRequeridas?: string[];
  /** Tecnologías que suman pero no son indispensables. */
  tecnologiasDeseables?: string[];
  /** Experiencia mínima en años (0 a 5, donde 5 es «5 o más»). */
  experienciaMinimaAnios?: number | null;
  jornada?: Jornada | null;
  /** Sensible: vive en `tech_leap_vacantes_salario` (ver coleccionesSensibles.ts). Solo llega al store si el usuario puede
   * ver salarios. `null` borra un dato ya guardado: Firestore descarta los `undefined` al actualizar. */
  salarioPresupuesto?: number | null;
  fechaEsperadaInicio: string;
  duracionEstimada?: string | null;
  cantidadVacantes: number;
  estado: EstadoVacante;
  /** A quién se le asignó esta vacante — alimenta el KPI "resultados por responsable" de
   * Reportes (§8.2). Por defecto, quien la crea; reasignable desde el detalle. */
  responsable: string;
  observaciones?: string | null;
  createdAt: string;
  updatedAt?: string;
}

export const ESTADO_VACANTE_STYLES: Record<EstadoVacante, { badge: string }> = {
  Abierta: { badge: 'border-sky-500/40 bg-sky-500/10 text-sky-700 dark:text-sky-400' },
  'En búsqueda de perfiles': { badge: 'border-blue-500/40 bg-blue-500/10 text-blue-700 dark:text-blue-400' },
  'Perfiles presentados': { badge: 'border-indigo-500/40 bg-indigo-500/10 text-indigo-700 dark:text-indigo-400' },
  'En evaluación por la empresa': { badge: 'border-purple-500/40 bg-purple-500/10 text-purple-700 dark:text-purple-400' },
  Cubierta: { badge: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400' },
  Pausada: { badge: 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300' },
  Cerrada: { badge: 'border-zinc-500/40 bg-zinc-500/10 text-zinc-700 dark:text-zinc-400' },
};

// Cifras de cabecera de los apartados de lista (Vacantes, Candidatos, Vinculaciones). Funciones
// puras: reciben los datos ya cargados y devuelven números, sin tocar Firestore ni React, para
// poder probarlas y para que la tarjeta y cualquier otra vista (p. ej. el asistente) cuenten igual.
// Solo cuentan cosas: nada de dinero, así que no dependen de los permisos de valores.

import { ESTADOS_VACANTE_ACTIVOS, type Vacante } from './vacantesData';
import type { Vinculacion } from './vinculacionesData';
import type { Candidato } from './candidatosData';

export interface ResumenVacantes {
  total: number;
  activas: number;
  cubiertas: number;
  /** Activas que todavía no tienen ni un candidato postulado: las que piden búsqueda ya. */
  sinPostulados: number;
  /** Suma de puestos de las vacantes activas (una vacante puede pedir varios perfiles). */
  puestosAbiertos: number;
}

export function resumirVacantes(vacantes: Vacante[], postuladosPorVacante: Map<string, { total: number }>): ResumenVacantes {
  const activas = vacantes.filter((v) => ESTADOS_VACANTE_ACTIVOS.has(v.estado));
  return {
    total: vacantes.length,
    activas: activas.length,
    cubiertas: vacantes.filter((v) => v.estado === 'Cubierta').length,
    sinPostulados: activas.filter((v) => (postuladosPorVacante.get(v.id)?.total ?? 0) === 0).length,
    puestosAbiertos: activas.reduce((suma, v) => suma + Math.max(1, v.cantidadVacantes || 1), 0),
  };
}

export interface ResumenCandidatos {
  total: number;
  disponiblesYa: number;
  enProceso: number;
  /** Nunca se han postulado a nada: talento por activar. */
  sinPostulaciones: number;
}

export function resumirCandidatos(
  candidatos: Candidato[],
  procesosPorCandidato: Map<string, { activas: unknown[] }>,
  idsConPostulacion: Set<string>,
): ResumenCandidatos {
  const normal = (t?: string) => (t || '').trim().toLowerCase();
  return {
    total: candidatos.length,
    disponiblesYa: candidatos.filter((c) => normal(c.disponibilidad) === 'inmediata').length,
    enProceso: candidatos.filter((c) => (procesosPorCandidato.get(c.id)?.activas.length ?? 0) > 0).length,
    sinPostulaciones: candidatos.filter((c) => !idsConPostulacion.has(c.id)).length,
  };
}

export interface ResumenVinculaciones {
  total: number;
  /** Desde «Pendiente de documentos» hasta «Listo para vinculación». */
  enTramite: number;
  /** Frenadas esperando documentos o el acuerdo/contrato. */
  esperandoDocumentos: number;
  /** Ya trabajando: Vinculado o En seguimiento. */
  vigentes: number;
  finalizadas: number;
}

const EN_TRAMITE = new Set(['Pendiente de documentos', 'En validación', 'Pendiente de acuerdo o contrato', 'Listo para vinculación']);
const ESPERANDO = new Set(['Pendiente de documentos', 'Pendiente de acuerdo o contrato']);
const VIGENTES = new Set(['Vinculado', 'En seguimiento']);

export function resumirVinculaciones(vinculaciones: Vinculacion[]): ResumenVinculaciones {
  return {
    total: vinculaciones.length,
    enTramite: vinculaciones.filter((v) => EN_TRAMITE.has(v.estado)).length,
    esperandoDocumentos: vinculaciones.filter((v) => ESPERANDO.has(v.estado)).length,
    vigentes: vinculaciones.filter((v) => VIGENTES.has(v.estado)).length,
    finalizadas: vinculaciones.filter((v) => v.estado === 'Finalizado').length,
  };
}

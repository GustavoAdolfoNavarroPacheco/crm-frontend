// Banco de talento de Tech Leap — un Candidato existe una sola vez en el sistema (identificado
// por documento, igual que Estudiante en IA Academy con la cédula normalizada, ver
// candidatosStore.ts) y puede postularse a varias Vacantes a lo largo del tiempo. El estado del
// proceso de selección NO vive aquí: vive en Postulacion (postulacionesData.ts), porque el mismo
// candidato puede estar en etapas distintas en dos vacantes distintas al mismo tiempo — ver
// especificación funcional del módulo Tech Leap, sección 5.5.

/** Tipos de soporte que se pueden adjuntar a un candidato (requerimiento §7.1: resultados de
 * pruebas técnicas, soportes de entrevistas y documentos de identificación). */
export const TIPOS_SOPORTE_CANDIDATO = ['Resultado de prueba técnica', 'Soporte de entrevista', 'Documento de identidad', 'Otro'] as const;
export type TipoSoporteCandidato = (typeof TIPOS_SOPORTE_CANDIDATO)[number];

export interface SoporteCandidato {
  id: string;
  tipo: TipoSoporteCandidato;
  nombre: string;
  url: string;
  fecha: string;
  subidoPor: string;
}

import type { Jornada, ModalidadDisponible, MovilidadId } from './matchingCatalogos';

/** Documento principal del candidato (`tech_leap_candidatos/{id}`): lo lee todo el área de Tech Leap. Sin datos
 * personales: esos viven en `DatosPersonalesCandidato`. */
export interface CandidatoBase {
  id: string;
  nombreCompleto: string;
  experiencia: string;
  habilidadesTecnicas: string;
  disponibilidad: string;
  // ── Perfil para el matching con vacantes (valores de matchingCatalogos.ts). Opcionales: los
  // candidatos anteriores solo traen los textos libres de arriba y el motor los interpreta. ──
  /** Áreas técnicas (ids de AREAS_TECNICAS). */
  areasTecnicas?: string[];
  /** Tecnologías que domina (ids de TECNOLOGIAS). */
  tecnologias?: string[];
  /** Años de experiencia, de 0 («menos de 1 año») a 5 («5 o más»). */
  experienciaAnios?: number | null;
  /** Modalidades en las que puede trabajar. */
  modalidadesTrabajo?: ModalidadDisponible[];
  jornadas?: Jornada[];
  movilidad?: MovilidadId | null;
  /** Ciudad de residencia: código DANE del municipio (colombiaDivipola.ts). */
  ciudad?: string;
  /** Fecha (AAAA-MM-DD) en que entró a la etapa electiva: de aquí sale el tiempo de espera, que desempata. */
  fechaIngresoEtapaElectiva?: string;
  /** `false` = candidato desactivado (en pausa): sale del banco de talento activo y de las sugerencias, pero conserva su perfil, sus postulaciones y su historial, y se reactiva cuando se quiera. Ausente = activo (todos los anteriores). */
  activo?: boolean;
  createdAt: string;
  updatedAt?: string;
}

/** ¿El candidato está activo? Los que no tienen el campo (todos los anteriores a esta función) lo están. */
export const estaActivoCandidato = (candidato: { activo?: boolean }): boolean => candidato.activo !== false;

/** Datos personales del candidato (`tech_leap_candidatos_datos/{id}`, mismo id): solo Operativo, Líderes y acceso total. */
export interface DatosPersonalesCandidato {
  /** Documento de identidad normalizado (sin espacios). Es también la clave del índice `tech_leap_candidatos_cedulas`. */
  documento: string;
  email?: string;
  telefono?: string;
  hojaVidaUrl?: string;
  hojaVidaNombre?: string;
  resultadosEvaluacion?: string;
  /** Archivos adjuntos: resultados de pruebas, soportes de entrevistas, identificación… */
  soportes?: SoporteCandidato[];
  observaciones?: string;
}

/** Candidato tal como lo ve la persona: los datos personales solo aparecen si tiene permiso para verlos. */
export type Candidato = CandidatoBase & Partial<DatosPersonalesCandidato>;

// Tipos y catálogos de Red Campus (Fase 1). Modelo: un aliado tiene muchos contactos, oportunidades e interacciones (preg. 51: relación uno a
// muchos), cada uno con su responsable y su historial. Las fechas de negocio son texto ISO (aaaa-mm-dd); `createdAt` lo pone Firestore.

import type { EstadoCierreRedCampus, EtapaRedCampus } from '../reglas/etapas';

export const COLECCIONES_RED_CAMPUS = {
  aliados: 'red_campus_aliados',
  contactos: 'red_campus_contactos',
  oportunidades: 'red_campus_oportunidades',
  interacciones: 'red_campus_interacciones',
  historial: 'red_campus_historial',
} as const;

// CATÁLOGOS PROVISIONALES: el área aún no entregó sus listas (decisión 10 de la reunión). Se cambian aquí, en un solo lugar.
export const TIPOS_ORGANIZACION = ['Entidad pública', 'Empresa privada', 'ONG o fundación', 'Organismo de cooperación', 'Institución educativa', 'Otro'] as const;
export const TIPOS_ALIANZA = ['Replicación del modelo de formación', 'Cooperación', 'Inversión o financiación', 'Formación', 'Otro'] as const;

/** «Aliados activos y potenciales» es un indicador pedido (preg. 32): de ahí los tres estados de gestión (propuesta). */
export const ESTADOS_ALIADO = ['Potencial', 'Activo', 'Inactivo'] as const;
export type EstadoAliado = (typeof ESTADOS_ALIADO)[number];

export const TIPOS_INTERACCION = ['Reunión', 'Llamada', 'Correo', 'Mensaje', 'Otro'] as const;
export type TipoInteraccion = (typeof TIPOS_INTERACCION)[number];

export interface AliadoRedCampus {
  id: string;
  nombre: string;
  tipoOrganizacion: string;
  sector?: string;
  pais?: string;
  region?: string;
  ciudad?: string;
  sitioWeb?: string;
  tipoAlianza?: string;
  intereses?: string;
  estadoGestion: EstadoAliado;
  /** Correo del responsable interno de la relación (preg. 12). */
  responsable: string;
  /** Otras personas del equipo del aliado (por ejemplo, un Gestor de proyectos). */
  equipo: string[];
  /** Responsable y equipo en minúsculas: lo que leen las reglas para decidir qué ve un Gestor. Lo mantiene el store. */
  visiblePara: string[];
  notas?: string;
  creadoPor?: string;
  createdAt?: Date;
  updatedAt?: string;
}

export interface ContactoRedCampus {
  id: string;
  aliadoId: string;
  nombre: string;
  cargo?: string;
  correo?: string;
  telefono?: string;
  /** Quien toma decisiones en la organización (preg. 11: «responsables de decisiones»). */
  esDecisor?: boolean;
  principal?: boolean;
  visiblePara: string[];
  createdAt?: Date;
  updatedAt?: string;
}

export interface OportunidadRedCampus {
  id: string;
  aliadoId: string;
  /** Nombre del aliado al crearla: evita leer el aliado para mostrar la tarjeta. */
  aliadoNombre: string;
  nombre: string;
  descripcion?: string;
  tipoAlianza?: string;
  etapa: EtapaRedCampus;
  estadoCierre: EstadoCierreRedCampus;
  /** Por qué está pausada, rechazada o cancelada. */
  motivoCierre?: string;
  responsable: string;
  equipo: string[];
  visiblePara: string[];
  /** Cuándo se envió la propuesta (requisito de «Propuesta presentada»). */
  fechaEnvioPropuesta?: string;
  /** Confirmación del Líder de que las aprobaciones y la documentación están completas (requisito de «Formalizado», hasta el módulo de documentos). */
  aprobacionesVerificadas?: boolean;
  creadoPor?: string;
  createdAt?: Date;
  updatedAt?: string;
}

export interface InteraccionRedCampus {
  id: string;
  aliadoId: string;
  /** Si es de una oportunidad concreta; sin ella, es del aliado en general. */
  oportunidadId?: string;
  tipo: TipoInteraccion;
  /** Cuándo ocurrió (aaaa-mm-dd). */
  fecha: string;
  resumen?: string;
  participantes?: string;
  /** Respuesta o contacto formal del aliado: lo que exige «En negociación» (preg. 21). */
  formal: boolean;
  /** Cuándo es el siguiente seguimiento (aaaa-mm-dd). */
  proximaInteraccion?: string;
  autor: string;
  visiblePara: string[];
  createdAt?: Date;
}

export type EntidadHistorialRedCampus = 'Aliado' | 'Contacto' | 'Oportunidad' | 'Interaccion';

export interface EventoHistorialRedCampus {
  id: string;
  entidadTipo: EntidadHistorialRedCampus;
  entidadId: string;
  /** Aliado al que pertenece, para armar la línea de tiempo de su ficha. */
  aliadoId: string;
  accion: string;
  campo?: string;
  valorAnterior?: string;
  valorNuevo?: string;
  responsable: string;
  motivo?: string;
  visiblePara: string[];
  createdAt: Date;
}

/** Fecha de hoy como aaaa-mm-dd en la hora local (las fechas de negocio son de calendario, no instantes). */
export function hoyISO(ahora: Date = new Date()): string {
  const mes = String(ahora.getMonth() + 1).padStart(2, '0');
  const dia = String(ahora.getDate()).padStart(2, '0');
  return `${ahora.getFullYear()}-${mes}-${dia}`;
}

// Tipos y catálogos de Red Campus (Fase 1). Modelo: un aliado tiene muchos contactos, oportunidades e interacciones (preg. 51: relación uno a
// muchos), cada uno con su responsable y su historial. Las fechas de negocio son texto ISO (aaaa-mm-dd); `createdAt` lo pone Firestore.

import type { EstadoActividad } from '../reglas/actividades';
import type { EstadoCompromiso, OrigenCompromiso } from '../reglas/compromisos';
import type { EstadoCierreRedCampus, EtapaRedCampus } from '../reglas/etapas';
import type { EstadoValidacion, TipoMovimiento } from '../reglas/finanzas';
import type { EstadoDocumentoRedCampus, TipoDocumentoRedCampus } from '../reglas/documentos';
import type { EstadoProyecto, TipoProyecto } from '../reglas/proyectos';

export const COLECCIONES_RED_CAMPUS = {
  aliados: 'red_campus_aliados',
  contactos: 'red_campus_contactos',
  oportunidades: 'red_campus_oportunidades',
  interacciones: 'red_campus_interacciones',
  compromisos: 'red_campus_compromisos',
  proyectos: 'red_campus_proyectos',
  actividades: 'red_campus_actividades',
  financiero: 'red_campus_proyectos_financiero',
  movimientos: 'red_campus_movimientos_financieros',
  documentos: 'red_campus_documentos',
  historial: 'red_campus_historial',
} as const;

// CATÁLOGOS PROVISIONALES: el área aún no entregó sus listas (decisión 10 de la reunión). Se cambian aquí, en un solo lugar.
export const TIPOS_ORGANIZACION = ['Entidad pública', 'Empresa privada', 'ONG o fundación', 'Organismo de cooperación', 'Institución educativa', 'Otro'] as const;
export const TIPOS_ALIANZA = ['Replicación del modelo de formación', 'Cooperación', 'Inversión o financiación', 'Formación', 'Otro'] as const;

/** «Aliados activos y potenciales» es un indicador pedido (preg. 32): de ahí los tres estados de gestión (propuesta). */
export const ESTADOS_ALIADO = ['Potencial', 'Activo', 'Inactivo'] as const;
export type EstadoAliado = (typeof ESTADOS_ALIADO)[number];

/** CATÁLOGO PROVISIONAL de fuentes de financiación (preg. 12): el área debe entregar la lista definitiva. Solo clasifica; los montos viven en el documento financiero (aparte). */
export const FUENTES_FINANCIACION = ['Recursos propios', 'Aporte del aliado', 'Recursos públicos', 'Cooperación internacional', 'Mixta', 'Otra'] as const;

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

/**
 * Lo que un aliado o el equipo se comprometió a hacer (Fase 2). «Vencido» no se guarda: se calcula contra la fecha de hoy (reglas/compromisos.ts).
 * Todo cambio de estado, de responsable o de fecha límite exige motivo y lo comprueban las reglas de Firestore.
 */
export interface CompromisoRedCampus {
  id: string;
  aliadoId: string;
  /** Nombre del aliado al crearlo: evita leer el aliado para mostrar la fila. */
  aliadoNombre: string;
  /** Si es de una oportunidad concreta; sin ella, es del aliado en general. */
  oportunidadId?: string;
  descripcion: string;
  origen: OrigenCompromiso;
  /** Quien debe cumplirlo (correo en minúsculas). */
  responsable: string;
  /** aaaa-mm-dd */
  fechaLimite: string;
  estado: EstadoCompromiso;
  /** Cuándo se cumplió (aaaa-mm-dd); vacío si no está cumplido. Base del indicador de cumplimiento a tiempo. */
  fechaCumplimiento?: string;
  /** Cómo se cumplió o por qué se canceló. */
  motivoCierre?: string;
  /** Su responsable y el responsable y equipo del aliado: lo que leen las reglas para decidir qué ve un Gestor. Lo mantiene el store. */
  visiblePara: string[];
  creadoPor?: string;
  createdAt?: Date;
  updatedAt?: string;
}

/**
 * Un proyecto o convenio que nace de una alianza (Fase 2): su vigencia, su avance técnico, su territorio y su fuente de financiación. Los montos
 * (presupuesto, aportes, desembolsos) no van aquí: tendrán su propio documento con lectura restringida. «Vigente», «por vencer» y «vencido» se
 * calculan contra la fecha de hoy (reglas/proyectos.ts). El Gestor ve solo los suyos (`visiblePara`), como en las oportunidades.
 */
export interface ProyectoRedCampus {
  id: string;
  aliadoId: string;
  /** Nombre del aliado al crearlo: evita leer el aliado para mostrar la fila. */
  aliadoNombre: string;
  /** La oportunidad de la que nació, si se quiere dejar el rastro. */
  oportunidadId?: string;
  nombre: string;
  descripcion?: string;
  tipo: TipoProyecto;
  estado: EstadoProyecto;
  /** Avance técnico, de 0 a 100. */
  avance: number;
  /** aaaa-mm-dd */
  vigenciaInicio?: string;
  vigenciaFin?: string;
  pais?: string;
  region?: string;
  ciudad?: string;
  fuenteFinanciacion?: string;
  /** Por qué está en el estado actual (suspendido, cancelado…). */
  motivoEstado?: string;
  responsable: string;
  equipo: string[];
  visiblePara: string[];
  creadoPor?: string;
  createdAt?: Date;
  updatedAt?: string;
}

/** Una versión de un documento. Las versiones anteriores nunca se borran: se conserva el historial de lo que se redactó y aprobó. */
export interface VersionDocumentoRedCampus {
  version: number;
  /** Ruta en Storage (`red-campus/documentos/<id>/<marca>_<nombre>`). No se guarda una dirección de descarga: se pide al abrirla, y es entonces cuando Storage comprueba que la persona puede leerla. */
  ruta: string;
  nombreArchivo: string;
  /** Bytes. */
  tamano: number;
  subidoPor: string;
  /** Fecha y hora ISO. */
  fecha: string;
  comentario?: string;
}

/**
 * Un documento de un aliado (o de uno de sus proyectos o convenios): propuesta, presupuesto, convenio, contrato, informe, acta… Tiene versiones,
 * estado y aprobación según su tipo (reglas/documentos.ts). `visiblePara` es el del proyecto si lo tiene, o el del aliado.
 */
export interface DocumentoRedCampus {
  id: string;
  aliadoId: string;
  aliadoNombre: string;
  /** Si el documento es de un proyecto o convenio concreto. */
  proyectoId?: string;
  proyectoNombre?: string;
  tipo: TipoDocumentoRedCampus;
  nombre: string;
  descripcion?: string;
  estado: EstadoDocumentoRedCampus;
  /** La más reciente primero. Puede estar vacía: un documento se crea y su archivo se sube después. */
  versiones: VersionDocumentoRedCampus[];
  /** Por qué está en el estado actual (rechazado, reabierto…). */
  motivoEstado?: string;
  /** Quién lo llevó al estado actual. */
  actualizadoPor?: string;
  visiblePara: string[];
  creadoPor?: string;
  createdAt?: Date;
  updatedAt?: string;
}

/**
 * Una actividad del cronograma de un proyecto o convenio (Fase 2), con su responsable, sus fechas y su estado. «Atrasada» no se guarda: se calcula
 * contra la fecha de hoy (reglas/actividades.ts). Cambiar el estado, la fecha de fin o el responsable exige motivo y lo comprueban las reglas.
 */
export interface ActividadRedCampus {
  id: string;
  proyectoId: string;
  /** Nombre del proyecto al crearla: evita leer el proyecto para mostrar la fila. */
  proyectoNombre: string;
  aliadoId: string;
  nombre: string;
  descripcion?: string;
  /** Quien debe hacerla (correo en minúsculas). */
  responsable: string;
  /** aaaa-mm-dd */
  fechaInicio?: string;
  fechaFin: string;
  estado: EstadoActividad;
  /** Cuándo se completó (aaaa-mm-dd); vacío si no está completada. */
  fechaCompletada?: string;
  /** Cómo se completó o por qué se canceló. */
  motivoCierre?: string;
  /** Su responsable y quienes ven el proyecto: lo que leen las reglas para decidir qué ve un Gestor. Lo mantiene el store. */
  visiblePara: string[];
  creadoPor?: string;
  createdAt?: Date;
  updatedAt?: string;
}

/**
 * El presupuesto de un proyecto o convenio (Fase 2), en un documento APARTE del proyecto —su id es el del proyecto— porque el proyecto lo lee quien
 * lo gestiona y esto, solo el Líder y Dirección Financiera (lo escribe esta última). Los montos son pesos enteros. Sus eventos de historial llevan
 * `visiblePara` vacío: así el Gestor, que lee el historial de lo suyo, nunca ve una cifra. Una vez validado, cambiar una cifra exige motivo.
 */
export interface FinancieroProyectoRedCampus {
  /** Es el id del proyecto. */
  id: string;
  proyectoId: string;
  /** Nombres al crearlo: evitan leer el proyecto y el aliado (que Dirección Financiera no lee entero) para mostrar la fila. */
  proyectoNombre: string;
  aliadoId: string;
  aliadoNombre: string;
  presupuestoTotal: number;
  aporteCampuslands: number;
  aporteAliado: number;
  aporteTerceros: number;
  estadoValidacion: EstadoValidacion;
  notas?: string;
  creadoPor?: string;
  createdAt?: Date;
  updatedAt?: string;
}

/** Un movimiento de plata de un proyecto: un aporte recibido, una inversión o un desembolso. Mismo régimen de lectura que el presupuesto. */
export interface MovimientoFinancieroRedCampus {
  id: string;
  proyectoId: string;
  proyectoNombre: string;
  aliadoId: string;
  tipo: TipoMovimiento;
  /** Pesos enteros, mayor que 0. */
  monto: number;
  /** aaaa-mm-dd */
  fecha: string;
  concepto: string;
  registradoPor?: string;
  createdAt?: Date;
  updatedAt?: string;
}

export type EntidadHistorialRedCampus = 'Aliado' | 'Contacto' | 'Oportunidad' | 'Interaccion' | 'Compromiso' | 'Proyecto' | 'Actividad' | 'Financiero' | 'Movimiento' | 'Documento';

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

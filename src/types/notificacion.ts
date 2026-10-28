export type TipoNotificacion =
  | 'empresa_registro'
  | 'empresa_eliminacion'
  | 'proyecto_registro'
  | 'proyecto_eliminacion'
  | 'factura_registro'
  | 'factura_eliminacion'
  | 'cliente_registro'
  | 'cliente_eliminacion'
  | 'reunion_cercana'
  | 'factura_cercana'
  // Tech Leap (Empleabilidad) — ver especificación funcional del módulo, secciones 5.9 y 10.
  | 'tech_leap_postulacion_estado'
  | 'tech_leap_oportunidad_etapa'
  | 'tech_leap_vinculacion_estado'
  | 'tech_leap_tarea_proxima'
  | 'tech_leap_tarea_vencida'
  | 'tech_leap_tarea_escalada'
  | 'tech_leap_vinculacion_inicio_proximo'
  | 'tech_leap_proceso_sin_movimiento'
  | 'tech_leap_factura_generada'
  | 'tech_leap_entrevista_proxima'
  | 'tech_leap_documento_pendiente'
  | 'tech_leap_factura_proxima'
  | 'tech_leap_vinculacion_fin_proximo';

export interface AccionNotificacion {
  label: string;
  tipo: 'ver' | 'deshacer';
  ruta?: string;
}

export interface EntidadNotificacion {
  coleccion: string;
  id: string;
}

export interface Notificacion {
  id: string;
  tipo: TipoNotificacion;
  mensaje: string;
  /** 'todos' o el email (normalizado, minúsculas) del único usuario que puede verla */
  visibilidad: 'todos' | string;
  creadoPor?: string;
  accion?: AccionNotificacion;
  entidad?: EntidadNotificacion;
  /** Snapshot completo del documento eliminado, sin el campo `id`, usado por "Deshacer" */
  datosRestauracion?: Record<string, unknown>;
  /** true una vez que se usó "Deshacer" (deshabilita el botón) */
  deshecho?: boolean;
  /** emails (normalizados) que ya marcaron esta notificación como leída */
  leidoPor: string[];
  createdAt: Date;
}

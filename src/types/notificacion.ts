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
  | 'factura_cercana';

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

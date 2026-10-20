// Conversación de Orbit — tipos que comparten el store y las pantallas. El motor real vive en las Cloud Functions (functions/index.js y
// functions/asistenteAreas/orbit.js): aquí no hay lógica de consulta.

export type CanalOrbit = 'web' | 'whatsapp';
export type RolMensajeOrbit = 'usuario' | 'asistente';

/** Cambio que Orbit propone hacer (en cualquier área de Orbit) y que solo se ejecuta si la persona pulsa "Confirmar". */
export interface AccionOrbit {
  tipo: string;
  id: string;
  estado: 'pendiente' | 'ejecutando' | 'confirmada' | 'cancelada' | 'expirada' | 'error';
  /** Acciones irreversibles (eliminar): el botón de confirmar se muestra en rojo. */
  peligrosa: boolean;
  resumen: string;
  /** Texto del botón de confirmar cuando no es el genérico (p. ej. «Sí, continuar» o «Sí, eliminar 23» en una eliminación en masa). */
  botonOk?: string;
}

export interface MensajeOrbit {
  id: string;
  sesionId: string;
  canal: CanalOrbit;
  usuarioEmail: string;
  rol: RolMensajeOrbit;
  texto: string;
  /** Solo en respuestas de Orbit que proponen un cambio. */
  accion?: AccionOrbit;
  createdAt: Date;
}

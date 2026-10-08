// ChatBot del área Tech Leap — ver ChatBotTechLeapPage.tsx, chatbotTechLeapStore.ts y
// functions/techLeapAssistant.js (el motor real vive en la Cloud Function, no aquí: este
// archivo solo tiene los tipos y constantes que comparten el store y la UI).

export type CanalChatbotTechLeap = 'web' | 'whatsapp';
export type RolMensajeChatbot = 'usuario' | 'asistente';

/** Cambio que el asistente propone hacer y que solo se ejecuta si la persona pulsa "Confirmar". */
export interface AccionChatbotTechLeap {
  tipo: string;
  id: string;
  estado: 'pendiente' | 'ejecutando' | 'confirmada' | 'cancelada' | 'expirada' | 'error';
  /** Acciones irreversibles (eliminar): el botón de confirmar se muestra en rojo. */
  peligrosa: boolean;
  resumen: string;
  /** Texto del botón de confirmar cuando no es el genérico (p. ej. «Sí, continuar» o «Sí, eliminar 23» en una eliminación en masa). */
  botonOk?: string;
}

export interface MensajeChatbotTechLeap {
  id: string;
  sesionId: string;
  canal: CanalChatbotTechLeap;
  usuarioEmail: string;
  rol: RolMensajeChatbot;
  texto: string;
  /** Solo en respuestas del asistente que proponen un cambio. */
  accion?: AccionChatbotTechLeap;
  createdAt: Date;
}

/** Preguntas sugeridas en el estado vacío — atajos reales sobre datos del área, no genéricas. */
export const PREGUNTAS_SUGERIDAS_CHATBOT_TECH_LEAP: string[] = [
  '¿Cómo vamos este mes? Dame un resumen general',
  '¿Qué vacantes siguen abiertas?',
  '¿Hay entrevistas o pruebas agendadas próximamente?',
  '¿Qué tareas tengo pendientes?',
];

/**
 * Interruptor del ChatBot de FullService.
 *
 * Hoy el módulo no está en funcionamiento, así que se retiró de lo que ve la persona: la barra lateral, la ruta (`/fullservice/chatbot`
 * y la antigua `/chatbot` redirigen al Dashboard de FullService) y la documentación. Todo el código del módulo se conserva intacto
 * (páginas, componentes, hooks y servicio en `src/features/chatbot/` y `src/services/chatbotService.ts`), igual que su permiso
 * `chatbot` en la matriz de acceso por rol.
 *
 * Para volver a mostrarlo basta con poner esto en `true`.
 *
 * No confundir con el ChatBot de Tech Leap (`src/features/tech-leap/`), que es otro módulo y sí funciona.
 */
export const CHATBOT_FULLSERVICE_HABILITADO = false;

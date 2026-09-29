// Store del ChatBot de Tech Leap — mismo patrón que historialStore.ts: filtra en Firestore con
// `where` (sin `orderBy`, para no exigir un índice compuesto) y ordena en el cliente sobre un
// resultado ya acotado a la propia conversación. La respuesta del asistente NUNCA se calcula
// aquí: `enviarMensajeChatbotTechLeap` solo llama a la Cloud Function `techLeapChatbotEnviarMensaje`
// (ver functions/index.js y techLeapAssistant.js) — la escritura real de ambos mensajes
// (pregunta y respuesta) la hace esa función con Admin SDK; este store solo suscribe la
// conversación en tiempo real y dispara el envío.
import { useEffect, useState } from 'react';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { db, functions } from '@/firebase';
import { convertDoc } from '@/services/firebaseService';
import { MensajeChatbotTechLeap } from './chatbotTechLeapData';

const COLLECTION = 'tech_leap_chatbot_mensajes';

/** Suscribe la conversación web del usuario autenticado (una sola conversación continua por
 * persona, sin lista de chats — ver la nota de diseño en ChatBotTechLeapPage.tsx). */
export function useMensajesChatbotTechLeap(usuarioEmail: string | undefined): MensajeChatbotTechLeap[] {
  const [mensajes, setMensajes] = useState<MensajeChatbotTechLeap[]>([]);

  useEffect(() => {
    if (!usuarioEmail) {
      setMensajes([]);
      return;
    }
    const q = query(collection(db, COLLECTION), where('usuarioEmail', '==', usuarioEmail.toLowerCase()), where('canal', '==', 'web'));
    return onSnapshot(q, (snap) => {
      const lista = snap.docs.map((d) => convertDoc<MensajeChatbotTechLeap>(d));
      lista.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
      setMensajes(lista);
    });
  }, [usuarioEmail]);

  return mensajes;
}

interface RespuestaChatbot {
  respuesta: string;
}

/** Envía una pregunta al asistente. No hace falta escribir el mensaje del usuario a Firestore
 * desde aquí: la Cloud Function lo hace, y el listener de arriba lo refleja solo — así la
 * pregunta y la respuesta quedan siempre en el mismo orden que las procesó el servidor, sin
 * depender de que el reloj del navegador y el del servidor coincidan. */
export async function enviarMensajeChatbotTechLeap(pregunta: string): Promise<string> {
  const llamar = httpsCallable<{ pregunta: string }, RespuestaChatbot>(functions, 'techLeapChatbotEnviarMensaje');
  const resultado = await llamar({ pregunta });
  return resultado.data.respuesta;
}

/** Vacía la conversación web de la persona autenticada (la de WhatsApp no se toca). */
export async function borrarConversacionChatbotTechLeap(): Promise<number> {
  const llamar = httpsCallable<Record<string, never>, { eliminados: number }>(functions, 'techLeapChatbotBorrarConversacion');
  const resultado = await llamar({});
  return resultado.data.eliminados;
}

/** Confirma o cancela una acción propuesta por el asistente. El cambio NO se ejecuta aquí: lo
 * hace la Cloud Function `techLeapChatbotResolverAccion` (la misma que usa WhatsApp), leyendo la
 * propuesta guardada en el servidor y comprobando de nuevo permisos y estado. El cliente solo
 * indica qué decidió la persona. */
export async function resolverAccionChatbotTechLeap(
  mensajeId: string,
  decision: 'confirmar' | 'cancelar',
): Promise<{ estado: string; texto: string }> {
  const llamar = httpsCallable<{ mensajeId: string; decision: string }, { estado: string; texto: string }>(functions, 'techLeapChatbotResolverAccion');
  const resultado = await llamar({ mensajeId, decision });
  return resultado.data;
}

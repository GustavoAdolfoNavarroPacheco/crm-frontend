// Store del ChatBot de Tech Leap — mismo patrón que historialStore.ts: filtra en Firestore con
// `where` (sin `orderBy`, para no exigir un índice compuesto) y ordena en el cliente sobre un
// resultado ya acotado a la propia conversación. La respuesta del asistente NUNCA se calcula
// aquí: `enviarMensajeChatbotTechLeap` solo llama a la Cloud Function `techLeapChatbotEnviarMensaje`
// (ver functions/index.js y techLeapAssistant.js) — la escritura real de ambos mensajes
// (pregunta y respuesta) la hace esa función con Admin SDK; este store solo suscribe la
// conversación en tiempo real y dispara el envío.
import { useEffect, useState } from 'react';
import { collection, query, where, onSnapshot, doc, getDoc } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { db, functions } from '@/firebase';
import { convertDoc } from '@/services/firebaseService';
import { AccionChatbotTechLeap, MensajeChatbotTechLeap } from './chatbotTechLeapData';
import { eliminarCandidatoTechLeap } from './candidatosStore';
import { cambiarEtapaOportunidadTechLeap } from './oportunidadesStore';
import type { Candidato } from './candidatosData';
import type { EtapaOportunidadTechLeap, OportunidadTechLeap } from './oportunidadesData';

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

/** Ejecuta en el navegador el cambio que propuso el asistente, con las MISMAS funciones que usan
 * las pantallas del CRM (historial, tareas automáticas, notificaciones, eliminación en cascada) y
 * bajo los permisos de quien confirma: si firestore.rules no se lo permite, falla aquí igual que
 * fallaría desde la pantalla. El asistente nunca escribe estos datos por su cuenta. */
export async function ejecutarAccionChatbotTechLeap(accion: AccionChatbotTechLeap, responsable: string): Promise<void> {
  if (accion.tipo === 'eliminar_candidato') {
    const snap = await getDoc(doc(db, 'tech_leap_candidatos', accion.id));
    if (!snap.exists()) throw new Error('El candidato ya no existe.');
    const candidato = convertDoc<Candidato>(snap);
    await eliminarCandidatoTechLeap(candidato.id, candidato.hojaVidaUrl);
    return;
  }
  const snap = await getDoc(doc(db, 'tech_leap_oportunidades', accion.id));
  if (!snap.exists()) throw new Error('La oportunidad ya no existe.');
  const oportunidad = convertDoc<OportunidadTechLeap>(snap);
  await cambiarEtapaOportunidadTechLeap(oportunidad, accion.etapa as EtapaOportunidadTechLeap, responsable, accion.motivo);
}

/** Deja constancia en la conversación de cómo terminó la acción (para retirar los botones) y
 * agrega el mensaje de cierre del asistente. No ejecuta nada por sí misma. */
export async function resolverAccionChatbotTechLeap(
  mensajeId: string,
  resultado: 'confirmada' | 'cancelada' | 'error',
  detalle?: string,
): Promise<void> {
  const llamar = httpsCallable<{ mensajeId: string; resultado: string; detalle?: string }, { ok: boolean }>(functions, 'techLeapChatbotResolverAccion');
  await llamar({ mensajeId, resultado, detalle });
}

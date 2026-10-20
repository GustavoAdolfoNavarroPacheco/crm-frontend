// Store de la conversación de Orbit. Filtra en Firestore con `where` (sin `orderBy`, para no exigir un índice compuesto) y ordena en el
// cliente sobre un resultado ya acotado a la propia conversación. La respuesta de Orbit NUNCA se calcula aquí: `enviarMensajeOrbit` solo
// llama a la Cloud Function `orbitEnviarMensaje` (functions/index.js), que escribe la pregunta y la respuesta con Admin SDK; este store
// solo suscribe la conversación en tiempo real y dispara el envío.
import { useEffect, useState } from 'react';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { db, functions } from '@/firebase';
import { convertDoc } from '@/services/firebaseService';
import type { MensajeOrbit } from './orbitChatData';
import type { EstadoSesion } from './whatsappLoginStore';

// Nombre heredado de cuando Orbit era solo de Tech Leap: la colección es la de las conversaciones de Orbit de todas las áreas.
const COLECCION = 'tech_leap_chatbot_mensajes';

/** Suscribe la conversación web de la persona autenticada (una sola conversación continua, sin lista de chats). */
export function useMensajesOrbit(usuarioEmail: string | undefined): MensajeOrbit[] {
  const [mensajes, setMensajes] = useState<MensajeOrbit[]>([]);

  useEffect(() => {
    if (!usuarioEmail) {
      setMensajes([]);
      return undefined;
    }
    const q = query(collection(db, COLECCION), where('usuarioEmail', '==', usuarioEmail.toLowerCase()), where('canal', '==', 'web'));
    return onSnapshot(
      q,
      (snap) => {
        const lista = snap.docs.map((d) => convertDoc<MensajeOrbit>(d));
        lista.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
        setMensajes(lista);
      },
      (error) => {
        console.error('No se pudo leer la conversación de Orbit', error);
        setMensajes([]);
      },
    );
  }, [usuarioEmail]);

  return mensajes;
}

/** Envía una pregunta a Orbit. No hace falta escribir el mensaje a Firestore desde aquí: la Cloud Function lo hace, y el listener de arriba
 * lo refleja solo, así la pregunta y la respuesta quedan en el orden en que las procesó el servidor. */
export interface EnvioOrbit {
  respuesta: string;
  /** La sesión web de la persona tras este mensaje (Segura o Privada), para mostrar cuánto falta para que se cierre. */
  sesion?: EstadoSesion;
  /** El mensaje pedía crear, editar o eliminar sin una Sesión Privada abierta: la pantalla abre la ventana para iniciarla. */
  requiereSesion?: { motivo: 'requerida' | 'sin_configurar' };
}

export async function enviarMensajeOrbit(pregunta: string): Promise<EnvioOrbit> {
  const llamar = httpsCallable<{ pregunta: string }, EnvioOrbit>(functions, 'orbitEnviarMensaje');
  const resultado = await llamar({ pregunta });
  return resultado.data;
}

/** Vacía la conversación web de la persona autenticada (la de WhatsApp no se toca). */
export async function borrarConversacionOrbit(): Promise<number> {
  const llamar = httpsCallable<Record<string, never>, { eliminados: number }>(functions, 'orbitBorrarConversacion');
  const resultado = await llamar({});
  return resultado.data.eliminados;
}

/** Confirma o cancela una acción que propuso Orbit (hoy, de Tech Leap). El cambio NO se ejecuta aquí: lo hace la Cloud Function
 * `orbitResolverAccion` (la misma que usa WhatsApp), leyendo la propuesta guardada en el servidor y comprobando de nuevo permisos y estado. */
export async function resolverAccionOrbit(mensajeId: string, decision: 'confirmar' | 'cancelar'): Promise<{ estado: string; texto: string; requiereSesion?: boolean }> {
  const llamar = httpsCallable<{ mensajeId: string; decision: string }, { estado: string; texto: string; requiereSesion?: boolean }>(functions, 'orbitResolverAccion');
  const resultado = await llamar({ mensajeId, decision });
  return resultado.data;
}

// Store del asistente por áreas — mismo patrón que chatbotTechLeapStore.ts: filtra en Firestore con `where` (sin `orderBy`, para no
// exigir un índice compuesto) y ordena en el cliente sobre un resultado ya acotado a la propia conversación. La respuesta del
// asistente NUNCA se calcula aquí: solo se llama a la Cloud Function (functions/asistenteAreas/), que escribe ambos mensajes con
// Admin SDK; este store suscribe la conversación en tiempo real y dispara el envío.
//
// Hay una conversación por persona Y por área: lo que se escribe en un área no aparece en otra.
import { useEffect, useState } from 'react';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { db, functions } from '@/firebase';
import { convertDoc } from '@/services/firebaseService';
import type { AreaAsistente, MensajeAsistenteArea } from './asistenteAreasData';

const COLECCION = 'chatbot_areas_mensajes';

/** Suscribe la conversación de la persona autenticada en UN área. */
export function useMensajesAsistenteArea(area: AreaAsistente, usuarioEmail: string | undefined): MensajeAsistenteArea[] {
  const [mensajes, setMensajes] = useState<MensajeAsistenteArea[]>([]);

  useEffect(() => {
    if (!usuarioEmail) {
      setMensajes([]);
      return undefined;
    }
    const q = query(collection(db, COLECCION), where('usuarioEmail', '==', usuarioEmail.toLowerCase()), where('area', '==', area));
    return onSnapshot(
      q,
      (snap) => {
        const lista = snap.docs.map((d) => convertDoc<MensajeAsistenteArea>(d));
        lista.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
        setMensajes(lista);
      },
      (error) => {
        console.error('No se pudo leer la conversación del asistente', error);
        setMensajes([]);
      },
    );
  }, [area, usuarioEmail]);

  return mensajes;
}

interface RespuestaAsistente {
  respuesta: string;
  /** true si ese mensaje ya se había respondido antes (reintento): el servidor devuelve la misma respuesta. */
  repetido: boolean;
}

/** Identificador del mensaje: el servidor lo usa para reconocer un reintento o un doble clic y no responder dos veces. */
export const nuevoIdMensaje = (): string => crypto.randomUUID();

/** Envía una pregunta al asistente del área. Nunca escribe el mensaje desde aquí: la Cloud Function lo hace y el listener lo refleja. */
export async function enviarMensajeAsistenteArea(area: AreaAsistente, mensaje: string, mensajeId: string = nuevoIdMensaje()): Promise<RespuestaAsistente> {
  const llamar = httpsCallable<{ area: AreaAsistente; mensaje: string; mensajeId: string }, RespuestaAsistente>(functions, 'asistenteAreaEnviarMensaje');
  const resultado = await llamar({ area, mensaje, mensajeId });
  return resultado.data;
}

/** Vacía la conversación de la persona autenticada en esa área (las de otras áreas no se tocan). */
export async function borrarConversacionAsistenteArea(area: AreaAsistente): Promise<number> {
  const llamar = httpsCallable<{ area: AreaAsistente }, { eliminados: number }>(functions, 'asistenteAreaBorrarConversacion');
  const resultado = await llamar({ area });
  return resultado.data.eliminados;
}

// Store respaldado por Firestore (colección 'tech_leap_historial'). A diferencia del resto de
// Tech Leap, la suscripción filtra por `entidadId` DIRECTAMENTE EN FIRESTORE (where), no en el
// cliente — esta colección crece sin límite (un registro por acción, para siempre), a
// diferencia de las colecciones pequeñas del resto del módulo donde sí es aceptable traer todo
// y filtrar en memoria. No se combina con `orderBy` en la propia query para no exigir un
// índice compuesto (`entidadId ==` + `orderBy(createdAt)` lo requeriría) — se ordena en el
// cliente, sobre un resultado ya acotado a una sola entidad.
import { useEffect, useState } from 'react';
import { collection, query, where, orderBy, limit, onSnapshot } from 'firebase/firestore';
import { db } from '@/firebase';
import { addItem, convertDoc } from '@/services/firebaseService';
import { EventoHistorialTechLeap, EntidadHistorialTechLeap } from './historialData';

const COLLECTION = 'tech_leap_historial';

export function useHistorialEntidad(entidadId: string | undefined): EventoHistorialTechLeap[] {
  const [eventos, setEventos] = useState<EventoHistorialTechLeap[]>([]);

  useEffect(() => {
    if (!entidadId) {
      setEventos([]);
      return;
    }
    const q = query(collection(db, COLLECTION), where('entidadId', '==', entidadId));
    return onSnapshot(q, (snap) => {
      const lista = snap.docs.map((d) => convertDoc<EventoHistorialTechLeap>(d));
      lista.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
      setEventos(lista);
    });
  }, [entidadId]);

  return eventos;
}

/** Últimos `cantidad` eventos de TODA la colección (sin filtrar por entidad) — a diferencia de
 * `useHistorialEntidad`, aquí sí se combina `orderBy` con la consulta a Firestore porque no hay
 * `where` de por medio (un solo campo ordenado no exige índice compuesto). Pensado para el
 * feed de "Actividad reciente" del Dashboard: es la primera vez que este log de auditoría se
 * muestra de forma agregada en vez de dentro de la ficha de una sola entidad. */
export function useHistorialReciente(cantidad: number): EventoHistorialTechLeap[] {
  const [eventos, setEventos] = useState<EventoHistorialTechLeap[]>([]);

  useEffect(() => {
    const q = query(collection(db, COLLECTION), orderBy('createdAt', 'desc'), limit(cantidad));
    return onSnapshot(q, (snap) => {
      setEventos(snap.docs.map((d) => convertDoc<EventoHistorialTechLeap>(d)));
    });
  }, [cantidad]);

  return eventos;
}

/** Registra un evento de auditoría. Se llama ÚNICAMENTE desde las funciones de escritura de
 * cada store (crearXxx/actualizarXxx/cambiarEstadoXxx) — nunca directamente desde un
 * componente — para que quede garantizado que ninguna escritura de negocio pasa sin dejar
 * rastro. Ver especificación funcional del módulo Tech Leap, sección 5.11. */
export async function registrarEventoHistorial(evento: {
  entidadTipo: EntidadHistorialTechLeap;
  entidadId: string;
  accion: string;
  campo?: string;
  valorAnterior?: string;
  valorNuevo?: string;
  responsable: string;
  motivo?: string;
}): Promise<void> {
  await addItem(COLLECTION, evento);
}

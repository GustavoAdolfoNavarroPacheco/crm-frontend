import { useEffect, useState } from 'react';
import { collection, limit, onSnapshot, orderBy, query, where } from 'firebase/firestore';
import { db } from '@/firebase';
import { convertDoc, escribirLote, nuevoIdDocumento, type OperacionLote } from '@/services/firebaseService';
import { AgendamientoHubux, SlotAgendamientoHubux } from './agendamientosHubuxData';
import {
  EventoHistorialAgendamientoHubux,
  diferenciasAgendamientoHubux,
  fotoHistorialAgendamientoHubux,
} from './historialAgendamientosHubuxData';
import { useColeccionFirestore } from '@/hooks/useColeccionFirestore';

const COLLECTION = 'hubux_agendamientos';
/** Solo lectura y creación (ver firestore.rules): el historial nunca se edita ni se borra. */
const COLLECTION_HISTORIAL = 'hubux_agendamientos_historial';

/** Igual que `useAgendamientosHubux`, pero también devuelve `cargando` (hasta la primera respuesta) para mostrar un esqueleto. */
export function useAgendamientosHubuxConEstado(enabled = true) {
  return useColeccionFirestore<AgendamientoHubux>(COLLECTION, 'createdAt', enabled);
}

export function useAgendamientosHubux(enabled = true): AgendamientoHubux[] {
  return useAgendamientosHubuxConEstado(enabled).datos;
}

/**
 * Crea varios agendamientos de una vez (varios espacios y/o repetición semanal) con los mismos
 * datos comunes, cada uno con su registro "Creado" en el historial, todo en una sola escritura
 * atómica. Si son más de uno comparten `serieId`. Quien llama ya debe haber descartado los slots
 * que chocan con agendamientos existentes (ver clasificarSlotsAgendamientoHubux).
 */
export async function crearAgendamientosHubuxLote(
  slots: SlotAgendamientoHubux[],
  comunes: Pick<AgendamientoHubux, 'estado' | 'cliente' | 'oportunidadId' | 'observaciones'>,
  usuario: string,
  nombreEspacio: (espacioId: string) => string,
): Promise<void> {
  if (slots.length === 0) return;
  const serieId = slots.length > 1 ? `serie_${Date.now()}` : undefined;
  const createdAt = new Date().toISOString();
  // Agendamiento + su registro de historial siempre consecutivos (pares): nunca quedan en
  // tandas distintas del writeBatch (ver escribirLote).
  const operaciones: OperacionLote[] = slots.flatMap((slot) => {
    const id = nuevoIdDocumento(COLLECTION);
    const agendamiento = { ...slot, ...comunes, serieId, origen: 'manual' as const, createdAt };
    return [
      { tipo: 'crear' as const, coleccion: COLLECTION, id, data: agendamiento },
      {
        tipo: 'crear' as const,
        coleccion: COLLECTION_HISTORIAL,
        data: { ...fotoHistorialAgendamientoHubux(agendamiento, id, 'Creado', usuario, nombreEspacio(slot.espacioId)) },
      },
    ];
  });
  await escribirLote(operaciones);
}

/** Guarda los cambios y, si algo cambió de verdad, deja el registro "Modificado" con el detalle. */
export async function actualizarAgendamientoHubux(
  agendamiento: AgendamientoHubux,
  cambios: Partial<AgendamientoHubux>,
  usuario: string,
  espacioNombre: string,
): Promise<void> {
  const diferencias = diferenciasAgendamientoHubux(agendamiento, cambios);
  const operaciones: OperacionLote[] = [
    { tipo: 'actualizar', coleccion: COLLECTION, id: agendamiento.id, data: { ...cambios, updatedAt: new Date().toISOString() } },
  ];
  if (diferencias.length > 0) {
    operaciones.push({
      tipo: 'crear',
      coleccion: COLLECTION_HISTORIAL,
      data: { ...fotoHistorialAgendamientoHubux({ ...agendamiento, ...cambios }, agendamiento.id, 'Modificado', usuario, espacioNombre, diferencias) },
    });
  }
  await escribirLote(operaciones);
}

/** Elimina el agendamiento; su registro "Eliminado" conserva cómo estaba al borrarse. */
export async function eliminarAgendamientoHubux(agendamiento: AgendamientoHubux, usuario: string, espacioNombre: string): Promise<void> {
  await escribirLote([
    { tipo: 'eliminar', coleccion: COLLECTION, id: agendamiento.id },
    {
      tipo: 'crear',
      coleccion: COLLECTION_HISTORIAL,
      data: { ...fotoHistorialAgendamientoHubux(agendamiento, agendamiento.id, 'Eliminado', usuario, espacioNombre) },
    },
  ]);
}

/** Sin esto, un rechazo de Firestore (p. ej. reglas aún no desplegadas) solo dejaría el
 * historial vacío sin ninguna pista de por qué. */
function avisarErrorHistorial(error: Error) {
  console.error('[Hubux] No se pudo leer el historial de agendamientos:', error.message);
}

/** Historial de UN agendamiento, del más reciente al más antiguo. Filtra en Firestore (where) y
 * ordena en el cliente para no exigir un índice compuesto — mismo criterio que el historial de
 * Tech Leap (ver tech-leap/data/historialStore.ts). */
export function useHistorialAgendamientoHubux(agendamientoId: string | undefined): EventoHistorialAgendamientoHubux[] {
  const [eventos, setEventos] = useState<EventoHistorialAgendamientoHubux[]>([]);

  useEffect(() => {
    if (!agendamientoId) {
      setEventos([]);
      return;
    }
    const q = query(collection(db, COLLECTION_HISTORIAL), where('agendamientoId', '==', agendamientoId));
    return onSnapshot(q, (snap) => {
      const lista = snap.docs.map((d) => convertDoc<EventoHistorialAgendamientoHubux>(d));
      lista.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
      setEventos(lista);
    }, avisarErrorHistorial);
  }, [agendamientoId]);

  return eventos;
}

/** Últimos `cantidad` registros de todo el historial — incluye agendamientos ya eliminados, que
 * no tienen ficha propia donde consultarlos. Solo se suscribe mientras `enabled` (p. ej. con el
 * panel de historial abierto). */
export function useHistorialAgendamientosRecienteHubux(cantidad: number, enabled: boolean): EventoHistorialAgendamientoHubux[] {
  const [eventos, setEventos] = useState<EventoHistorialAgendamientoHubux[]>([]);

  useEffect(() => {
    if (!enabled) return;
    const q = query(collection(db, COLLECTION_HISTORIAL), orderBy('createdAt', 'desc'), limit(cantidad));
    return onSnapshot(q, (snap) => {
      setEventos(snap.docs.map((d) => convertDoc<EventoHistorialAgendamientoHubux>(d)));
    }, avisarErrorHistorial);
  }, [cantidad, enabled]);

  return eventos;
}

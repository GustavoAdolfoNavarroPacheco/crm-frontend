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

/** Fecha (createdAt) del primer evento en que cada Vacante pasó a estado "Cubierta" — usado por
 * Reportes para el KPI "tiempo promedio para cubrir una vacante" (§8.2, marcado como
 * PARCIALMENTE RESUELTO en la verificación de requerimientos por falta de este dato). Se
 * consulta filtrando por entidadTipo + campo + valorNuevo (3 igualdades) en vez de traer toda
 * la colección — Firestore resuelve varias igualdades sobre campos distintos sin necesitar un
 * índice compuesto manual. Si una Vacante pasó a "Cubierta" más de una vez (reabierta y vuelta
 * a cubrir), se conserva la PRIMERA fecha: es la que responde "cuánto tardó en cubrirse por
 * primera vez", que es la pregunta que hizo el área. */
export function useFechasVacanteCubierta(): Map<string, Date> {
  const [mapa, setMapa] = useState<Map<string, Date>>(new Map());

  useEffect(() => {
    const q = query(
      collection(db, COLLECTION),
      where('entidadTipo', '==', 'Vacante'),
      where('campo', '==', 'estado'),
      where('valorNuevo', '==', 'Cubierta'),
    );
    return onSnapshot(q, (snap) => {
      const eventos = snap.docs.map((d) => convertDoc<EventoHistorialTechLeap>(d));
      const porVacante = new Map<string, Date>();
      eventos.forEach((ev) => {
        const actual = porVacante.get(ev.entidadId);
        if (!actual || ev.createdAt.getTime() < actual.getTime()) {
          porVacante.set(ev.entidadId, ev.createdAt);
        }
      });
      setMapa(porVacante);
    });
  }, []);

  return mapa;
}

/** Días entre que una Oportunidad entró a la etapa "Perfiles enviados" y el siguiente cambio de
 * etapa (a "En entrevistas", o directo a Ganada/Perdida) — usado por Reportes para el KPI
 * "tiempo de respuesta de la empresa" (§8.2). Definición acordada con el área: mide cuánto
 * tarda la empresa en reaccionar una vez que ya recibió los perfiles, no el proceso completo.
 * Trae TODOS los cambios de etapa (no solo los que llegan a "Perfiles enviados") porque hace
 * falta el evento SIGUIENTE al de entrada para saber cuándo salió de ese estado. */
export function useTiempoRespuestaEmpresaPorOportunidad(): Map<string, number> {
  const [mapa, setMapa] = useState<Map<string, number>>(new Map());

  useEffect(() => {
    const q = query(
      collection(db, COLLECTION),
      where('entidadTipo', '==', 'Oportunidad'),
      where('campo', '==', 'etapa'),
    );
    return onSnapshot(q, (snap) => {
      const eventos = snap.docs.map((d) => convertDoc<EventoHistorialTechLeap>(d));
      const porOportunidad = new Map<string, EventoHistorialTechLeap[]>();
      eventos.forEach((ev) => {
        if (!porOportunidad.has(ev.entidadId)) porOportunidad.set(ev.entidadId, []);
        porOportunidad.get(ev.entidadId)!.push(ev);
      });

      const resultado = new Map<string, number>();
      porOportunidad.forEach((lista, oportunidadId) => {
        lista.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
        const idxEntrada = lista.findIndex((ev) => ev.valorNuevo === 'Perfiles enviados');
        if (idxEntrada === -1) return;
        const eventoSalida = lista[idxEntrada + 1];
        if (!eventoSalida) return;
        const dias = (eventoSalida.createdAt.getTime() - lista[idxEntrada].createdAt.getTime()) / (24 * 60 * 60 * 1000);
        if (dias >= 0) resultado.set(oportunidadId, dias);
      });
      setMapa(resultado);
    });
  }, []);

  return mapa;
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

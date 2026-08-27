// Store en memoria (dura solo la sesión del navegador) para que aprobar/rechazar una
// solicitud actualice de inmediato las tarjetas y los contadores, sin necesidad de un
// backend real — mismo patrón que formacionesStore.ts en el módulo de IA Academy.
import { useSyncExternalStore } from 'react';
import { SOLICITUDES_PERMISO as SEED, SolicitudPermiso } from './permisosData';

let solicitudes: SolicitudPermiso[] = SEED;
const listeners = new Set<() => void>();

function emitChange() {
  listeners.forEach((listener) => listener());
}

export function aprobarSolicitud(id: string) {
  solicitudes = solicitudes.map((s) => (s.id === id ? { ...s, estado: 'Aprobado', motivoRechazo: undefined } : s));
  emitChange();
}

export function rechazarSolicitud(id: string, motivoRechazo: string) {
  solicitudes = solicitudes.map((s) => (s.id === id ? { ...s, estado: 'Rechazado', motivoRechazo } : s));
  emitChange();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot() {
  return solicitudes;
}

export function useSolicitudesPermiso(): SolicitudPermiso[] {
  return useSyncExternalStore(subscribe, getSnapshot);
}

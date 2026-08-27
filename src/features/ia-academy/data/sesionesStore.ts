// Store en memoria (dura solo la sesión del navegador) para que una sesión creada desde
// el Calendario aparezca de inmediato en el detalle de su formación — mismo patrón que
// formacionesStore.ts y calendarioStore.ts.
import { useSyncExternalStore } from 'react';
import { SESIONES as SEED, Sesion } from './formacionesData';

let sesiones: Sesion[] = SEED;
let nextId = SEED.length + 1;
const listeners = new Set<() => void>();

function emitChange() {
  listeners.forEach((listener) => listener());
}

export function addSesion(sesion: Omit<Sesion, 'id'>): Sesion {
  const nueva: Sesion = { ...sesion, id: `s-${String(nextId++).padStart(2, '0')}` };
  sesiones = [nueva, ...sesiones];
  emitChange();
  return nueva;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot() {
  return sesiones;
}

export function useSesiones(): Sesion[] {
  return useSyncExternalStore(subscribe, getSnapshot);
}

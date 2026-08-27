// Store en memoria (dura solo la sesión del navegador) para que "Crear sesión desde
// calendario" agregue bloques reales a la grilla — mismo patrón que formacionesStore.ts.
import { useSyncExternalStore } from 'react';
import { BLOQUES_CALENDARIO as SEED, BloqueCalendario } from './calendarioData';

let bloques: BloqueCalendario[] = SEED;
let nextId = SEED.length + 1;
const listeners = new Set<() => void>();

function emitChange() {
  listeners.forEach((listener) => listener());
}

export function addBloques(nuevos: Omit<BloqueCalendario, 'id'>[]): BloqueCalendario[] {
  const creados = nuevos.map((b) => ({ ...b, id: `b-${String(nextId++).padStart(2, '0')}` }));
  bloques = [...bloques, ...creados];
  emitChange();
  return creados;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot() {
  return bloques;
}

export function useBloquesCalendario(): BloqueCalendario[] {
  return useSyncExternalStore(subscribe, getSnapshot);
}

// Store en memoria (dura solo la sesión del navegador, se reinicia al recargar
// — igual que el resto de datos estáticos de este módulo) para que una
// formación creada desde el formulario aparezca de inmediato en el listado,
// sin necesidad de un backend real. useSyncExternalStore es el primitivo de
// React pensado exactamente para este caso: estado mutable fuera de React,
// con re-render automático de quien lo consuma.
import { useSyncExternalStore } from 'react';
import { FORMACIONES as FORMACIONES_SEED, Formacion } from './formacionesData';

let formaciones: Formacion[] = FORMACIONES_SEED;
let nextId = FORMACIONES_SEED.length + 1;
const listeners = new Set<() => void>();

function emitChange() {
  listeners.forEach((listener) => listener());
}

export function addFormacion(formacion: Omit<Formacion, 'id'>) {
  const nueva: Formacion = { ...formacion, id: `f-${String(nextId++).padStart(2, '0')}` };
  formaciones = [nueva, ...formaciones];
  emitChange();
  return nueva;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot() {
  return formaciones;
}

export function useFormaciones(): Formacion[] {
  return useSyncExternalStore(subscribe, getSnapshot);
}

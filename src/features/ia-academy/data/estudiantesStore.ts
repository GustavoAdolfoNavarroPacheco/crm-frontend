import { useSyncExternalStore } from 'react';
import {
  ESTUDIANTES_SEED,
  Estudiante,
  METRICAS_BASE_ESTUDIANTES,
} from './estudiantesData';

let estudiantes: Estudiante[] = [...ESTUDIANTES_SEED];
let nextId = ESTUDIANTES_SEED.length + 1;
const listeners = new Set<() => void>();

function emitChange() {
  listeners.forEach((listener) => listener());
}

export function addEstudiante(
  nuevo: Omit<Estudiante, 'id' | 'inscritoDesde' | 'formacionesCount' | 'fechaFinalizacion'> & {
    inscritoDesde?: string;
    fechaFinalizacion?: string | null;
    formacionesCount?: number;
  }
): Estudiante {
  const now = new Date();
  const dia = now.getDate();
  const mes = now.getMonth() + 1;
  const anio = now.getFullYear();
  const fechaStr = `${dia}/${mes}/${anio}`;

  const creado: Estudiante = {
    ...nuevo,
    id: `est-${String(nextId++).padStart(2, '0')}`,
    inscritoDesde: nuevo.inscritoDesde ?? fechaStr,
    fechaFinalizacion: nuevo.fechaFinalizacion ?? null,
    formacionesCount: nuevo.formacionesCount ?? 1,
  };

  estudiantes = [creado, ...estudiantes];
  emitChange();
  return creado;
}

export function updateEstudiante(id: string, updates: Partial<Estudiante>) {
  estudiantes = estudiantes.map((e) => (e.id === id ? { ...e, ...updates } : e));
  emitChange();
}

export function deleteEstudiante(id: string) {
  estudiantes = estudiantes.filter((e) => e.id !== id);
  emitChange();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot() {
  return estudiantes;
}

export function useEstudiantes(): Estudiante[] {
  return useSyncExternalStore(subscribe, getSnapshot);
}

export function useEstudiantesMetrics() {
  const list = useEstudiantes();
  const diffCount = list.length - ESTUDIANTES_SEED.length;

  const formadosCount = list.filter((e) => e.estado === 'Formado').length;
  const enFormacionCount = list.filter((e) => e.estado === 'En formación').length;
  const sinIniciarCount = list.filter((e) => e.estado === 'Sin iniciar').length;

  // Ajustamos dinámicamente con la base visual del CRM
  const seedFormados = ESTUDIANTES_SEED.filter((e) => e.estado === 'Formado').length;
  const seedEnFormacion = ESTUDIANTES_SEED.filter((e) => e.estado === 'En formación').length;
  const seedSinIniciar = ESTUDIANTES_SEED.filter((e) => e.estado === 'Sin iniciar').length;

  return {
    total: Math.max(list.length, METRICAS_BASE_ESTUDIANTES.total + diffCount),
    formados: Math.max(formadosCount, METRICAS_BASE_ESTUDIANTES.formados + (formadosCount - seedFormados)),
    enFormacion: Math.max(enFormacionCount, METRICAS_BASE_ESTUDIANTES.enFormacion + (enFormacionCount - seedEnFormacion)),
    sinIniciar: Math.max(sinIniciarCount, METRICAS_BASE_ESTUDIANTES.sinIniciar + (sinIniciarCount - seedSinIniciar)),
  };
}

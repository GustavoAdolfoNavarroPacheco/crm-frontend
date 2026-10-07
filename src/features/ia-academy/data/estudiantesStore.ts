// Store respaldado por Firestore (colección 'ia_academy_estudiantes') — mismo patrón que
// formacionesStore.ts, salvo que el id del documento es la cédula normalizada (en vez de un
// id autogenerado): así Firestore mismo impide duplicados (dos escrituras con la misma
// cédula apuntan al mismo doc), incluyendo desde /registro/:id, una página pública sin login
// que por seguridad no puede leer la colección completa para comparar cédulas del lado del
// cliente — ver reglas de 'ia_academy_estudiantes' en firestore.rules.
import { setItem, updateItem, deleteItem } from '@/services/firebaseService';
import { Estudiante } from './estudiantesData';
import { useColeccionFirestore } from '@/hooks/useColeccionFirestore';

const COLLECTION = 'ia_academy_estudiantes';

/** Quita espacios (incl. internos, por si alguien los usa como separador de miles) para que
 * la misma cédula escrita con distinto formato siga mapeando al mismo id de documento. */
export function normalizeCedula(cedula: string): string {
  return cedula.replace(/\s+/g, '').trim();
}

/** Igual que `useEstudiantes`, pero también devuelve `cargando` (hasta la primera respuesta) para mostrar un esqueleto. */
export function useEstudiantesConEstado() {
  return useColeccionFirestore<Estudiante>(COLLECTION, 'createdAt');
}

export function useEstudiantes(): Estudiante[] {
  return useEstudiantesConEstado().datos;
}

/** Lanza si la cédula está vacía o si el documento ya existe y quien escribe no tiene permiso
 * para sobreescribirlo (p. ej. un registro público duplicado — bloqueado por las reglas). */
export async function addEstudiante(
  nuevo: Omit<Estudiante, 'id' | 'inscritoDesde' | 'formacionesCount' | 'fechaFinalizacion'> & {
    inscritoDesde?: string;
    fechaFinalizacion?: string | null;
    formacionesCount?: number;
  },
) {
  const docId = normalizeCedula(nuevo.cedula);
  if (!docId) throw new Error('La cédula es obligatoria.');

  const now = new Date();
  const fechaStr = `${now.getDate()}/${now.getMonth() + 1}/${now.getFullYear()}`;

  // A diferencia de addItem, setItem NO agrega createdAt automáticamente — hay que
  // ponerlo a mano. Sin esto, useEstudiantes() (que ordena por createdAt) excluye
  // silenciosamente al estudiante de toda la app: no aparece en Estudiantes ni en la
  // lista de "Estudiantes Vinculados" de la sesión, aunque el documento sí se creó bien
  // (así se manifestó este bug: el cupo bajaba, pero el estudiante no aparecía en ningún lado).
  await setItem(COLLECTION, docId, {
    ...nuevo,
    cedula: docId,
    inscritoDesde: nuevo.inscritoDesde ?? fechaStr,
    fechaFinalizacion: nuevo.fechaFinalizacion ?? null,
    formacionesCount: nuevo.formacionesCount ?? 1,
    createdAt: now,
  });
}

export async function updateEstudiante(id: string, updates: Partial<Estudiante>) {
  await updateItem(COLLECTION, id, updates);
}

export async function deleteEstudiante(id: string) {
  await deleteItem(COLLECTION, id);
}

export function useEstudiantesMetrics() {
  const list = useEstudiantes();
  return {
    total: list.length,
    formados: list.filter((e) => e.estado === 'Formado').length,
    enFormacion: list.filter((e) => e.estado === 'En formación').length,
    sinIniciar: list.filter((e) => e.estado === 'Sin iniciar').length,
  };
}

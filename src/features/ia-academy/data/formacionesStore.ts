// Store respaldado por Firestore (colección 'ia_academy_formaciones') — mismo patrón
// genérico que el resto del CRM (ver src/services/firebaseService.ts y DataContext.tsx).
import { collection, query, where, getDocs, deleteDoc } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL, deleteObject } from 'firebase/storage';
import { db, storage } from '@/firebase';
import { addItem, updateItem, deleteItem, incrementField } from '@/services/firebaseService';
import { Formacion } from './formacionesData';
import { eliminarAsistenciaPorSesiones } from './asistenciaStore';
import { useColeccionFirestore } from '@/hooks/useColeccionFirestore';

const COLLECTION = 'ia_academy_formaciones';

/** Igual que `useFormaciones`, pero también devuelve `cargando` (hasta la primera respuesta) para mostrar un esqueleto. */
export function useFormacionesConEstado() {
  return useColeccionFirestore<Formacion>(COLLECTION, 'createdAt');
}

export function useFormaciones(): Formacion[] {
  return useFormacionesConEstado().datos;
}

/** Sube un archivo de propuesta a Firebase Storage */
export async function uploadPropuestaFile(
  file: File,
  formacionId?: string,
): Promise<{ url: string; nombre: string }> {
  const cleanName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const path = `ia-academy/formaciones/${formacionId || 'general'}/propuesta_${Date.now()}_${cleanName}`;
  const storageRef = ref(storage, path);
  const snapshot = await uploadBytes(storageRef, file);
  const url = await getDownloadURL(snapshot.ref);
  return { url, nombre: file.name };
}

/** Elimina un archivo de propuesta de Firebase Storage de forma segura */
export async function deletePropuestaFile(url?: string | null): Promise<void> {
  if (!url || !url.startsWith('http')) return;
  try {
    const storageRef = ref(storage, url);
    await deleteObject(storageRef);
  } catch (err) {
    // Si el archivo ya no existe o es una URL externa, no bloquea el flujo
    console.warn('No se pudo eliminar el archivo de Storage:', err);
  }
}

export async function addFormacion(
  formacion: Omit<Formacion, 'id'>,
  file?: File | null,
): Promise<string> {
  let propuestaUrl = formacion.propuestaUrl ?? null;
  let propuestaNombre = formacion.propuestaNombre ?? null;

  if (file) {
    const res = await uploadPropuestaFile(file);
    propuestaUrl = res.url;
    propuestaNombre = res.nombre;
  }

  const docRef = await addItem(COLLECTION, {
    ...formacion,
    propuestaUrl,
    propuestaNombre,
  });

  return docRef.id;
}

export interface UpdateFormacionOptions {
  newFile?: File | null;
  removeOldFile?: boolean;
  oldPropuestaUrl?: string | null;
}

export async function updateFormacion(
  id: string,
  updates: Partial<Formacion>,
  options?: UpdateFormacionOptions,
): Promise<void> {
  const finalUpdates = { ...updates };

  if (options?.removeOldFile || options?.newFile) {
    if (options?.oldPropuestaUrl) {
      await deletePropuestaFile(options.oldPropuestaUrl);
    }
    finalUpdates.propuestaUrl = null;
    finalUpdates.propuestaNombre = null;
  }

  if (options?.newFile) {
    const res = await uploadPropuestaFile(options.newFile, id);
    finalUpdates.propuestaUrl = res.url;
    finalUpdates.propuestaNombre = res.nombre;
  }

  await updateItem(COLLECTION, id, finalUpdates);
}

export interface DeleteFormacionOptions {
  propuestaUrl?: string | null;
  deleteAssociatedSesiones?: boolean;
}

export async function deleteFormacion(
  id: string,
  options?: DeleteFormacionOptions,
): Promise<void> {
  // 1. Eliminar archivo de propuesta si existe
  if (options?.propuestaUrl) {
    await deletePropuestaFile(options.propuestaUrl);
  }

  // 2. Eliminar sesiones y bloques de calendario asociados si aplica (por defecto sí)
  if (options?.deleteAssociatedSesiones !== false) {
    try {
      const sesionesRef = collection(db, 'ia_academy_sesiones');
      const sesionesQuery = query(sesionesRef, where('formacionId', '==', id));
      const sesionesSnap = await getDocs(sesionesQuery);

      const sesionIds = sesionesSnap.docs.map((d) => d.id);

      // Eliminar documentos de sesiones
      await Promise.all(sesionesSnap.docs.map((d) => deleteDoc(d.ref)));

      // Eliminar bloques de calendario de esas sesiones
      if (sesionIds.length > 0) {
        const bloquesRef = collection(db, 'ia_academy_calendario_bloques');
        for (const sId of sesionIds) {
          const bloqueQuery = query(bloquesRef, where('sesionId', '==', sId));
          const bloqueSnap = await getDocs(bloqueQuery);
          await Promise.all(bloqueSnap.docs.map((b) => deleteDoc(b.ref)));
        }
      }

      // Eliminar registros de asistencia de esas sesiones (si no, quedan huérfanos)
      await eliminarAsistenciaPorSesiones(sesionIds);
    } catch (err) {
      console.warn('Error al limpiar sesiones, bloques o asistencia asociados:', err);
    }
  }

  // 3. Eliminar la formación en Firestore
  await deleteItem(COLLECTION, id);
}

/** Ocupa un cupo (registro de un nuevo estudiante) — incremento atómico para que los cupos
 * mostrados en /registro/:id se mantengan correctos incluso con registros concurrentes. */
export async function ocuparCupo(id: string) {
  await incrementField(COLLECTION, id, 'personasActuales', 1);
}

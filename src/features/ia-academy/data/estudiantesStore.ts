// Store respaldado por Firestore (colección 'ia_academy_estudiantes') — mismo patrón que
// formacionesStore.ts, salvo que el id del documento es la cédula normalizada (en vez de un
// id autogenerado): así Firestore mismo impide duplicados (dos escrituras con la misma
// cédula apuntan al mismo doc), incluyendo desde /registro/:id, una página pública sin login
// que por seguridad no puede leer la colección completa para comparar cédulas del lado del
// cliente — ver reglas de 'ia_academy_estudiantes' en firestore.rules.
import { setItem, updateItem, deleteItem, escribirLote, leerDocumentoDelServidor } from '@/services/firebaseService';
import { Estudiante } from './estudiantesData';
import type { Formacion } from './formacionesData';
import { useColeccionFirestore } from '@/hooks/useColeccionFirestore';
import { causaErrorRegistro, mensajeErrorRegistro } from './registroErrores';

const COLLECTION = 'ia_academy_estudiantes';
/** Mismo nombre que en formacionesStore.ts. Se repite aquí porque formacionesStore importa asistenciaStore, que a su vez
 * importa este archivo: importarla desde aquí cerraría un ciclo entre módulos. */
const COLECCION_FORMACIONES = 'ia_academy_formaciones';

/** Fecha de inscripción tal como se muestra en la app (d/m/aaaa, sin ceros a la izquierda). */
function fechaInscripcion(fecha: Date): string {
  return `${fecha.getDate()}/${fecha.getMonth() + 1}/${fecha.getFullYear()}`;
}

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
  const fechaStr = fechaInscripcion(now);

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

/** Datos que la persona escribe en /registro/:id. El documento sale de `cedula`; el resto del registro lo pone el sistema. */
export type DatosRegistroPublico = Omit<Estudiante, 'id' | 'inscritoDesde' | 'formacionesCount' | 'fechaFinalizacion'>;

/**
 * Registro público (/registro/:id): inscribe al estudiante y ocupa un cupo en UN solo lote. Antes eran dos escrituras
 * seguidas: si la segunda fallaba (cupo agotado por otro registro, por ejemplo), el estudiante ya quedaba inscrito y la
 * persona recibía un error. Con el lote, o se inscribe y se ocupa el cupo, o no pasa nada. Lanza si la cédula está vacía
 * o si las reglas niegan la escritura; `errorRegistroPublico` traduce ese fallo a un mensaje.
 */
export async function registrarEstudiantePublico(formacionId: string, nuevo: DatosRegistroPublico) {
  const docId = normalizeCedula(nuevo.cedula);
  if (!docId) throw new Error('La cédula es obligatoria.');

  await escribirLote([
    {
      tipo: 'crear',
      coleccion: COLLECTION,
      id: docId,
      data: { ...nuevo, cedula: docId, inscritoDesde: fechaInscripcion(new Date()), fechaFinalizacion: null, formacionesCount: 1 },
    },
    { tipo: 'incrementar', coleccion: COLECCION_FORMACIONES, id: formacionId, campo: 'personasActuales', cantidad: 1 },
  ]);
}

export interface ErrorRegistroPublico {
  /** `documento` marca el campo de la cédula; `general`, el envío completo. */
  campo: 'documento' | 'general';
  mensaje: string;
}

/**
 * Traduce un registro público fallido a un mensaje para la persona. Un `permission-denied` tiene dos causas que las reglas
 * no distinguen: el documento ya está inscrito (esta página no puede leer la colección para comprobarlo) o no quedan
 * cupos. El cupo sí se puede leer del servidor, así que se mira ahí antes de culpar al documento.
 */
export async function errorRegistroPublico(err: unknown, formacionId: string): Promise<ErrorRegistroPublico> {
  const causa = causaErrorRegistro(err);
  if (causa !== 'duplicado') {
    return { campo: causa === 'invalido' ? 'documento' : 'general', mensaje: mensajeErrorRegistro(err) };
  }
  // Si esta lectura también falla, se conserva la causa más probable (documento repetido) y queda constancia en consola.
  const formacion = await leerDocumentoDelServidor<Formacion>(COLECCION_FORMACIONES, formacionId).catch((lecturaErr) => {
    console.warn('No se pudo leer el cupo de la formación para explicar el rechazo del registro:', lecturaErr);
    return null;
  });
  if (formacion && formacion.personasActuales >= formacion.personasCapacidad) {
    return { campo: 'general', mensaje: 'No hay cupos disponibles para esta formación.' };
  }
  return { campo: 'documento', mensaje: mensajeErrorRegistro(err) };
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

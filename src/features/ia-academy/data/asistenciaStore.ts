// Store respaldado por Firestore (colección 'ia_academy_asistencia') — mismo patrón que
// formacionesStore.ts. Doc ID compuesto `${sesionId}_${estudianteId}` para que marcar
// asistencia sea un upsert directo (setItem con merge), sin necesidad de buscar primero.
import { collection, doc, query, where, getDocs, writeBatch } from 'firebase/firestore';
import { db } from '@/firebase';
import { setItem } from '@/services/firebaseService';
import { RegistroAsistencia, MetricasAsistenciaEstudiante, MetricasAsistenciaFormacion } from './asistenciaData';
import { Estudiante } from './estudiantesData';
import { normalizeCedula } from './estudiantesStore';
import { Sesion } from './formacionesData';
import { useColeccionFirestore } from '@/hooks/useColeccionFirestore';

const COLLECTION = 'ia_academy_asistencia';

/** Autoconfirmación pública de asistencia (escaneo de QR, sin login — ver
 * AsistenciaPublicaPage.tsx). El estudiante nunca se identifica por su id de documento (no
 * lo conoce): entra su cédula, que es exactamente el id de documento normalizado en
 * `ia_academy_estudiantes` (ver normalizeCedula() en estudiantesStore.ts) — por eso alcanza
 * con normalizarla aquí para construir el mismo id compuesto que usa marcarAsistencia().
 * Quién puede escribir esto, y qué le exige, vive en firestore.rules (no aquí): valida por
 * lectura cruzada que el estudiante pertenece a la formación de la sesión escaneada, y solo
 * permite presente:true (nunca desmarcar). Si la cédula no existe o no pertenece a esa
 * formación, Firestore rechaza la escritura con "permission-denied". */
export async function confirmarAsistenciaPublica(sesionId: string, cedula: string): Promise<void> {
  const estudianteId = normalizeCedula(cedula);
  if (!estudianteId) throw new Error('Ingresa tu número de documento.');
  await setItem(COLLECTION, `${sesionId}_${estudianteId}`, { sesionId, estudianteId, presente: true });
}

/** Igual que `useAsistencia`, pero también devuelve `cargando` (hasta la primera respuesta) para mostrar un esqueleto. */
export function useAsistenciaConEstado() {
  return useColeccionFirestore<RegistroAsistencia>(COLLECTION);
}

export function useAsistencia(): RegistroAsistencia[] {
  return useAsistenciaConEstado().datos;
}

export async function marcarAsistencia(sesionId: string, estudianteId: string, presente: boolean): Promise<void> {
  await setItem(COLLECTION, `${sesionId}_${estudianteId}`, { sesionId, estudianteId, presente });
}

/** Guarda múltiples registros de asistencia de manera atómica con writeBatch */
export async function marcarAsistenciaLote(
  registros: Array<{ sesionId: string; estudianteId: string; presente: boolean }>,
): Promise<void> {
  if (registros.length === 0) return;

  const batch = writeBatch(db);
  registros.forEach((r) => {
    const docRef = doc(db, COLLECTION, `${r.sesionId}_${r.estudianteId}`);
    batch.set(docRef, { sesionId: r.sesionId, estudianteId: r.estudianteId, presente: r.presente }, { merge: true });
  });

  await batch.commit();
}

/** Marca a todos los estudiantes vinculados en una sesión como presentes o ausentes */
export async function marcarTodosSesion(
  sesionId: string,
  estudianteIds: string[],
  presente: boolean,
): Promise<void> {
  if (estudianteIds.length === 0) return;
  const items = estudianteIds.map((estudianteId) => ({
    sesionId,
    estudianteId,
    presente,
  }));
  await marcarAsistenciaLote(items);
}

/** Marca todas las sesiones para un estudiante como presentes o ausentes */
export async function marcarTodosEstudiante(
  estudianteId: string,
  sesionIds: string[],
  presente: boolean,
): Promise<void> {
  if (sesionIds.length === 0) return;
  const items = sesionIds.map((sesionId) => ({
    sesionId,
    estudianteId,
    presente,
  }));
  await marcarAsistenciaLote(items);
}

/** Elimina los registros de asistencia de una o más sesiones (llamar al borrar una sesión o
 * una formación completa — si no, quedan huérfanos en Firestore indefinidamente). */
export async function eliminarAsistenciaPorSesiones(sesionIds: string[]): Promise<void> {
  const idsValidos = sesionIds.filter(Boolean);
  if (idsValidos.length === 0) return;

  const asistenciaRef = collection(db, COLLECTION);
  const batch = writeBatch(db);
  let hayOperaciones = false;

  for (const sesionId of idsValidos) {
    const q = query(asistenciaRef, where('sesionId', '==', sesionId));
    const snap = await getDocs(q);
    snap.docs.forEach((d) => {
      batch.delete(d.ref);
      hayOperaciones = true;
    });
  }

  if (hayOperaciones) {
    await batch.commit();
  }
}

/** Calcula las métricas individuales de asistencia para un estudiante */
export function calcularMetricasEstudiante(
  estudianteId: string,
  sesionIds: string[],
  registros: RegistroAsistencia[],
): MetricasAsistenciaEstudiante {
  const totalSesiones = sesionIds.length;
  if (totalSesiones === 0) {
    return { estudianteId, totalSesiones: 0, asistencias: 0, inasistencias: 0, porcentaje: 0 };
  }

  const sesionIdSet = new Set(sesionIds);
  let asistencias = 0;
  let inasistencias = 0;

  registros.forEach((r) => {
    if (r.estudianteId === estudianteId && sesionIdSet.has(r.sesionId)) {
      if (r.presente) asistencias += 1;
      else inasistencias += 1;
    }
  });

  const porcentaje = totalSesiones > 0 ? Math.round((asistencias / totalSesiones) * 100) : 0;

  return {
    estudianteId,
    totalSesiones,
    asistencias,
    inasistencias,
    porcentaje,
  };
}

/** Calcula las métricas consolidadas de asistencia para una formación */
export function calcularMetricasFormacion(
  estudiantes: Estudiante[],
  sesiones: Sesion[],
  registros: RegistroAsistencia[],
): MetricasAsistenciaFormacion {
  const totalEstudiantes = estudiantes.length;
  const totalSesiones = sesiones.length;

  if (totalEstudiantes === 0 || totalSesiones === 0) {
    return {
      totalEstudiantes,
      totalSesiones,
      porcentajePromedio: 0,
      totalAsistenciasRegistradas: 0,
      estudiantesEnRiesgo: 0,
    };
  }

  const sesionIds = sesiones.map((s) => s.id);
  let sumaPorcentajes = 0;
  let estudiantesEnRiesgo = 0;
  let totalAsistenciasRegistradas = 0;

  estudiantes.forEach((e) => {
    const met = calcularMetricasEstudiante(e.id, sesionIds, registros);
    sumaPorcentajes += met.porcentaje;
    totalAsistenciasRegistradas += met.asistencias;
    if (met.porcentaje < 60) {
      estudiantesEnRiesgo += 1;
    }
  });

  const porcentajePromedio = Math.round(sumaPorcentajes / totalEstudiantes);

  return {
    totalEstudiantes,
    totalSesiones,
    porcentajePromedio,
    totalAsistenciasRegistradas,
    estudiantesEnRiesgo,
  };
}

function csvSafe(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '""';
  const str = String(value).replace(/"/g, '""');
  return /^[=+\-@]/.test(str) ? `"'${str}"` : `"${str}"`;
}

/** Genera un archivo CSV consolidado con la matriz completa de asistencia */
export function generarCSVMatrizAsistencia(
  estudiantes: Estudiante[],
  sesiones: Sesion[],
  registros: RegistroAsistencia[],
): string {
  // Construir mapa de asistencia rápido
  const mapaAsistencia = new Map<string, boolean>();
  registros.forEach((r) => {
    mapaAsistencia.set(`${r.sesionId}_${r.estudianteId}`, r.presente);
  });

  // Cabeceras
  const headers = [
    'Documento',
    'Nombre Completo',
    'Correo Electrónico',
    'Empresa',
    'Teléfono',
    ...sesiones.map((s) => `${s.fecha} - ${s.nombre}`),
    'Asistencias',
    'Total Sesiones',
    '% Asistencia',
  ];

  const rows = estudiantes.map((estudiante) => {
    let asistencias = 0;
    const sesionesCols = sesiones.map((s) => {
      const key = `${s.id}_${estudiante.id}`;
      const presente = mapaAsistencia.get(key);
      if (presente === true) {
        asistencias += 1;
        return 'Presente';
      }
      if (presente === false) return 'Ausente';
      return 'Sin registrar';
    });

    const porcentaje = sesiones.length > 0 ? `${Math.round((asistencias / sesiones.length) * 100)}%` : '0%';

    return [
      csvSafe(estudiante.cedula || 'N/A'),
      csvSafe(estudiante.nombre),
      csvSafe(estudiante.correo),
      csvSafe(estudiante.empresa || 'N/A'),
      csvSafe(estudiante.telefono || 'N/A'),
      ...sesionesCols.map((c) => csvSafe(c)),
      csvSafe(asistencias),
      csvSafe(sesiones.length),
      csvSafe(porcentaje),
    ].join(',');
  });

  return [headers.map((h) => csvSafe(h)).join(','), ...rows].join('\r\n');
}


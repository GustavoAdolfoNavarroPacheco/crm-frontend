// Store de candidatos de Tech Leap (G-01). Un candidato ocupa tres documentos, todos con el mismo id generado (no la cédula):
// - tech_leap_candidatos/{id}: perfil profesional; lo leen todos los de Tech Leap.
// - tech_leap_candidatos_datos/{id}: datos personales (documento, correo, teléfono, hoja de vida, soportes…); solo con permiso.
// - tech_leap_candidatos_cedulas/{documento normalizado}: índice que impide dos candidatos con el mismo documento.
// Ver coleccionesSensibles.ts y reglas/candidatos.ts.
import { useEffect, useMemo, useState } from 'react';
import { ref, uploadBytes, getDownloadURL, deleteObject } from 'firebase/storage';
import { collection, doc, getDoc, getDocs, onSnapshot, query, where } from 'firebase/firestore';
import { db, storage } from '@/firebase';
import { convertDoc, escribirLote, nuevoIdDocumento, type OperacionLote } from '@/services/firebaseService';
import { registrarEventoHistorial } from './historialStore';
import { estaActivoCandidato, type Candidato, type CandidatoBase, type SoporteCandidato, type TipoSoporteCandidato } from './candidatosData';
import { eliminarPostulacionesPorCandidato } from './postulacionesStore';
import { useColeccionFirestore } from '@/hooks/useColeccionFirestore';
import { usePermisosSensiblesTechLeap } from '../hooks/usePermisosSensiblesTechLeap';
import { useValoresSensibles } from './valoresSensiblesStore';
import { combinarValores, separarCampos, valoresComoMapa, type ValoresPorId } from './valoresSensibles';
import { CAMPOS_DATOS_CANDIDATO, COLECCION_CEDULAS_CANDIDATO, COLECCION_DATOS_CANDIDATO } from './coleccionesSensibles';
import { normalizarDocumentoCandidato } from '../reglas/candidatos';

import { diferenciasAuditadas, operacionEliminacion, operacionesAuditoria } from './auditoriaTechLeap';
const COLLECTION = 'tech_leap_candidatos';

/** Compatibilidad: quien ya importaba `normalizeDocumento` sigue funcionando. */
export { normalizarDocumentoCandidato as normalizeDocumento } from '../reglas/candidatos';

/** Ya existe un candidato con ese documento (el índice `tech_leap_candidatos_cedulas` ya lo tiene). */
export class DocumentoDuplicadoError extends Error {
  constructor() {
    super('Ya existe un candidato con ese documento.');
    this.name = 'DocumentoDuplicadoError';
  }
}

/** Datos para dar de alta un candidato: el documento es obligatorio; el id y las fechas los pone el sistema. */
export type NuevoCandidatoTechLeap = Omit<CandidatoBase, 'id' | 'createdAt' | 'updatedAt' | 'fechaIngresoEtapaElectiva'> & {
  fechaIngresoEtapaElectiva?: string;
  documento: string;
  email?: string;
  telefono?: string;
  hojaVidaUrl?: string;
  hojaVidaNombre?: string;
  soportes?: SoporteCandidato[];
  resultadosEvaluacion?: string;
  observaciones?: string;
};

/** Igual que `useCandidatosTechLeap`, pero también devuelve `cargando` (hasta la primera respuesta) para mostrar un esqueleto.
 * Los datos personales solo se combinan si la persona puede verlos; si no, se quitan aunque el perfil aún los tenga (legado). */
export function useCandidatosTechLeapConEstado(): { datos: Candidato[]; cargando: boolean } {
  const { datosPersonalesCandidato } = usePermisosSensiblesTechLeap();
  const { datos: principales, cargando } = useColeccionFirestore<Candidato>(COLLECTION, 'createdAt');
  const datosPersonales = useValoresSensibles(COLECCION_DATOS_CANDIDATO, datosPersonalesCandidato);
  const datos = useMemo(() => combinarValores(principales, datosPersonales, CAMPOS_DATOS_CANDIDATO), [principales, datosPersonales]);
  return { datos, cargando };
}

export function useCandidatosTechLeap(): Candidato[] {
  return useCandidatosTechLeapConEstado().datos;
}

/** Un candidato en vivo por id — para que un panel que escribe en su ficha (soportes) vea el
 * resultado al instante aunque el diálogo que lo abrió tenga una copia vieja del objeto. Sus datos
 * personales se leen solo si la persona puede verlos. */
export function useCandidatoTechLeapPorId(id: string | undefined): Candidato | null {
  const { datosPersonalesCandidato } = usePermisosSensiblesTechLeap();
  const [principal, setPrincipal] = useState<Candidato | null>(null);
  const [datos, setDatos] = useState<ValoresPorId>(() => new Map());

  useEffect(() => {
    if (!id) { setPrincipal(null); return; }
    return onSnapshot(doc(db, COLLECTION, id), (snap) => setPrincipal(snap.exists() ? convertDoc<Candidato>(snap) : null));
  }, [id]);

  useEffect(() => {
    if (!id || !datosPersonalesCandidato) return;
    return onSnapshot(doc(db, COLECCION_DATOS_CANDIDATO, id), (snap) => {
      setDatos(valoresComoMapa(snap.exists() ? [convertDoc<{ id: string } & Record<string, unknown>>(snap)] : []));
    });
  }, [id, datosPersonalesCandidato]);

  return useMemo(() => {
    if (!principal) return null;
    return combinarValores([principal], datosPersonalesCandidato ? datos : null, CAMPOS_DATOS_CANDIDATO)[0];
  }, [principal, datos, datosPersonalesCandidato]);
}

/** Id del candidato que ya tiene ese documento, o null. Solo quien ve datos personales puede leer el índice. Si no hay
 * índice, busca un candidato LEGADO (antes de la migración) por el campo `documento` de su perfil: así el alta y la
 * importación detectan duplicados también durante la ventana de migración. */
export async function buscarIdCandidatoPorDocumento(documento: string): Promise<string | null> {
  const clave = normalizarDocumentoCandidato(documento);
  if (!clave) return null;
  const snap = await getDoc(doc(db, COLECCION_CEDULAS_CANDIDATO, clave));
  const candidatoId = snap.data()?.candidatoId;
  if (typeof candidatoId === 'string') return candidatoId;
  const legados = await getDocs(query(collection(db, COLLECTION), where('documento', '==', clave)));
  return legados.docs[0]?.id ?? null;
}

/** Da de alta un candidato en un solo lote: índice del documento, perfil y datos personales. El índice va primero y
 * su `create` falla si el documento ya existe, así un duplicado no deja nada a medias. `idPreasignado` permite subir
 * antes la hoja de vida a la carpeta del candidato. */
export async function crearCandidatoTechLeap(data: NuevoCandidatoTechLeap, responsable: string, idPreasignado?: string): Promise<string> {
  const documento = normalizarDocumentoCandidato(data.documento);
  if (!documento) throw new Error('El documento es obligatorio.');
  if ((await buscarIdCandidatoPorDocumento(documento)) !== null) throw new DocumentoDuplicadoError();

  const id = idPreasignado || nuevoIdDocumento(COLLECTION);
  const ahora = new Date();
  const { principal, sensible } = separarCampos({
    ...data,
    documento,
    // Quien entra sin fecha (p. ej. importado desde Excel) empieza a esperar desde hoy.
    fechaIngresoEtapaElectiva: data.fechaIngresoEtapaElectiva || `${ahora.getFullYear()}-${String(ahora.getMonth() + 1).padStart(2, '0')}-${String(ahora.getDate()).padStart(2, '0')}`,
  }, CAMPOS_DATOS_CANDIDATO);

  try {
    await escribirLote([
      // `fusionar` y no `crear`: `crear` añadiría createdAt y la regla del índice solo admite candidatoId. Si el documento
      // ya existe, la escritura cuenta como actualización y la regla la deniega: así la unicidad es atómica con el lote.
      { tipo: 'fusionar', coleccion: COLECCION_CEDULAS_CANDIDATO, id: documento, data: { candidatoId: id } },
      { tipo: 'crear', coleccion: COLLECTION, id, data: principal },
      { tipo: 'crear', coleccion: COLECCION_DATOS_CANDIDATO, id, data: sensible },
    ]);
  } catch (err) {
    // Si otra alta con el mismo documento llegó primero, el índice ya existe: es un duplicado, no un fallo cualquiera.
    const yaExiste = await buscarIdCandidatoPorDocumento(documento).then((encontrado) => encontrado !== null, () => false);
    if (yaExiste) throw new DocumentoDuplicadoError();
    throw err;
  }
  await registrarEventoHistorial({ entidadTipo: 'Candidato', entidadId: id, accion: 'Creación', responsable, valorNuevo: data.nombreCompleto });
  return id;
}

/** Actualiza el candidato: los datos personales van a su documento de datos y el resto al perfil, en un solo lote. El
 * documento no se puede cambiar: es la clave del índice. */
export async function actualizarCandidatoTechLeap(anterior: Candidato, updates: Partial<Candidato>, responsable: string): Promise<void> {
  if (updates.documento !== undefined) throw new Error('El documento no se puede cambiar');
  const id = anterior.id;
  const { principal, sensible } = separarCampos({ ...updates, updatedAt: new Date().toISOString() }, CAMPOS_DATOS_CANDIDATO);

  const operaciones: OperacionLote[] = [{ tipo: 'actualizar', coleccion: COLLECTION, id, data: principal }];
  if (Object.keys(sensible).length > 0) operaciones.push({ tipo: 'fusionar', coleccion: COLECCION_DATOS_CANDIDATO, id, data: sensible });
  // G-05: un evento por cada campo que cambió (los datos personales dicen que cambiaron, sin copiar el valor), en el mismo lote.
  operaciones.push(...operacionesAuditoria('Candidato', id, diferenciasAuditadas('Candidato', anterior, updates), responsable, { accion: 'Actualización de datos' }));
  await escribirLote(operaciones);
}

/**
 * Activa o desactiva al candidato (se puede hacer las veces que se quiera). Desactivado sale del banco de talento activo y de las sugerencias
 * de vacantes, pero conserva su perfil, sus postulaciones y su historial. Queda registrado quién lo cambió y cuándo, en el mismo lote.
 */
export async function cambiarActivoCandidatoTechLeap(candidato: Candidato, activo: boolean, responsable: string): Promise<void> {
  if (estaActivoCandidato(candidato) === activo) return;
  const texto = (esActivo: boolean) => (esActivo ? 'Activo' : 'Desactivado');
  await escribirLote([
    { tipo: 'actualizar', coleccion: COLLECTION, id: candidato.id, data: { activo, updatedAt: new Date().toISOString() } },
    ...operacionesAuditoria(
      'Candidato', candidato.id,
      [{ campo: 'activo', valorAnterior: texto(!activo), valorNuevo: texto(activo) }],
      responsable, { accion: activo ? 'Activación' : 'Desactivación' },
    ),
  ]);
}

/** Elimina el candidato y, en cascada, sus postulaciones y sus archivos en Storage (hoja de vida y soportes); si no,
 * quedan huérfanos. El índice del documento y los datos personales se borran en el mismo lote que el perfil. Exige el
 * documento: quien no ve datos personales no puede eliminar (el documento sale de los datos). */
export async function eliminarCandidatoTechLeap(candidato: Candidato, responsable: string): Promise<void> {
  // Se valida antes de cualquier efecto: sin documento normalizado no hay índice que comprobar.
  const clave = normalizarDocumentoCandidato(candidato.documento || '');
  if (!clave) throw new Error('Sin permiso para eliminar este candidato');
  // El índice solo se borra si todavía apunta a ESTE candidato: nunca el de otra persona con el mismo documento.
  const indice = await getDoc(doc(db, COLECCION_CEDULAS_CANDIDATO, clave));
  const operaciones: OperacionLote[] = [];
  if (indice.data()?.candidatoId === candidato.id) operaciones.push({ tipo: 'eliminar', coleccion: COLECCION_CEDULAS_CANDIDATO, id: clave });

  await eliminarPostulacionesPorCandidato(candidato.id);
  await deleteHojaVidaCandidato(candidato.hojaVidaUrl);
  await Promise.all((candidato.soportes || []).map((x) => deleteHojaVidaCandidato(x.url)));
  operaciones.push(
    { tipo: 'eliminar', coleccion: COLECCION_DATOS_CANDIDATO, id: candidato.id },
    { tipo: 'eliminar', coleccion: COLLECTION, id: candidato.id },
    // G-05: el borrado queda registrado (quién y cuándo); sus postulaciones se borran con él.
    operacionEliminacion('Candidato', candidato.id, candidato.nombreCompleto, responsable),
  );
  await escribirLote(operaciones);
}

/** Sube la hoja de vida de un candidato a Storage. `candidatoId` es el id generado del candidato (nuevo, aún no guardado,
 * o existente en edición). */
export async function uploadHojaVidaCandidato(file: File, candidatoId: string): Promise<{ url: string; nombre: string }> {
  const path = `tech-leap/candidatos/${candidatoId}/cv_${Date.now()}_${file.name}`;
  const storageRef = ref(storage, path);
  const snapshot = await uploadBytes(storageRef, file);
  const url = await getDownloadURL(snapshot.ref);
  return { url, nombre: file.name };
}

/** Elimina una hoja de vida de Storage de forma segura (no bloquea si ya no existe). */
export async function deleteHojaVidaCandidato(url?: string | null): Promise<void> {
  if (!url || !url.startsWith('http')) return;
  try {
    await deleteObject(ref(storage, url));
  } catch (err) {
    console.warn('No se pudo eliminar la hoja de vida de Storage:', err);
  }
}

/** Sube un soporte (resultado de prueba, soporte de entrevista…) a Storage y lo agrega a los datos personales del
 * candidato. El historial guarda el tipo, no el nombre del archivo. */
export async function agregarSoporteCandidatoTechLeap(
  candidato: Candidato,
  file: File,
  tipo: TipoSoporteCandidato,
  subidoPor: string,
): Promise<void> {
  const storageRef = ref(storage, `tech-leap/candidatos/${candidato.id}/soportes/${Date.now()}_${file.name}`);
  const snapshot = await uploadBytes(storageRef, file);
  const url = await getDownloadURL(snapshot.ref);
  const soporte: SoporteCandidato = { id: `sop_${Date.now()}`, tipo, nombre: file.name, url, fecha: new Date().toISOString(), subidoPor };
  await escribirLote([{ tipo: 'fusionar', coleccion: COLECCION_DATOS_CANDIDATO, id: candidato.id, data: { soportes: [soporte, ...(candidato.soportes || [])] } }]);
  await registrarEventoHistorial({
    entidadTipo: 'Candidato', entidadId: candidato.id, accion: 'Soporte agregado', campo: 'soporte',
    valorNuevo: tipo, responsable: subidoPor,
  });
}

export async function eliminarSoporteCandidatoTechLeap(candidato: Candidato, soporteId: string, responsable: string): Promise<void> {
  const soportes = candidato.soportes || [];
  const soporte = soportes.find((x) => x.id === soporteId);
  if (!soporte) return;
  await escribirLote([{
    tipo: 'fusionar', coleccion: COLECCION_DATOS_CANDIDATO, id: candidato.id, data: { soportes: soportes.filter((x) => x.id !== soporteId) },
  }]);
  await deleteHojaVidaCandidato(soporte.url); // Mismo borrado seguro de Storage que la hoja de vida.
  await registrarEventoHistorial({
    entidadTipo: 'Candidato', entidadId: candidato.id, accion: 'Soporte eliminado', campo: 'soporte',
    valorAnterior: soporte.tipo, responsable,
  });
}

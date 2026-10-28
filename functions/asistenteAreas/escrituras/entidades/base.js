// Piezas comunes de las especificaciones de entidades: lectura, búsquedas por campo, referencias que impiden borrar, notificaciones,
// y los permisos de cada área (espejo de firestore.rules y de src/lib/permissions.ts). Admin SDK ignora las reglas: lo que las reglas
// hacen en la app se repite aquí, con la misma lógica.

const { getFirestore, Timestamp } = require('firebase-admin/firestore');
const { getStorage } = require('firebase-admin/storage');
const reglas = require('../../../reglasTechLeap.generado');

const db = () => getFirestore();
const ahora = () => Timestamp.now();
const ahoraIso = () => new Date().toISOString();

/** Firestore rechaza `undefined`: se quitan las claves sin valor antes de escribir. */
const limpio = (obj) => Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined));

async function leer(coleccion, id) {
  if (id === undefined || id === null || id === '') return null;
  const snap = await db().collection(coleccion).doc(String(id)).get();
  return snap.exists ? { ...snap.data(), id: snap.id } : null;
}

/** Documentos cuyo campo es igual al valor (búsqueda de igualdad: no requiere índices compuestos). */
async function donde(coleccion, campo, valor) {
  const snap = await db().collection(coleccion).where(campo, '==', valor).get();
  return snap.docs.map((d) => ({ ...d.data(), id: d.id }));
}

/** Nombres de un catálogo (p. ej. comerciales, lineas): los valores que la app guarda en los registros. */
async function nombresDeCatalogo(coleccion) {
  const snap = await db().collection(coleccion).get();
  return snap.docs.map((d) => String(d.data().nombre || '').trim()).filter(Boolean);
}

/** Notificación del CRM, con la misma forma que las que escribe la app (visible para todos). */
async function notificar(tipo, mensaje, ruta, creadoPor) {
  await db().collection('notificaciones').add({
    tipo, mensaje, visibilidad: 'todos', creadoPor, leidoPor: [], createdAt: ahora(),
    accion: { label: 'Ver', tipo: 'ver', ruta },
  });
}

/** Normaliza un texto para comparar nombres: sin tildes, minúsculas y espacios colapsados. */
const claveNombre = (texto) => String(texto || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

/** Lista de referencias que impiden borrar: devuelve un texto por cada colección con registros que apuntan al registro. */
async function referencias(lista) {
  const resultados = await Promise.all(lista.map(async ([etiqueta, coleccion, campo, valor]) => {
    const docs = await donde(coleccion, campo, valor);
    return docs.length ? `${docs.length} ${etiqueta}` : null;
  }));
  return resultados.filter(Boolean);
}

// Permisos por área: los roles que el CRM usa para escribir cada módulo (ver firestore.rules y src/lib/permissions.ts).
const ROLES_ACCESO_TOTAL = ['dev', 'ceo', 'coordinador-operaciones'];
const tieneRol = (permisos, roles) => (permisos.roles || []).some((r) => roles.includes(r));
const esFullService = (permisos) => tieneRol(permisos, [...ROLES_ACCESO_TOTAL, 'fullservice']);
const esIaAcademy = (permisos) => tieneRol(permisos, [...ROLES_ACCESO_TOTAL, 'ia-academy']);
const esHubux = (permisos) => tieneRol(permisos, [...ROLES_ACCESO_TOTAL, 'hubux']);

/** Borra un archivo de Storage por su URL de descarga (como borrarHojaDeVida en techLeapAcciones). Si falla, no detiene el borrado del registro. */
async function borrarArchivoStorage(url) {
  if (!url || !String(url).startsWith('http')) return;
  try {
    const m = String(url).match(/\/b\/([^/]+)\/o\/([^?]+)/);
    if (!m) return;
    await getStorage().bucket(m[1]).file(decodeURIComponent(m[2])).delete();
  } catch (err) {
    console.warn('No se pudo eliminar el archivo de Storage:', err && err.message);
  }
}

/** Evento del historial de Tech Leap (tech_leap_historial), como registrarHistorial en techLeapAcciones. */
async function registrarHistorialTechLeap(evento) {
  await db().collection('tech_leap_historial').add(limpio({ ...evento, createdAt: ahora() }));
}

// Auditoría por campo (G-05): espejo de src/features/tech-leap/data/auditoriaTechLeap.ts. Los cambios y borrados que se hacen desde el chat dejan
// el mismo rastro que los de la app: un evento por campo auditado que cambió, en el MISMO lote que el cambio. Los valores económicos y los datos
// personales no se copian (el historial lo lee todo el área): el evento dice que cambiaron, no cuánto ni a qué.
const CAMPOS_AUDITADOS = {
  Oportunidad: ['valorEstimado', 'modalidad', 'responsable', 'canalProspeccion', 'observaciones'],
  Vacante: ['responsable', 'titulo', 'salarioPresupuesto', 'cantidadVacantes', 'fechaEsperadaInicio'],
  Candidato: 'todos',
};
const VALOR_RESTRINGIDO = '(valor restringido)';
const SIN_DATO = '(sin dato)';
const CAMPOS_RESTRINGIDOS = new Set(['valorEstimado', 'salarioPresupuesto', ...(reglas.CAMPOS_DATOS_PERSONALES_CANDIDATO || [])]);
const CAMPOS_TECNICOS = new Set(['id', 'createdAt', 'updatedAt', 'documento']);
const comoTexto = (v) => (v === undefined || v === null || v === '' ? '' : Array.isArray(v) ? v.map(String).join(', ') : typeof v === 'object' ? JSON.stringify(v) : String(v).trim());
const recortar = (t) => (t.length > 200 ? `${t.slice(0, 199)}…` : t);

/** Un evento de historial por cada campo auditado de `cambios` que es distinto del que tenía `antes`. */
function eventosDeCambios(entidadTipo, entidadId, antes, cambios, responsable) {
  const auditados = CAMPOS_AUDITADOS[entidadTipo];
  return Object.keys(cambios || {}).flatMap((campo) => {
    if (CAMPOS_TECNICOS.has(campo) || (auditados !== 'todos' && !auditados.includes(campo))) return [];
    const anterior = comoTexto((antes || {})[campo]);
    const nuevo = comoTexto(cambios[campo]);
    if (anterior === nuevo) return [];
    const restringido = CAMPOS_RESTRINGIDOS.has(campo);
    return [{
      entidadTipo, entidadId, accion: 'Edición de datos', campo, responsable,
      valorAnterior: restringido ? VALOR_RESTRINGIDO : recortar(anterior) || SIN_DATO,
      valorNuevo: restringido ? VALOR_RESTRINGIDO : recortar(nuevo) || SIN_DATO,
    }];
  });
}

/** Evento de un registro eliminado: quién, cuándo y qué era (`resumen`). */
const eventoDeEliminacion = (entidadTipo, entidadId, resumen, responsable) => ({
  entidadTipo, entidadId, accion: 'Eliminación', valorAnterior: recortar(String(resumen || '').trim()) || SIN_DATO, responsable,
});

/** Agrega un evento de historial a un lote de Admin SDK (se confirma o se descarta junto con el cambio). */
function eventoEnLote(lote, evento) {
  lote.set(db().collection('tech_leap_historial').doc(), limpio({ ...evento, createdAt: ahora() }));
}

/** Mensaje de permiso o null si la persona puede. */
const sinPermiso = (puede, texto) => (puede ? null : texto);

module.exports = {
  db,
  ahora,
  ahoraIso,
  limpio,
  leer,
  donde,
  nombresDeCatalogo,
  notificar,
  borrarArchivoStorage,
  registrarHistorialTechLeap,
  eventosDeCambios,
  eventoDeEliminacion,
  eventoEnLote,
  claveNombre,
  referencias,
  esFullService,
  esIaAcademy,
  esHubux,
  sinPermiso,
};

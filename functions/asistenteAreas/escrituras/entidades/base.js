// Piezas comunes de las especificaciones de entidades: lectura, búsquedas por campo, referencias que impiden borrar, notificaciones,
// y los permisos de cada área (espejo de firestore.rules y de src/lib/permissions.ts). Admin SDK ignora las reglas: lo que las reglas
// hacen en la app se repite aquí, con la misma lógica.

const { getFirestore, Timestamp } = require('firebase-admin/firestore');
const { getStorage } = require('firebase-admin/storage');

const db = () => getFirestore();
const ahora = () => Timestamp.now();
const ahoraIso = () => new Date().toISOString();

/** Firestore rechaza `undefined`: se quitan las claves sin valor antes de escribir. */
const limpio = (obj) => Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined));

async function leer(coleccion, id) {
  if (id === undefined || id === null || id === '') return null;
  const snap = await db().collection(coleccion).doc(String(id)).get();
  return snap.exists ? { id: snap.id, ...snap.data() } : null;
}

/** Documentos cuyo campo es igual al valor (búsqueda de igualdad: no requiere índices compuestos). */
async function donde(coleccion, campo, valor) {
  const snap = await db().collection(coleccion).where(campo, '==', valor).get();
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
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
  claveNombre,
  referencias,
  esFullService,
  esIaAcademy,
  esHubux,
  sinPermiso,
};

// Datos personales de Orbit: el número de WhatsApp y las preferencias (nombre del agente, apodo y tono).
//
//  · El número lo registra SOLO la propia persona, desde Orbit. Se escribe aquí, con Admin SDK y con el correo del token, así que nadie
//    puede poner ni cambiar el de otra persona (ni siquiera quien administra usuarios: firestore.rules ya no le deja tocar `celular`).
//  · Un número no puede estar en dos cuentas: el bot de WhatsApp identifica a la persona por su número.
//  · Las preferencias son por persona y de Orbit, el asistente general (un solo documento por persona), y el servidor las limpia al guardarlas y al leerlas.

const { getFirestore, Timestamp } = require('firebase-admin/firestore');
const { normalizarPreferencias } = require('./personalidad');

const COLECCION_PREFERENCIAS = 'chatbot_preferencias';
const MENSAJE_SIN_CELULAR = 'Registra tu número de WhatsApp para usar Orbit. Lo haces en este mismo apartado.';
/** Cuántos dígitos como mínimo tiene un número ya guardado para darlo por registrado (los hay anteriores, sin indicativo de país). */
const MIN_DIGITOS_REGISTRADO = 10;

const db = () => getFirestore();

const soloDigitos = (valor) => String(valor || '').replace(/\D/g, '');

/** ¿Este valor guardado en allowed_users cuenta como un número registrado? */
const tieneCelularRegistrado = (celular) => soloDigitos(celular).length >= MIN_DIGITOS_REGISTRADO;

/**
 * Número que escribe la persona → `{ digitos }` con indicativo de país y sin símbolos, o `{ error }` con el motivo.
 * Un celular colombiano de 10 dígitos que empieza por 3 recibe el 57; cualquier otro debe traer su indicativo.
 */
function normalizarCelular(valor) {
  let digitos = soloDigitos(valor);
  if (!digitos) return { error: 'Escribe tu número de celular.' };
  if (digitos.length === 10 && digitos.startsWith('3')) digitos = `57${digitos}`;
  if (digitos.startsWith('57') && !(digitos.length === 12 && digitos[2] === '3')) {
    return { error: 'Un celular colombiano tiene 10 dígitos y empieza por 3, por ejemplo 300 123 4567.' };
  }
  if (digitos.length < 11 || digitos.length > 15) {
    return { error: 'Escribe el número con su indicativo de país (de 11 a 15 dígitos), por ejemplo 57 300 123 4567.' };
  }
  return { digitos };
}

/** Dos números guardados son el mismo si solo difieren en el indicativo 57 (los antiguos pueden no traerlo). */
const mismoNumero = (a, b) => Boolean(a) && Boolean(b) && (a === b || a === `57${b}` || b === `57${a}`);

class NumeroInvalidoError extends Error {
  constructor(mensaje) { super(mensaje); this.name = 'NumeroInvalidoError'; }
}
class NumeroEnUsoError extends Error {
  constructor() {
    super('Ese número ya está registrado por otra persona. Si es tuyo, pide ayuda a quien administra los usuarios.');
    this.name = 'NumeroEnUsoError';
  }
}

/** Guarda el celular de `email` en su documento de allowed_users_privado (no en allowed_users, que puede leer quien ve la lista de
 * usuarios). Devuelve los dígitos guardados. */
async function registrarCelular({ email, celular }) {
  const normalizado = normalizarCelular(celular);
  if (normalizado.error) throw new NumeroInvalidoError(normalizado.error);
  const propio = String(email).toLowerCase();
  const todos = await db().collection('allowed_users_privado').get();
  const ocupado = todos.docs.some((d) => d.id.toLowerCase() !== propio && mismoNumero(soloDigitos(d.data().celular), normalizado.digitos));
  if (ocupado) throw new NumeroEnUsoError();
  // `email` va siempre: las reglas de allowed_users_privado lo exigen al crear el documento, y sin él el líder de un área no puede asignarle
  // después la función a esa persona desde «Usuarios» (escribir `email` en un documento que no lo trae cuenta como un cambio no permitido).
  await db().collection('allowed_users_privado').doc(propio).set({ email: propio, celular: normalizado.digitos }, { merge: true });
  return normalizado.digitos;
}

const idPreferencias = (areaId, email) => `${areaId}__${String(email).toLowerCase()}`;

/** Preferencias guardadas de esa persona en esa área, ya limpias. Sin documento (o con un dato raro) queda todo vacío. */
async function obtenerPreferencias(areaId, email) {
  const snap = await db().collection(COLECCION_PREFERENCIAS).doc(idPreferencias(areaId, email)).get();
  return normalizarPreferencias(snap.exists ? snap.data() : null);
}

/** Guarda las preferencias (reemplaza las anteriores: lo que se deja vacío vuelve a su valor original). Devuelve lo guardado. */
async function guardarPreferencias({ areaId, email, preferencias }) {
  const limpias = normalizarPreferencias(preferencias);
  await db().collection(COLECCION_PREFERENCIAS).doc(idPreferencias(areaId, email)).set({
    usuarioEmail: String(email).toLowerCase(),
    area: areaId,
    ...limpias,
    updatedAt: Timestamp.now(),
  });
  return limpias;
}

module.exports = {
  COLECCION_PREFERENCIAS,
  MENSAJE_SIN_CELULAR,
  NumeroInvalidoError,
  NumeroEnUsoError,
  soloDigitos,
  tieneCelularRegistrado,
  normalizarCelular,
  registrarCelular,
  obtenerPreferencias,
  guardarPreferencias,
};

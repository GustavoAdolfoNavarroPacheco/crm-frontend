// Funciones callable del asistente por áreas (FullService, IA Academy y Hubux). Aquí solo vive lo que toca al cliente: autenticación,
// validación de la entrada, comprobación del acceso al área y traducción de errores. La lógica está en nucleo.js.
//
// onCall: Firebase ya valida el ID token y expone `request.auth`; la identidad sale del token, nunca de lo que mande el cliente.

const { onCall, HttpsError } = require('firebase-functions/v2/https');
const logger = require('firebase-functions/logger');
const { areaPorId, areaOrbitPorId, AREAS_ORBIT } = require('./registro');
const { resolverAcceso, procesarMensaje, borrarConversacion, SesionOcupadaError, CelularNoRegistradoError } = require('./nucleo');
const { registrarCelular, guardarPreferencias, NumeroInvalidoError, NumeroEnUsoError } = require('./perfil');

const MAX_LARGO_MENSAJE = 1000;
/** Id que genera el cliente para cada mensaje (un UUID): permite reconocer un reintento. Solo caracteres seguros para un id de documento. */
const FORMATO_ID_MENSAJE = /^[A-Za-z0-9_-]{8,64}$/;

/** Valida el área y el acceso. Devuelve `{ area, permisos }` o lanza el error que corresponda. */
async function autorizar(request) {
  const email = request.auth && request.auth.token && request.auth.token.email;
  if (!email) throw new HttpsError('unauthenticated', 'Debes iniciar sesión.');
  const area = areaPorId(request.data && request.data.area);
  if (!area) throw new HttpsError('invalid-argument', 'El área no es válida.');
  const permisos = await resolverAcceso(area, email);
  if (!permisos) throw new HttpsError('permission-denied', `No tienes acceso al asistente de ${area.nombre}.`);
  return { area, permisos };
}

/** Para el número y las preferencias de Orbit: cualquiera de las cuatro áreas (incluida Tech Leap). `area` es opcional si solo
 * hace falta saber que la persona usa Orbit en alguna. Devuelve `{ area, permisos }`; `area` es la pedida o la primera con acceso. */
async function autorizarOrbit(request, { exigirArea }) {
  const email = request.auth && request.auth.token && request.auth.token.email;
  if (!email) throw new HttpsError('unauthenticated', 'Debes iniciar sesión.');
  if (exigirArea) {
    const area = areaOrbitPorId(request.data && request.data.area);
    if (!area) throw new HttpsError('invalid-argument', 'El área no es válida.');
    const permisos = await resolverAcceso(area, email);
    if (!permisos) throw new HttpsError('permission-denied', `No tienes acceso a Orbit ${area.nombre}.`);
    return { area, permisos };
  }
  for (const area of Object.values(AREAS_ORBIT)) {
    const permisos = await resolverAcceso(area, email);
    if (permisos) return { area, permisos };
  }
  throw new HttpsError('permission-denied', 'No tienes acceso a Orbit.');
}

function traducirError(err) {
  if (err instanceof HttpsError) return err;
  if (err instanceof SesionOcupadaError) return new HttpsError('resource-exhausted', err.message);
  if (err instanceof CelularNoRegistradoError) return new HttpsError('failed-precondition', err.message);
  if (err instanceof NumeroInvalidoError) return new HttpsError('invalid-argument', err.message);
  if (err instanceof NumeroEnUsoError) return new HttpsError('already-exists', err.message);
  logger.error('Error inesperado del asistente por áreas', err);
  return new HttpsError('internal', 'No se pudo procesar el mensaje. Intenta de nuevo en un momento.');
}

/** `secretos.DEEPSEEK_API_KEY` es el secreto ya declarado en index.js (no se vuelve a declarar aquí). */
function crearFunciones(secretos) {
  const asistenteAreaEnviarMensaje = onCall({ secrets: [secretos.DEEPSEEK_API_KEY], cors: true, timeoutSeconds: 120, maxInstances: 20 }, async (request) => {
    try {
      const { area, permisos } = await autorizar(request);
      const texto = String((request.data && request.data.mensaje) || '').trim();
      const mensajeId = String((request.data && request.data.mensajeId) || '');
      if (!texto) throw new HttpsError('invalid-argument', 'El mensaje no puede estar vacío.');
      if (texto.length > MAX_LARGO_MENSAJE) throw new HttpsError('invalid-argument', `El mensaje es muy largo (máximo ${MAX_LARGO_MENSAJE} caracteres).`);
      if (!FORMATO_ID_MENSAJE.test(mensajeId)) throw new HttpsError('invalid-argument', 'Falta el identificador del mensaje.');
      const { respuesta, repetido } = await procesarMensaje({ area, permisos, texto, mensajeId, apiKey: secretos.DEEPSEEK_API_KEY.value() });
      return { respuesta, repetido };
    } catch (err) {
      throw traducirError(err);
    }
  });

  const asistenteAreaBorrarConversacion = onCall({ cors: true }, async (request) => {
    try {
      const { area, permisos } = await autorizar(request);
      const eliminados = await borrarConversacion({ area, permisos });
      return { eliminados };
    } catch (err) {
      throw traducirError(err);
    }
  });

  // El número de WhatsApp es de la persona: se escribe en SU documento de allowed_users, con el correo del token. No recibe un correo del
  // cliente, así que no hay forma de poner ni cambiar el de otra persona.
  const orbitRegistrarCelular = onCall({ cors: true }, async (request) => {
    try {
      const { permisos } = await autorizarOrbit(request, { exigirArea: false });
      const celular = await registrarCelular({ email: permisos.email, celular: request.data && request.data.celular });
      return { celular };
    } catch (err) {
      throw traducirError(err);
    }
  });

  const orbitGuardarPreferencias = onCall({ cors: true }, async (request) => {
    try {
      const { area, permisos } = await autorizarOrbit(request, { exigirArea: true });
      const datos = request.data || {};
      const preferencias = await guardarPreferencias({ areaId: area.id, email: permisos.email, preferencias: { apodo: datos.apodo, tono: datos.tono, nombreAgente: datos.nombreAgente } });
      return { preferencias };
    } catch (err) {
      throw traducirError(err);
    }
  });

  return { asistenteAreaEnviarMensaje, asistenteAreaBorrarConversacion, orbitRegistrarCelular, orbitGuardarPreferencias };
}

module.exports = { crearFunciones, MAX_LARGO_MENSAJE };

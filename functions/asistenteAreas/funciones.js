// Funciones callable de Orbit que no dependen de la conversación: el número de WhatsApp y las preferencias (nombre del agente, apodo y
// tono). La conversación (enviar, borrar y resolver acciones) vive en index.js, que sirve a la web y a WhatsApp.
//
// onCall: Firebase ya valida el ID token y expone `request.auth`; la identidad sale del token, nunca de lo que mande el cliente.

const { onCall, HttpsError } = require('firebase-functions/v2/https');
const logger = require('firebase-functions/logger');
const { areaOrbitPorId } = require('./registro');
const { resolverAccesoOrbit } = require('./orbit');
const { registrarCelular, guardarPreferencias, NumeroInvalidoError, NumeroEnUsoError } = require('./perfil');

/** Quien llama debe usar Orbit: acceso a CUALQUIERA de las cuatro áreas. Devuelve sus permisos o lanza el error que corresponda. */
async function autorizarOrbit(request) {
  const email = request.auth && request.auth.token && request.auth.token.email;
  if (!email) throw new HttpsError('unauthenticated', 'Debes iniciar sesión.');
  const permisos = await resolverAccesoOrbit(email);
  if (!permisos) throw new HttpsError('permission-denied', 'No tienes acceso a Orbit.');
  return permisos;
}

function traducirError(err) {
  if (err instanceof HttpsError) return err;
  if (err instanceof NumeroInvalidoError) return new HttpsError('invalid-argument', err.message);
  if (err instanceof NumeroEnUsoError) return new HttpsError('already-exists', err.message);
  logger.error('Error inesperado de Orbit', err);
  return new HttpsError('internal', 'No se pudo procesar la solicitud. Intenta de nuevo en un momento.');
}

function crearFunciones() {
  // El número de WhatsApp es de la persona: se escribe en SU documento de allowed_users_privado, con el correo del token. No recibe un
  // correo del cliente, así que no hay forma de poner ni cambiar el de otra persona.
  const orbitRegistrarCelular = onCall({ cors: true }, async (request) => {
    try {
      const permisos = await autorizarOrbit(request);
      const celular = await registrarCelular({ email: permisos.email, celular: request.data && request.data.celular });
      return { celular };
    } catch (err) {
      throw traducirError(err);
    }
  });

  const orbitGuardarPreferencias = onCall({ cors: true }, async (request) => {
    try {
      const permisos = await autorizarOrbit(request);
      const area = areaOrbitPorId(request.data && request.data.area);
      if (!area) throw new HttpsError('invalid-argument', 'El área no es válida.');
      const datos = request.data || {};
      const preferencias = await guardarPreferencias({ areaId: area.id, email: permisos.email, preferencias: { apodo: datos.apodo, tono: datos.tono, nombreAgente: datos.nombreAgente } });
      return { preferencias };
    } catch (err) {
      throw traducirError(err);
    }
  });

  return { orbitRegistrarCelular, orbitGuardarPreferencias };
}

module.exports = { crearFunciones };

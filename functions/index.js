// Alertas Tech Leap (§5.9, §6.4 y §10 del levantamiento): tareas, inicio y fin de vinculaciones,
// entrevistas, documentos pendientes, procesos sin movimiento y facturas. Corre programada cada
// mañana (aunque nadie tenga el CRM abierto) como respaldo de lo que la web calcula mientras alguien
// navega (NotificationContext.tsx). La LÓGICA es una sola: src/features/tech-leap/reglas/,
// empaquetada en ./reglasTechLeap.generado.js (`npm run reglas:generar` en crm/frontend). Los ids
// son determinísticos, así que web y servidor nunca duplican una alerta.

const { onSchedule } = require('firebase-functions/v2/scheduler');
const { onCall, HttpsError } = require('firebase-functions/v2/https');
const { onRequest } = require('firebase-functions/v2/https');
const { defineSecret } = require('firebase-functions/params');
const logger = require('firebase-functions/logger');
const crypto = require('crypto');
const { initializeApp } = require('firebase-admin/app');
const { getFirestore, Timestamp } = require('firebase-admin/firestore');
const { responderPregunta } = require('./techLeapAssistant');
const { ejecutarAccion, MINUTOS_VIGENCIA_PROPUESTA } = require('./techLeapAcciones');

initializeApp();
const db = getFirestore();

// Fuente única de las reglas de Tech Leap (ver cabecera). No redefinir reglas aquí.
const { calcularAlertasTechLeap, comoFecha } = require('./reglasTechLeap.generado');

/** Idempotente por id determinístico — a diferencia de crearNotificacionConId() en
 * frontend/src/services/notificationService.ts (que confía en que el cliente ya trae la
 * colección suscrita en memoria para saltarse los ids ya vistos), esta función SÍ necesita
 * comprobar existencia explícitamente con un `get()` antes de escribir: sin eso, cada corrida
 * diaria mientras la condición siga cumpliéndose (p. ej. una tarea que sigue vencida)
 * reescribiría la notificación entera, reseteando `leidoPor` a [] y `createdAt` a "ahora" cada
 * vez — resucitando como no leída, con fecha de "hace un momento", algo que ya estaba marcado
 * como leído. */
async function crearNotificacionSiNoExiste(id, data) {
  const ref = db.collection('notificaciones').doc(id);
  const snap = await ref.get();
  if (snap.exists) return;
  await ref.set({ ...data, leidoPor: [], createdAt: Timestamp.now() });
}

exports.alertasTechLeap = onSchedule('every day 07:00', async () => {
  const hoy = new Date();
  const conId = (snap) => snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  const [tareas, oportunidades, vacantes, postulaciones, vinculaciones, facturas, documentos, usuariosSnap] = await Promise.all([
    db.collection('tech_leap_tareas').get(),
    db.collection('tech_leap_oportunidades').get(),
    db.collection('tech_leap_vacantes').get(),
    db.collection('tech_leap_postulaciones').get(),
    db.collection('tech_leap_vinculaciones').get(),
    db.collection('tech_leap_facturas').get(),
    db.collection('tech_leap_documentos_formalizacion').where('estado', 'in', ['En revisión', 'Pendiente de firma']).get(),
    db.collection('allowed_users').where('roles', 'array-contains', 'tech-leap').get(),
  ]);
  const usuarios = usuariosSnap.docs.map((d) => ({ email: d.data().email || d.id, funcionTechLeap: d.data().funcionTechLeap }));

  const alertas = calcularAlertasTechLeap({
    tareas: conId(tareas),
    oportunidades: conId(oportunidades),
    vacantes: conId(vacantes),
    postulaciones: conId(postulaciones),
    vinculaciones: conId(vinculaciones),
    facturas: conId(facturas),
    documentos: conId(documentos),
    usuarios,
  }, hoy);
  await Promise.all(alertas.map(({ id, ...alerta }) => crearNotificacionSiNoExiste(id, { ...alerta, creadoPor: 'sistema' })));
  logger.info(`alertasTechLeap: ${alertas.length} alertas evaluadas`);
});

// ============================================================================
// ChatBot de Tech Leap (widget web + WhatsApp) — ver techLeapAssistant.js para el prompt, las
// herramientas y la restricción de valores comerciales. Aquí solo vive la orquestación de cada
// canal: autenticación/autorización de quién pregunta, persistencia de la conversación en
// Firestore y, para WhatsApp, el protocolo del webhook de Meta.
// ============================================================================

const CHATBOT_COLLECTION = 'tech_leap_chatbot_mensajes';
const CHATBOT_MAX_HISTORIAL = 20;
const CHATBOT_MAX_PREGUNTA = 1000;

// Secretos (Secret Manager de Firebase — nunca van en .env ni en firebase.json, ver
// `firebase functions:secrets:set` en el README del apartado). Se declaran una sola vez y se
// listan en `secrets: [...]` de cada función que los necesita.
const DEEPSEEK_API_KEY = defineSecret('DEEPSEEK_API_KEY');
const WHATSAPP_ACCESS_TOKEN = defineSecret('WHATSAPP_ACCESS_TOKEN');
const WHATSAPP_PHONE_NUMBER_ID = defineSecret('WHATSAPP_PHONE_NUMBER_ID');
const WHATSAPP_APP_SECRET = defineSecret('WHATSAPP_APP_SECRET');
const WHATSAPP_VERIFY_TOKEN = defineSecret('WHATSAPP_VERIFY_TOKEN');

function soloDigitos(valor) {
  return String(valor || '').replace(/\D/g, '');
}

/** Confirma que `email` tiene acceso al área (rol 'tech-leap' o acceso total) y devuelve sus
 * permisos para el asistente (roles + función). `null` si no tiene acceso. */
async function resolverPermisosTechLeap(email) {
  if (!email) return null;
  const snap = await db.collection('allowed_users').doc(email.toLowerCase()).get();
  if (!snap.exists) return null;
  const data = snap.data();
  const roles = Array.isArray(data.roles) ? data.roles : [];
  const tieneAcceso = roles.includes('tech-leap') || roles.some((r) => ['dev', 'ceo', 'coordinador-operaciones'].includes(r));
  if (!tieneAcceso) return null;
  return { email: data.email || email.toLowerCase(), nombre: data.nombre, roles, funcion: data.funcionTechLeap };
}

/** Igual que resolverPermisosTechLeap, pero busca por celular (WhatsApp) en vez de por correo —
 * ver TechLeapUsuariosPage.tsx, donde cada persona del área registra su celular. Compara solo
 * dígitos, para no depender de que el formato guardado use o no "+", espacios o guiones. */
async function resolverPermisosPorCelular(celular) {
  const digitos = soloDigitos(celular);
  if (!digitos) return null;
  const snap = await db.collection('allowed_users').where('roles', 'array-contains', 'tech-leap').get();
  const encontrado = snap.docs.find((d) => soloDigitos(d.data().celular) === digitos && soloDigitos(d.data().celular).length > 0);
  if (encontrado) {
    const data = encontrado.data();
    return { email: data.email || encontrado.id, nombre: data.nombre, roles: data.roles || ['tech-leap'], funcion: data.funcionTechLeap };
  }
  // Acceso total (DEV/CEO/Coordinador) también puede escribirle al bot desde su celular
  // personal si lo registran — mismo campo `celular`, sin necesitar el rol 'tech-leap'.
  const adminSnap = await db.collection('allowed_users')
    .where('roles', 'array-contains-any', ['dev', 'ceo', 'coordinador-operaciones']).get();
  const adminEncontrado = adminSnap.docs.find((d) => soloDigitos(d.data().celular) === digitos && soloDigitos(d.data().celular).length > 0);
  if (!adminEncontrado) return null;
  const data = adminEncontrado.data();
  return { email: data.email || adminEncontrado.id, nombre: data.nombre, roles: data.roles || [], funcion: data.funcionTechLeap };
}

async function obtenerHistorial(sesionId) {
  const snap = await db.collection(CHATBOT_COLLECTION).where('sesionId', '==', sesionId).get();
  // Cada mensaje nuevo cierra las propuestas que quedaron sin responder: solo la más reciente
  // puede confirmarse, así nadie ejecuta por error algo pedido hace rato.
  await Promise.all(snap.docs
    .filter((d) => d.data().accion && d.data().accion.estado === 'pendiente')
    .map((d) => d.ref.update({ 'accion.estado': 'expirada' })));
  const mensajes = snap.docs.map((d) => d.data()).sort((a, b) => (comoFecha(a.createdAt)?.getTime() ?? 0) - (comoFecha(b.createdAt)?.getTime() ?? 0));
  return mensajes.slice(-CHATBOT_MAX_HISTORIAL).map((m) => ({ rol: m.rol, texto: m.texto }));
}

async function guardarMensaje({ sesionId, canal, usuarioEmail, rol, texto, accion }) {
  const ref = await db.collection(CHATBOT_COLLECTION).add({
    sesionId, canal, usuarioEmail, rol, texto, createdAt: Timestamp.now(),
    // Solo si el asistente propuso un cambio: la pantalla muestra los botones Confirmar/Cancelar.
    ...(accion ? { accion } : {}),
  });
  return ref.id;
}

/** Núcleo compartido por ambos canales: guarda la pregunta, arma el historial, llama al
 * asistente y guarda + devuelve la respuesta. */
async function procesarPregunta({ sesionId, canal, permisos, pregunta }) {
  const historial = await obtenerHistorial(sesionId);
  await guardarMensaje({ sesionId, canal, usuarioEmail: permisos.email, rol: 'usuario', texto: pregunta });
  let respuesta;
  let accion = null;
  try {
    ({ texto: respuesta, accion } = await responderPregunta({
      pregunta,
      canal,
      historial,
      permisos: { email: permisos.email, nombre: permisos.nombre, roles: permisos.roles, funcion: permisos.funcion },
      apiKey: DEEPSEEK_API_KEY.value(),
    }));
  } catch (err) {
    logger.error('Error del asistente de Tech Leap', err);
    respuesta = 'Tuve un problema para consultar la información. Intenta de nuevo en un momento.';
  }
  const mensajeId = await guardarMensaje({ sesionId, canal, usuarioEmail: permisos.email, rol: 'asistente', texto: respuesta, accion });
  return { respuesta, accion, mensajeId };
}

// --- Widget web (features/tech-leap/pages/ChatBotTechLeapPage.tsx) ---
// onCall: Firebase ya valida el ID token y expone `request.auth`, así que no hay que verificar
// firma ni token a mano como en el webhook de WhatsApp — solo confirmar que la persona
// autenticada tiene acceso al área (mismo criterio que hasTechLeapAccess() en firestore.rules).
exports.techLeapChatbotEnviarMensaje = onCall({ secrets: [DEEPSEEK_API_KEY], cors: true }, async (request) => {
  const email = request.auth && request.auth.token && request.auth.token.email;
  if (!email) throw new HttpsError('unauthenticated', 'Debes iniciar sesión.');

  const pregunta = String((request.data && request.data.pregunta) || '').trim();
  if (!pregunta) throw new HttpsError('invalid-argument', 'El mensaje no puede estar vacío.');
  if (pregunta.length > CHATBOT_MAX_PREGUNTA) throw new HttpsError('invalid-argument', `El mensaje es muy largo (máximo ${CHATBOT_MAX_PREGUNTA} caracteres).`);

  const permisos = await resolverPermisosTechLeap(email);
  if (!permisos) throw new HttpsError('permission-denied', 'No tienes acceso al área Tech Leap.');

  const { respuesta } = await procesarPregunta({ sesionId: email.toLowerCase(), canal: 'web', permisos, pregunta });
  return { respuesta };
});

// Borra la conversación WEB de quien llama (la de WhatsApp es otra sesión y no se toca). Solo se
// puede vaciar la propia: se filtra por el correo del token, nunca por un dato enviado por el
// cliente. Va por función y no por el SDK del cliente porque firestore.rules no permite `delete`
// sobre tech_leap_chatbot_mensajes desde el navegador.
exports.techLeapChatbotBorrarConversacion = onCall({ cors: true }, async (request) => {
  const email = request.auth && request.auth.token && request.auth.token.email;
  if (!email) throw new HttpsError('unauthenticated', 'Debes iniciar sesión.');
  const permisos = await resolverPermisosTechLeap(email);
  if (!permisos) throw new HttpsError('permission-denied', 'No tienes acceso al área Tech Leap.');

  const snap = await db.collection(CHATBOT_COLLECTION)
    .where('usuarioEmail', '==', email.toLowerCase())
    .where('canal', '==', 'web')
    .get();
  // Lotes de 400 (el máximo de Firestore es 500 operaciones por batch).
  for (let i = 0; i < snap.docs.length; i += 400) {
    const batch = db.batch();
    snap.docs.slice(i, i + 400).forEach((d) => batch.delete(d.ref));
    await batch.commit();
  }
  return { eliminados: snap.size };
});

// Resuelve una acción propuesta por el asistente: confirmar (la ejecuta) o cancelar. Es la ÚNICA
// vía por la que el asistente hace cambios, y la comparten la web y WhatsApp. La propuesta se lee
// de Firestore (guardada por el servidor al proponerla), nunca de lo que envíe el cliente; se
// exige que sea de quien confirma, que siga vigente y que nadie la haya resuelto antes (bloqueo
// transaccional para que un doble clic no la ejecute dos veces), y se vuelven a comprobar los
// permisos al ejecutar.
async function resolverAccionChat({ mensajeId, decision, permisos, sesionEsperada }) {
  const ref = db.collection(CHATBOT_COLLECTION).doc(String(mensajeId || '_'));
  const previo = await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) return { error: 'No encontré esa propuesta.' };
    const m = snap.data();
    if (!m.accion || m.usuarioEmail !== permisos.email.toLowerCase() || (sesionEsperada && m.sesionId !== sesionEsperada)) {
      return { error: 'Esa propuesta no es tuya.' };
    }
    if (m.accion.estado !== 'pendiente') {
      return { error: m.accion.estado === 'expirada' ? 'Esa propuesta ya expiró. Pídelo de nuevo.' : 'Esa propuesta ya fue resuelta.' };
    }
    if (decision === 'cancelar') {
      tx.update(ref, { 'accion.estado': 'cancelada' });
      return { m, estado: 'cancelada' };
    }
    if (Date.now() - m.accion.creadaEn > MINUTOS_VIGENCIA_PROPUESTA * 60_000) {
      tx.update(ref, { 'accion.estado': 'expirada' });
      return { error: 'Esa propuesta ya expiró. Pídelo de nuevo.' };
    }
    tx.update(ref, { 'accion.estado': 'ejecutando' });
    return { m, estado: 'ejecutando' };
  });
  if (previo.error) return { estado: 'rechazada', texto: previo.error, nuevoMensaje: false };

  const { m } = previo;
  let estadoFinal = previo.estado;
  let texto = 'Listo, no hice ningún cambio.';
  if (previo.estado === 'ejecutando') {
    try {
      await ejecutarAccion(m.accion, permisos, permisos.email);
      estadoFinal = 'confirmada';
      texto = m.accion.exito;
    } catch (err) {
      logger.error('Error ejecutando acción del asistente de Tech Leap', err);
      estadoFinal = 'error';
      texto = `No pude completar la acción: ${err instanceof Error ? err.message : 'error desconocido'}`;
    }
    await ref.update({ 'accion.estado': estadoFinal });
  }
  await guardarMensaje({ sesionId: m.sesionId, canal: m.canal, usuarioEmail: m.usuarioEmail, rol: 'asistente', texto });
  return { estado: estadoFinal, texto, nuevoMensaje: true };
}

exports.techLeapChatbotResolverAccion = onCall({ cors: true }, async (request) => {
  const email = request.auth && request.auth.token && request.auth.token.email;
  if (!email) throw new HttpsError('unauthenticated', 'Debes iniciar sesión.');
  const permisos = await resolverPermisosTechLeap(email);
  if (!permisos) throw new HttpsError('permission-denied', 'No tienes acceso al área Tech Leap.');
  const { mensajeId, decision } = request.data || {};
  if (!['confirmar', 'cancelar'].includes(decision)) throw new HttpsError('invalid-argument', 'Decisión inválida.');
  const r = await resolverAccionChat({ mensajeId, decision, permisos });
  return { estado: r.estado, texto: r.texto };
});

// --- WhatsApp (Meta Cloud API) ---
// GET: handshake de verificación que Meta exige al configurar el webhook (una sola vez, o cada
// vez que se reconfigure la URL) — devuelve `hub.challenge` tal cual si el verify token coincide.
// POST: mensajes entrantes reales. Ver README del apartado (entregas o functions/) para la guía
// completa de creación de la App de Meta y estos 4 secretos.
exports.techLeapChatbotWebhook = onRequest(
  { secrets: [DEEPSEEK_API_KEY, WHATSAPP_ACCESS_TOKEN, WHATSAPP_PHONE_NUMBER_ID, WHATSAPP_APP_SECRET, WHATSAPP_VERIFY_TOKEN] },
  async (req, res) => {
    if (req.method === 'GET') {
      const modo = req.query['hub.mode'];
      const token = req.query['hub.verify_token'];
      const challenge = req.query['hub.challenge'];
      if (modo === 'subscribe' && token === WHATSAPP_VERIFY_TOKEN.value()) {
        res.status(200).send(challenge);
      } else {
        res.sendStatus(403);
      }
      return;
    }

    if (req.method !== 'POST') {
      res.sendStatus(405);
      return;
    }

    // Meta firma el body con el App Secret (HMAC-SHA256) — sin esto, cualquiera que descubra
    // la URL del webhook podría enviar mensajes falsos que el bot procesaría como si vinieran
    // de WhatsApp. `req.rawBody` lo provee Cloud Functions (Express) sin que haya que
    // configurar nada adicional.
    const firma = req.get('x-hub-signature-256') || '';
    const esperada = `sha256=${crypto.createHmac('sha256', WHATSAPP_APP_SECRET.value()).update(req.rawBody).digest('hex')}`;
    // `timingSafeEqual` lanza un error si las longitudes difieren: se comparan antes, para que una firma
    // corta o con basura reciba 401 y no un error 500 del servidor.
    const firmaBuffer = Buffer.from(firma);
    const esperadaBuffer = Buffer.from(esperada);
    if (!firma || firmaBuffer.length !== esperadaBuffer.length || !crypto.timingSafeEqual(firmaBuffer, esperadaBuffer)) {
      logger.warn('Firma de webhook de WhatsApp inválida — mensaje descartado.');
      res.sendStatus(401);
      return;
    }

    res.sendStatus(200); // Responder rápido — Meta reintenta si no recibe 200 en pocos segundos.

    try {
      const entrada = req.body.entry && req.body.entry[0];
      const cambio = entrada && entrada.changes && entrada.changes[0];
      const mensaje = cambio && cambio.value && cambio.value.messages && cambio.value.messages[0];
      if (!mensaje || (mensaje.type !== 'text' && mensaje.type !== 'interactive')) return; // Estados, imágenes, etc. — se ignoran.

      const desde = mensaje.from; // wa_id: dígitos con código de país, sin "+".
      const token = WHATSAPP_ACCESS_TOKEN.value();
      const phoneId = WHATSAPP_PHONE_NUMBER_ID.value();

      // Toque de un botón Confirmar/Cancelar de una propuesta del asistente.
      if (mensaje.type === 'interactive') {
        const boton = mensaje.interactive && mensaje.interactive.button_reply;
        const partes = boton && String(boton.id || '').match(/^acc_(ok|no)_(.+)$/);
        if (!partes) return;
        const permisosBoton = await resolverPermisosPorCelular(desde);
        if (!permisosBoton) return;
        const r = await resolverAccionChat({
          mensajeId: partes[2], decision: partes[1] === 'ok' ? 'confirmar' : 'cancelar',
          permisos: permisosBoton, sesionEsperada: `wa_${soloDigitos(desde)}`,
        });
        await enviarWhatsApp(desde, r.texto, token, phoneId);
        return;
      }
      const texto = (mensaje.text && mensaje.text.body || '').trim().slice(0, CHATBOT_MAX_PREGUNTA);
      if (!texto) return;

      const permisos = await resolverPermisosPorCelular(desde);
      if (!permisos) {
        await enviarWhatsApp(desde, 'Este número no está autorizado para consultar al asistente de Tech Leap. Pide que te registren el celular en Usuarios > Tech Leap.', WHATSAPP_ACCESS_TOKEN.value(), WHATSAPP_PHONE_NUMBER_ID.value());
        return;
      }

      const { respuesta, accion, mensajeId } = await procesarPregunta({ sesionId: `wa_${soloDigitos(desde)}`, canal: 'whatsapp', permisos, pregunta: texto });
      if (accion) {
        await enviarWhatsAppBotones(desde, respuesta, mensajeId, accion.peligrosa, token, phoneId);
      } else {
        await enviarWhatsApp(desde, respuesta, token, phoneId);
      }
    } catch (err) {
      logger.error('Error procesando mensaje de WhatsApp de Tech Leap', err);
    }
  },
);

async function enviarWhatsApp(paraNumero, texto, accessToken, phoneNumberId) {
  const respuesta = await fetch(`https://graph.facebook.com/v21.0/${phoneNumberId}/messages`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      to: paraNumero,
      type: 'text',
      text: { body: texto.slice(0, 4096) }, // Límite de WhatsApp por mensaje.
    }),
  });
  if (!respuesta.ok) {
    const cuerpo = await respuesta.text().catch(() => '');
    logger.error(`Error enviando WhatsApp: ${respuesta.status} ${cuerpo.slice(0, 300)}`);
  }
}

/** Mensaje con dos botones de respuesta rápida (Confirmar / Cancelar) — WhatsApp permite hasta 3
 * botones, título de máx. 20 caracteres y cuerpo de máx. 1024. El id lleva el mensaje de la
 * propuesta; al tocarlo, Meta lo devuelve como `button_reply` (ver el webhook). */
async function enviarWhatsAppBotones(paraNumero, texto, mensajeId, peligrosa, accessToken, phoneNumberId) {
  const respuesta = await fetch(`https://graph.facebook.com/v21.0/${phoneNumberId}/messages`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      to: paraNumero,
      type: 'interactive',
      interactive: {
        type: 'button',
        body: { text: texto.slice(0, 1024) },
        action: {
          buttons: [
            { type: 'reply', reply: { id: `acc_ok_${mensajeId}`, title: peligrosa ? 'Sí, eliminar' : 'Confirmar' } },
            { type: 'reply', reply: { id: `acc_no_${mensajeId}`, title: 'Cancelar' } },
          ],
        },
      },
    }),
  });
  if (!respuesta.ok) {
    const cuerpo = await respuesta.text().catch(() => '');
    logger.error(`Error enviando botones de WhatsApp: ${respuesta.status} ${cuerpo.slice(0, 300)}`);
  }
}

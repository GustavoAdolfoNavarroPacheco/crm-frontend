// Alertas Tech Leap (§5.9, §6.4 y §10 del levantamiento): tareas, inicio y fin de vinculaciones,
// entrevistas, documentos pendientes, procesos sin movimiento y facturas. Corre programada cada
// mañana (aunque nadie tenga el CRM abierto) como respaldo de lo que la web calcula mientras alguien
// navega (NotificationContext.tsx). La LÓGICA es una sola: src/features/tech-leap/reglas/,
// empaquetada en ./reglasTechLeap.generado.js (`npm run reglas:generar` en crm/frontend). Los ids
// son determinísticos, así que web y servidor nunca duplican una alerta.

const { onSchedule } = require('firebase-functions/v2/scheduler');
const { onCall, HttpsError } = require('firebase-functions/v2/https');
const { onRequest } = require('firebase-functions/v2/https');
const { onTaskDispatched } = require('firebase-functions/v2/tasks');
const { getFunctions } = require('firebase-admin/functions');
const { defineSecret } = require('firebase-functions/params');
const logger = require('firebase-functions/logger');
const crypto = require('crypto');
const { initializeApp } = require('firebase-admin/app');
const { getFirestore, Timestamp } = require('firebase-admin/firestore');
const { responderPregunta, obtenerFichaCandidato } = require('./techLeapAssistant');
const { LIMITES, recortar, fichaCandidatoWhatsApp, textoRespaldoLista, listaCandidatosPaginada, listaTareasEliminacion } = require('./whatsappFormato');
const { ejecutarAccion, prepararConfirmacionFinal, MINUTOS_VIGENCIA_PROPUESTA } = require('./techLeapAcciones');
const { tieneCelularRegistrado, MENSAJE_SIN_CELULAR, obtenerPreferencias } = require('./asistenteAreas/perfil');
const escrituras = require('./asistenteAreas/escrituras');
const opcionesElegir = require('./asistenteAreas/opciones');
const sesionPrivada = require('./asistenteAreas/sesionPrivada');
const { URL_CRM } = require('./asistenteAreas/escrituras/manual');
const { resolverAccesoOrbit, resolverAccesoOrbitPorCelular, responderOrbit } = require('./asistenteAreas/orbit');

initializeApp();
const db = getFirestore();

// Fuente única de las reglas de Tech Leap (ver cabecera). No redefinir reglas aquí.
const { calcularAlertasTechLeap, comoFecha, puedeVerDatosPersonalesCandidatoTechLeap } = require('./reglasTechLeap.generado');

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

/** Campos de una vinculación que viven en su documento hermano de valores (ver coleccionesSensibles.ts). */
const CAMPOS_VALORES_VINCULACION = ['valorAcordado', 'periodicidadFacturacion', 'fechaInicioFacturacion'];

/** Superpone los valores de la vinculación, si los tiene, sobre su documento principal. Sin valores queda lo que tenga el principal. */
function conValoresVinculacion(vinculacion, valores) {
  if (!valores) return vinculacion;
  const superpuesta = { ...vinculacion };
  for (const campo of CAMPOS_VALORES_VINCULACION) {
    if (valores[campo] !== undefined) superpuesta[campo] = valores[campo];
  }
  return superpuesta;
}

exports.alertasTechLeap = onSchedule('every day 07:00', async () => {
  const hoy = new Date();
  const conId = (snap) => snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  const [tareas, oportunidades, vacantes, postulaciones, vinculaciones, valoresVinculacion, facturas, documentos, usuariosSnap, privadosPorCorreo] = await Promise.all([
    db.collection('tech_leap_tareas').get(),
    db.collection('tech_leap_oportunidades').get(),
    db.collection('tech_leap_vacantes').get(),
    db.collection('tech_leap_postulaciones').get(),
    db.collection('tech_leap_vinculaciones').get(),
    db.collection('tech_leap_vinculaciones_valores').get(),
    db.collection('tech_leap_facturas').get(),
    db.collection('tech_leap_documentos_formalizacion').where('estado', 'in', ['En revisión', 'Pendiente de firma']).get(),
    db.collection('allowed_users').where('roles', 'array-contains', 'tech-leap').get(),
    datosPrivadosPorCorreo(),
  ]);
  const usuarios = usuariosSnap.docs.map((d) => ({ email: d.data().email || d.id, funcionTechLeap: privadosPorCorreo.get(d.id.toLowerCase())?.funcionTechLeap }));
  const valoresPorVinculacion = new Map(valoresVinculacion.docs.map((d) => [d.id, d.data()]));

  const alertas = calcularAlertasTechLeap({
    tareas: conId(tareas),
    oportunidades: conId(oportunidades),
    vacantes: conId(vacantes),
    postulaciones: conId(postulaciones),
    vinculaciones: conId(vinculaciones).map((v) => conValoresVinculacion(v, valoresPorVinculacion.get(v.id))),
    facturas: conId(facturas),
    documentos: conId(documentos),
    usuarios,
  }, hoy);
  await Promise.all(alertas.map(({ id, ...alerta }) => crearNotificacionSiNoExiste(id, { ...alerta, creadoPor: 'sistema' })));
  logger.info(`alertasTechLeap: ${alertas.length} alertas evaluadas`);
});

// ============================================================================
// Orbit, el asistente general (widget web + WhatsApp): cada persona consulta la información de sus áreas (ver asistenteAreas/orbit.js). El
// motor de Tech Leap sigue en techLeapAssistant.js: ahí están el prompt, las
// herramientas y la restricción de valores comerciales. Aquí solo vive la orquestación de cada
// canal: autenticación/autorización de quién pregunta, persistencia de la conversación en
// Firestore y, para WhatsApp, el protocolo del webhook de Meta.
// ============================================================================

const CHATBOT_COLLECTION = 'tech_leap_chatbot_mensajes';
const CHATBOT_MAX_HISTORIAL = 20;
const CHATBOT_MAX_PREGUNTA = 1000;
// Lo que recibe un celular que no está registrado, sin importar si escribe texto o toca un botón o una lista.
const MENSAJE_NO_AUTORIZADO = 'Este número no está registrado en Orbit. Entra al CRM, abre Orbit y registra tu número ahí, con tu cuenta.';
// Quien escribe sí está registrada, pero toca algo propio de Tech Leap (una lista de candidatos o los botones de un cambio) sin tener esa área.
const MENSAJE_SIN_TECH_LEAP = 'Eso es de Tech Leap y tu cuenta no tiene acceso a esa área.';
const MENSAJE_SIN_AREA = 'Eso es de otra área de Orbit y tu cuenta no tiene acceso a esa área.';

/** Mensaje de rechazo para lo que solo existe en Tech Leap (listas y botones), o null si la persona puede. */
const rechazoTechLeap = (permisos) => (!permisos ? MENSAJE_NO_AUTORIZADO : permisos.areas.includes('tech-leap') ? null : MENSAJE_SIN_TECH_LEAP);

// Secretos (Secret Manager de Firebase — nunca van en .env ni en firebase.json, ver
// `firebase functions:secrets:set` en el README del apartado). Se declaran una sola vez y se
// listan en `secrets: [...]` de cada función que los necesita.
const DEEPSEEK_API_KEY = defineSecret('DEEPSEEK_API_KEY');
const WHATSAPP_ACCESS_TOKEN = defineSecret('WHATSAPP_ACCESS_TOKEN');
const WHATSAPP_PHONE_NUMBER_ID = defineSecret('WHATSAPP_PHONE_NUMBER_ID');
const WHATSAPP_APP_SECRET = defineSecret('WHATSAPP_APP_SECRET');
const WHATSAPP_VERIFY_TOKEN = defineSecret('WHATSAPP_VERIFY_TOKEN');

// Número de WhatsApp y preferencias de Orbit (ver asistenteAreas/funciones.js): son de la persona, no de un área.
const { orbitRegistrarCelular, orbitGuardarPreferencias } = require('./asistenteAreas/funciones').crearFunciones();
exports.orbitRegistrarCelular = orbitRegistrarCelular;
exports.orbitGuardarPreferencias = orbitGuardarPreferencias;

// Líderes de área (máximo 3 por área): la única vía para nombrarlos o quitarlos. Ver usuarios/lideres.js.
exports.usuariosAsignarLiderArea = require('./usuarios/lideres').usuariosAsignarLiderArea;

function soloDigitos(valor) {
  return String(valor || '').replace(/\D/g, '');
}

/** Datos personales de Tech Leap (celular y función) de todas las personas, por correo en minúsculas. Viven en
 * allowed_users_privado; son pocos documentos, así que se leen de una vez. */
async function datosPrivadosPorCorreo() {
  const snap = await db.collection('allowed_users_privado').get();
  return new Map(snap.docs.map((d) => [d.id.toLowerCase(), d.data()]));
}

/** Acceso de quien escribe a Orbit (roles, función de Tech Leap, áreas y cargo), por correo o por celular (WhatsApp). La lógica vive en
 * asistenteAreas/orbit.js: cualquiera de las cuatro áreas basta, y el celular se compara solo en dígitos. */
const resolverPermisosOrbit = resolverAccesoOrbit;
const resolverPermisosPorCelular = resolverAccesoOrbitPorCelular;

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

/** Motor de Tech Leap para Orbit: las mismas herramientas, acciones con confirmación y listas de candidatos de siempre (techLeapAssistant.js). */
const motorTechLeap = ({ pregunta, historial, canal, prefs, permisos, apiKey }) => responderPregunta({
  pregunta,
  canal,
  prefs,
  historial,
  permisos: { email: permisos.email, nombre: permisos.nombre, roles: permisos.roles, funcion: permisos.funcion, sesionPrivada: permisos.sesionPrivada },
  apiKey,
});

const ENLACE_SESION_WHATSAPP = `${URL_CRM}/orbit?sesion=whatsapp`;

/** Lo que se le dice a la persona cuando pide crear, editar o eliminar sin Sesión Privada. Por WhatsApp la contraseña nunca se escribe en el chat. */
function textoSesionRequerida(canal, configurado) {
  if (canal === 'whatsapp') {
    return configurado
      ? `Para crear, editar o eliminar necesitas una *Sesión Privada*. Por seguridad la contraseña no se escribe en este chat: inicia sesión aquí y te aviso por este chat cuando esté activa.\n${ENLACE_SESION_WHATSAPP}`
      : `Para crear, editar o eliminar necesitas una *Sesión Privada*, y todavía no configuraste tu WhatsApp Login. Configúralo en Orbit (${URL_CRM}/orbit → Ajustes → WhatsApp Login Settings) y luego inicia sesión aquí:\n${ENLACE_SESION_WHATSAPP}`;
  }
  return configurado
    ? 'Para crear, editar o eliminar necesitas una Sesión Privada. Inicia sesión con tu WhatsApp Login en la ventana que se abrió; tu mensaje se enviará de nuevo al entrar.'
    : 'Para crear, editar o eliminar necesitas una Sesión Privada, y todavía no configuraste tu WhatsApp Login. Hazlo en los Ajustes de Orbit (abajo, «WhatsApp Login Settings») y vuelve a pedirlo.';
}

/** Confirmar un cambio también exige la sesión abierta: si se cerró entre la propuesta y el botón, no se ejecuta. */
const textoSesionCerrada = (canal) => `Tu Sesión Privada no está activa (se cierra tras 20 minutos sin escribir). Inicia una para confirmar este cambio.${canal === 'whatsapp' ? `\n${ENLACE_SESION_WHATSAPP}` : ''}`;

/** Núcleo compartido por ambos canales: guarda la pregunta, arma el historial, llama al
 * asistente y guarda + devuelve la respuesta. */
async function procesarPregunta({ sesionId, canal, permisos: permisosBase, pregunta }) {
  const historial = await obtenerHistorial(sesionId);
  // Sesión Privada: solo con ella se puede crear, editar o eliminar. Cada mensaje la mantiene viva 20 minutos más; si no se puede saber, se asume cerrada.
  const permisos = { ...permisosBase, sesionPrivada: await sesionPrivada.tocarSesion(permisosBase.email, canal).catch(() => false) };
  await guardarMensaje({ sesionId, canal, usuarioEmail: permisos.email, rol: 'usuario', texto: pregunta });
  let respuesta;
  let accion = null;
  let lista = null;
  let opciones = null;
  let requiereSesion = false;
  try {
    // Preferencias de Orbit (nombre del agente, apodo y tono): son estilo; si no se pueden leer, se responde con el estándar.
    const prefs = await obtenerPreferencias('orbit', permisos.email).catch((err) => {
      logger.warn('No se pudieron leer las preferencias de Orbit', err);
      return null;
    });
    ({ texto: respuesta, accion, lista, opciones, requiereSesion } = await responderOrbit({
      pregunta,
      canal,
      prefs,
      historial,
      permisos,
      apiKey: DEEPSEEK_API_KEY.value(),
      motorTechLeap,
    }));
  } catch (err) {
    logger.error('Error de Orbit', err);
    respuesta = 'Tuve un problema para consultar la información. Intenta de nuevo en un momento.';
  }
  // Pidió un cambio sin Sesión Privada: no hay propuesta; la persona recibe cómo abrirla (el texto lo arma el servidor, no el modelo).
  let sesionRequerida = null;
  if (requiereSesion) {
    const { configurado } = await sesionPrivada.estado(permisos.email);
    respuesta = textoSesionRequerida(canal, configurado);
    sesionRequerida = { motivo: configurado ? 'requerida' : 'sin_configurar' };
    accion = null;
    lista = null;
    opciones = null;
  }
  const mensajeId = await guardarMensaje({ sesionId, canal, usuarioEmail: permisos.email, rol: 'asistente', texto: respuesta, accion });
  return { respuesta, accion, lista, opciones, mensajeId, requiereSesion: sesionRequerida };
}

// --- Widget web (features/orbit/pages/OrbitPage.tsx) ---
// onCall: Firebase ya valida el ID token y expone `request.auth`, así que no hay que verificar
// firma ni token a mano como en el webhook de WhatsApp — solo confirmar que la persona
// autenticada tiene acceso a alguna de las áreas de Orbit (mismo criterio que hasOrbitAccess() en firestore.rules).
// Tiempo ampliado: quien consulta varias áreas pasa por el enrutador y cada área puede tardar su propia llamada al modelo.
exports.orbitEnviarMensaje = onCall({ secrets: [DEEPSEEK_API_KEY], cors: true, timeoutSeconds: 300 }, async (request) => {
  const email = request.auth && request.auth.token && request.auth.token.email;
  if (!email) throw new HttpsError('unauthenticated', 'Debes iniciar sesión.');

  const pregunta = String((request.data && request.data.pregunta) || '').trim();
  if (!pregunta) throw new HttpsError('invalid-argument', 'El mensaje no puede estar vacío.');
  if (pregunta.length > CHATBOT_MAX_PREGUNTA) throw new HttpsError('invalid-argument', `El mensaje es muy largo (máximo ${CHATBOT_MAX_PREGUNTA} caracteres).`);

  const permisos = await resolverPermisosOrbit(email);
  if (!permisos) throw new HttpsError('permission-denied', 'No tienes acceso a Orbit.');
  // Sin número de WhatsApp registrado no se responde (se registra en la misma pantalla de Orbit). Solo aplica a la web: por WhatsApp
  // la persona ya se identifica con su número.
  if (!tieneCelularRegistrado(permisos.celular)) throw new HttpsError('failed-precondition', MENSAJE_SIN_CELULAR);

  const { respuesta, requiereSesion } = await procesarPregunta({ sesionId: email.toLowerCase(), canal: 'web', permisos, pregunta });
  // La pantalla muestra en qué sesión está (Segura o Privada) y, si el cambio pedido la exige, abre la ventana para iniciarla.
  const sesion = await sesionPrivada.estadoSesion(email, 'web').catch(() => ({ activa: false, expiraEn: null }));
  return { respuesta, sesion, ...(requiereSesion ? { requiereSesion } : {}) };
});

// Borra la conversación WEB de quien llama (la de WhatsApp es otra sesión y no se toca). Solo se
// puede vaciar la propia: se filtra por el correo del token, nunca por un dato enviado por el
// cliente. Va por función y no por el SDK del cliente porque firestore.rules no permite `delete`
// sobre tech_leap_chatbot_mensajes desde el navegador.
exports.orbitBorrarConversacion = onCall({ cors: true }, async (request) => {
  const email = request.auth && request.auth.token && request.auth.token.email;
  if (!email) throw new HttpsError('unauthenticated', 'Debes iniciar sesión.');
  const permisos = await resolverPermisosOrbit(email);
  if (!permisos) throw new HttpsError('permission-denied', 'No tienes acceso a Orbit.');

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
/** Área de una propuesta. Sin propuesta conocida (o sin área en ella) es de Tech Leap, como lo fueron siempre las propuestas. */
async function areaDeAccion(mensajeId) {
  const snap = await db.collection(CHATBOT_COLLECTION).doc(String(mensajeId || '_')).get();
  const m = snap.exists ? snap.data() : null;
  return (m && m.accion && m.accion.area) || 'tech-leap';
}

async function resolverAccionChat({ mensajeId, decision, permisos, sesionEsperada }) {
  const ref = db.collection(CHATBOT_COLLECTION).doc(String(mensajeId || '_'));
  // Confirmar un cambio exige la Sesión Privada del canal de esa conversación (cancelar no). Es la segunda puerta: la primera está al proponer.
  if (decision === 'confirmar') {
    const propuesta = await ref.get();
    const datos = propuesta.exists ? propuesta.data() : null;
    if (datos && datos.accion && datos.usuarioEmail === permisos.email.toLowerCase()) {
      const activa = await sesionPrivada.tocarSesion(permisos.email, datos.canal).catch(() => false);
      if (!activa) return { estado: 'rechazada', texto: textoSesionCerrada(datos.canal), nuevoMensaje: false, requiereSesion: true };
    }
  }
  const previo = await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) return { error: 'No encontré esa propuesta.' };
    const m = snap.data();
    if (!m.accion || m.usuarioEmail !== permisos.email.toLowerCase() || (sesionEsperada && m.sesionId !== sesionEsperada)) {
      return { error: 'Esa propuesta no es tuya.' };
    }
    const areaAccion = m.accion.area || 'tech-leap';
    if (!permisos.areas.includes(areaAccion)) {
      return { error: areaAccion === 'tech-leap' ? MENSAJE_SIN_TECH_LEAP : MENSAJE_SIN_AREA, sinArea: true, area: areaAccion };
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
  if (previo.error) return { estado: 'rechazada', texto: previo.error, nuevoMensaje: false, sinArea: !!previo.sinArea, area: previo.area };

  const { m } = previo;
  let estadoFinal = previo.estado;
  let texto = 'Listo, no hice ningún cambio.';
  // Si esta confirmación solo abre la segunda (eliminación en masa), aquí queda la propuesta final ya guardada.
  let siguiente = null;
  if (previo.estado === 'ejecutando') {
    try {
      if (m.accion.escritura) {
        // Crear, editar o eliminar (cualquier área): cada paso confirmado abre el siguiente, o se ejecuta si era el último.
        const contexto = await escrituras.contextoDe(m.accion.area, permisos);
        const paso = await escrituras.avanzar(m.accion, permisos, contexto);
        estadoFinal = 'confirmada';
        if (paso.siguiente) {
          const mensajeId = await guardarMensaje({ sesionId: m.sesionId, canal: m.canal, usuarioEmail: m.usuarioEmail, rol: 'asistente', texto: paso.siguiente.resumen, accion: paso.siguiente });
          siguiente = { mensajeId, accion: paso.siguiente };
          texto = paso.siguiente.resumen;
        } else {
          texto = paso.texto;
        }
      } else if (m.accion.masiva && m.accion.etapa === 1) {
        const { accion: final } = await prepararConfirmacionFinal(m.accion, permisos);
        const mensajeId = await guardarMensaje({ sesionId: m.sesionId, canal: m.canal, usuarioEmail: m.usuarioEmail, rol: 'asistente', texto: final.resumen, accion: final });
        siguiente = { mensajeId, accion: final };
        estadoFinal = 'confirmada';
        texto = final.resumen;
      } else {
        const resultado = await ejecutarAccion(m.accion, permisos, permisos.email);
        estadoFinal = 'confirmada';
        texto = (resultado && resultado.texto) || m.accion.exito;
      }
    } catch (err) {
      logger.error('Error ejecutando acción del asistente de Tech Leap', err);
      estadoFinal = 'error';
      texto = `No pude completar la acción: ${err instanceof Error ? err.message : 'error desconocido'}`;
    }
    // Si la acción ya se ejecutó, un fallo al registrar su estado no debe mostrarse como error: la persona reintentaría
    // y se duplicaría. Un reintento responde «ya fue resuelta» porque el estado queda en «ejecutando».
    await ref.update({ 'accion.estado': estadoFinal })
      .catch((err) => logger.error('No se pudo registrar el estado de la acción (la acción sí se ejecutó)', err));
  }
  // La propuesta final ya se guardó como mensaje; el resto de resultados se guardan aquí.
  if (!siguiente) {
    await guardarMensaje({ sesionId: m.sesionId, canal: m.canal, usuarioEmail: m.usuarioEmail, rol: 'asistente', texto })
      .catch((err) => logger.error('No se pudo guardar en la conversación el resultado de la acción', err));
  }
  return { estado: estadoFinal, texto, nuevoMensaje: true, siguiente };
}

exports.orbitResolverAccion = onCall({ cors: true }, async (request) => {
  const email = request.auth && request.auth.token && request.auth.token.email;
  if (!email) throw new HttpsError('unauthenticated', 'Debes iniciar sesión.');
  const permisos = await resolverPermisosOrbit(email);
  if (!permisos) throw new HttpsError('permission-denied', 'No tienes acceso a Orbit.');
  if (!permisos.areas.length) throw new HttpsError('permission-denied', 'No tienes acceso a ninguna área de Orbit.');
  const { mensajeId, decision } = request.data || {};
  if (!['confirmar', 'cancelar'].includes(decision)) throw new HttpsError('invalid-argument', 'Decisión inválida.');
  const areaPropuesta = await areaDeAccion(mensajeId);
  if (!permisos.areas.includes(areaPropuesta)) {
    throw new HttpsError('permission-denied', areaPropuesta === 'tech-leap' ? 'No tienes acceso al área Tech Leap.' : 'No tienes acceso a esa área.');
  }
  const r = await resolverAccionChat({ mensajeId, decision, permisos });
  return { estado: r.estado, texto: r.texto, ...(r.requiereSesion ? { requiereSesion: true } : {}) };
});

// --- WhatsApp Login y Sesión Privada (asistenteAreas/sesionPrivada.js) ---
// Leer no pide nada (Sesión Segura). Crear, editar y eliminar exigen una Sesión Privada, que se abre con el usuario y la contraseña de
// WhatsApp Login y se cierra tras 20 minutos sin escribir. Las credenciales solo se leen y se escriben aquí, con Admin SDK.
const ROLES_ADMIN_LOGIN = ['dev', 'ceo', 'coordinador-operaciones'];
const MENSAJE_SESION_ACTIVA = '✅ *Sesión Privada activa.* Ya puedes crear, editar y eliminar desde este chat. Se cierra sola si pasan 20 minutos sin que escribas.';
const MENSAJE_SESION_TERMINADA = '🔒 Tu *Sesión Privada* terminó por inactividad (20 minutos). Volviste a la Sesión Segura: solo puedes consultar. Si necesitas crear, editar o eliminar, inicia otra sesión.';

/** Traduce los errores de WhatsApp Login a errores de la función, con su código para que la pantalla los explique. */
function traducirErrorLogin(err) {
  if (!(err instanceof sesionPrivada.ErrorLogin)) throw err;
  const codigos = { invalido: 'invalid-argument', credenciales: 'permission-denied', bloqueado: 'resource-exhausted', sin_configurar: 'failed-precondition' };
  throw new HttpsError(codigos[err.codigo] || 'internal', err.message, { codigo: err.codigo, restantes: err.restantes, hasta: err.hasta });
}

/** Quien llama debe estar autenticada y usar Orbit. La identidad sale del token, nunca de lo que mande el cliente. */
async function autorizarLogin(request, { soloAdmin = false } = {}) {
  const email = request.auth && request.auth.token && request.auth.token.email;
  if (!email) throw new HttpsError('unauthenticated', 'Debes iniciar sesión.');
  const permisos = await resolverPermisosOrbit(email);
  if (!permisos) throw new HttpsError('permission-denied', 'No tienes acceso a Orbit.');
  if (soloAdmin && !permisos.roles.some((r) => ROLES_ADMIN_LOGIN.includes(r))) {
    throw new HttpsError('permission-denied', 'Solo DEV, CEO y Coordinador de Operaciones pueden gestionar el WhatsApp Login de otras personas.');
  }
  return permisos;
}

const conLogin = (opciones, manejador) => onCall({ cors: true, ...opciones }, async (request) => {
  try {
    return await manejador(request);
  } catch (err) {
    return traducirErrorLogin(err);
  }
});

// Estado de la persona: si ya configuró su WhatsApp Login y cómo van sus dos sesiones. Nunca devuelve el usuario ni el hash.
exports.orbitWhatsAppLoginEstado = conLogin({}, async (request) => {
  const permisos = await autorizarLogin(request);
  const [estado, web, whatsapp] = await Promise.all([
    sesionPrivada.estado(permisos.email),
    sesionPrivada.estadoSesion(permisos.email, 'web'),
    sesionPrivada.estadoSesion(permisos.email, 'whatsapp'),
  ]);
  return { ...estado, sesiones: { web, whatsapp } };
});

// Desbloquea el apartado «WhatsApp Login Settings»: comprueba usuario y contraseña (cuenta los intentos fallidos).
exports.orbitWhatsAppLoginVerificar = conLogin({}, async (request) => {
  const permisos = await autorizarLogin(request);
  const datos = request.data || {};
  await sesionPrivada.verificar({ email: permisos.email, usuario: datos.usuario, contrasena: datos.contrasena });
  return { ok: true };
});

// Pone (la primera vez) o cambia (con las credenciales actuales) el WhatsApp Login. La contraseña debe ser de seguridad máxima.
exports.orbitWhatsAppLoginConfigurar = conLogin({}, async (request) => {
  const permisos = await autorizarLogin(request);
  const datos = request.data || {};
  const actual = datos.actual && typeof datos.actual === 'object' ? { usuario: datos.actual.usuario, contrasena: datos.actual.contrasena } : null;
  await sesionPrivada.configurar({ email: permisos.email, usuario: datos.usuario, contrasena: datos.contrasena, actual });
  return { configurado: true };
});

// Abre la Sesión Privada de un canal. Por WhatsApp se abre desde la web (la contraseña nunca se escribe en el chat de WhatsApp) y el bot avisa.
exports.orbitIniciarSesionPrivada = conLogin({ secrets: [WHATSAPP_ACCESS_TOKEN, WHATSAPP_PHONE_NUMBER_ID] }, async (request) => {
  const permisos = await autorizarLogin(request);
  const datos = request.data || {};
  const sesion = await sesionPrivada.iniciarSesion({ email: permisos.email, canal: datos.canal, usuario: datos.usuario, contrasena: datos.contrasena });
  if (datos.canal === 'whatsapp') {
    const celular = soloDigitos(permisos.celular);
    if (celular) {
      await enviarWhatsApp(celular, MENSAJE_SESION_ACTIVA, WHATSAPP_ACCESS_TOKEN.value(), WHATSAPP_PHONE_NUMBER_ID.value())
        .catch((err) => logger.error('No se pudo avisar por WhatsApp que la Sesión Privada está activa', err));
    }
  }
  return sesion;
});

exports.orbitCerrarSesionPrivada = conLogin({}, async (request) => {
  const permisos = await autorizarLogin(request);
  const canal = request.data && request.data.canal;
  if (!['web', 'whatsapp'].includes(canal)) throw new HttpsError('invalid-argument', 'El canal no es válido.');
  await sesionPrivada.cerrarSesion(permisos.email, canal, 'manual');
  return { activa: false };
});

// Administración (DEV, CEO y Coordinador de Operaciones). Las contraseñas no se pueden ver (se guardan con hash): se restablecen.
exports.orbitWhatsAppLoginListar = conLogin({}, async (request) => {
  await autorizarLogin(request, { soloAdmin: true });
  return { registros: await sesionPrivada.listarAdmin() };
});

exports.orbitWhatsAppLoginRestablecer = conLogin({}, async (request) => {
  const permisos = await autorizarLogin(request, { soloAdmin: true });
  const email = String((request.data && request.data.email) || '').trim().toLowerCase();
  if (!email) throw new HttpsError('invalid-argument', 'Falta el correo de la persona.');
  await sesionPrivada.restablecer({ email, actor: permisos.email });
  return { ok: true };
});

exports.orbitWhatsAppLoginDesbloquear = conLogin({}, async (request) => {
  const permisos = await autorizarLogin(request, { soloAdmin: true });
  const email = String((request.data && request.data.email) || '').trim().toLowerCase();
  if (!email) throw new HttpsError('invalid-argument', 'Falta el correo de la persona.');
  await sesionPrivada.desbloquear({ email, actor: permisos.email });
  return { ok: true };
});

// Cada minuto cierra las sesiones privadas sin actividad de 20 minutos y, si era la de WhatsApp, avisa por ese chat.
exports.orbitCerrarSesionesInactivas = onSchedule({ schedule: 'every 1 minutes', secrets: [WHATSAPP_ACCESS_TOKEN, WHATSAPP_PHONE_NUMBER_ID] }, async () => {
  const cerradas = await sesionPrivada.cerrarInactivas();
  for (const { email, canal } of cerradas) {
    if (canal !== 'whatsapp') continue;
    try {
      const permisos = await resolverPermisosOrbit(email);
      const celular = soloDigitos(permisos && permisos.celular);
      if (celular) await enviarWhatsApp(celular, MENSAJE_SESION_TERMINADA, WHATSAPP_ACCESS_TOKEN.value(), WHATSAPP_PHONE_NUMBER_ID.value());
    } catch (err) {
      logger.error('No se pudo avisar por WhatsApp que la Sesión Privada terminó', err);
    }
  }
});

// --- WhatsApp (Meta Cloud API) ---
// GET: handshake de verificación que Meta exige al configurar el webhook (una sola vez, o cada
// vez que se reconfigure la URL) — devuelve `hub.challenge` tal cual si el verify token coincide.
// POST: mensajes entrantes reales. Ver README del apartado (entregas o functions/) para la guía
// completa de creación de la App de Meta y estos 4 secretos.
exports.techLeapChatbotWebhook = onRequest(
  // Hasta 6 llamadas a DeepSeek de hasta 90 s cada una: 60 s (el valor por defecto) no alcanzan en el peor caso.
  { secrets: [DEEPSEEK_API_KEY, WHATSAPP_ACCESS_TOKEN, WHATSAPP_PHONE_NUMBER_ID, WHATSAPP_APP_SECRET, WHATSAPP_VERIFY_TOKEN], timeoutSeconds: 600 },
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

    // Procesar un mensaje tarda decenas de segundos (DeepSeek, Firestore, Meta) y no se hace aquí. Cada mensaje se encola en
    // Cloud Tasks y el 200 sale en cuanto está encolado: así Meta no reintenta, y el procesamiento corre en el worker
    // `techLeapChatbotProcesarWhatsApp`, con todos los recursos de su propio proceso.
    const sinEncolar = [];
    for (const mensaje of mensajesDelEnvio(req.body).filter(esMensajeAtendible)) {
      try {
        await getFunctions().taskQueue(COLA_MENSAJES_WHATSAPP).enqueue({ mensaje }, opcionesTarea(mensaje));
      } catch (err) {
        if (esTareaDuplicada(err)) {
          // Meta reenvió un mensaje que ya está encolado: no se responde dos veces.
          logger.info('Mensaje de WhatsApp repetido por Meta; ya estaba encolado');
          continue;
        }
        logger.error('No se pudo encolar un mensaje de WhatsApp; se procesa en este mismo proceso', err);
        sinEncolar.push(mensaje);
      }
    }
    res.sendStatus(200);
    // Solo si Cloud Tasks falló: se procesa aquí, después de responder, para que quien escribió no se quede sin respuesta.
    for (const mensaje of sinEncolar) {
      await procesarMensaje(mensaje, Date.now());
    }
  },
);

/** Nombre de la cola de mensajes. Es también el nombre del worker que despacha cada tarea (ver más abajo). */
const COLA_MENSAJES_WHATSAPP = 'techLeapChatbotProcesarWhatsApp';

/** Solo los mensajes que el bot responde: los de estado, imágenes, etc. no se encolan. */
function esMensajeAtendible(mensaje) {
  return !!mensaje && (mensaje.type === 'text' || mensaje.type === 'interactive');
}

/** Opciones de la tarea. Su id es el del mensaje de WhatsApp: si Meta lo reenvía, Cloud Tasks lo rechaza como repetido. */
function opcionesTarea(mensaje) {
  // Cloud Tasks solo admite letras, números, «-» y «_» (hasta 500 caracteres); el id de WhatsApp trae «.» y «=».
  const id = mensaje.id ? String(mensaje.id).replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 500) : undefined;
  return { dispatchDeadlineSeconds: 600, ...(id ? { id } : {}) };
}

function esTareaDuplicada(err) {
  return !!err && String(err.code || '').endsWith('task-already-exists');
}

// Worker: procesa un mensaje encolado por el webhook. Sin reintentos: procesarMensaje ya avisa a la persona si algo falla,
// y un reintento repetiría la respuesta.
exports.techLeapChatbotProcesarWhatsApp = onTaskDispatched(
  {
    secrets: [DEEPSEEK_API_KEY, WHATSAPP_ACCESS_TOKEN, WHATSAPP_PHONE_NUMBER_ID],
    timeoutSeconds: 600,
    retryConfig: { maxAttempts: 1 },
    rateLimits: { maxConcurrentDispatches: 10 },
  },
  async (req) => {
    await procesarMensaje(req.data && req.data.mensaje, Date.now());
  },
);

/** Mensajes de un envío de Meta (entry → changes → value.messages). Un envío sin mensajes, como los de estado, da una lista vacía. */
function mensajesDelEnvio(cuerpo) {
  const mensajes = [];
  for (const entrada of (cuerpo && cuerpo.entry) || []) {
    for (const cambio of (entrada && entrada.changes) || []) {
      mensajes.push(...((cambio && cambio.value && cambio.value.messages) || []));
    }
  }
  return mensajes;
}

/** Colección de las listas de candidatos enviadas por WhatsApp (para pedir sus páginas). Solo la leen y escriben las funciones. */
const LISTAS_COLLECTION = 'tech_leap_chatbot_listas';
/** Una lista deja de poder paginarse pasado este tiempo: los candidatos pudieron cambiar desde la búsqueda. */
const MS_VIGENCIA_LISTA = 24 * 60 * 60 * 1000;
/** Mensajes de WhatsApp ya respondidos. Meta puede reenviar uno horas después, así que se guardan más días que una tarea. */
const PROCESADOS_COLLECTION = 'tech_leap_chatbot_procesados';
const MS_VIGENCIA_PROCESADO = 7 * 24 * 60 * 60 * 1000;

/** Guarda una lista de candidatos y devuelve su token. Es aleatorio, para que no se pueda adivinar la lista de otra persona. */
async function guardarListaCandidatos(sesionId, lista) {
  const token = crypto.randomBytes(8).toString('hex');
  await db.collection(LISTAS_COLLECTION).doc(token).set({
    sesionId,
    cuerpo: lista.cuerpo,
    total: lista.total,
    candidatos: lista.candidatos,
    creadaEn: Timestamp.now(),
    expiraEn: Timestamp.fromMillis(Date.now() + MS_VIGENCIA_LISTA),
  });
  return token;
}

/** Reserva un mensaje para responderlo una sola vez. Si ya está reservado (la tarea, el procesamiento de respaldo o un
 * reenvío de Meta), devuelve false y no se responde de nuevo. */
async function reservarMensaje(mensaje) {
  if (!mensaje.id) return true;
  const ahora = Date.now();
  try {
    // El id de WhatsApp puede traer «/», que Firestore no admite en un id de documento.
    await db.collection(PROCESADOS_COLLECTION).doc(String(mensaje.id).replace(/\//g, '_')).create({
      creadoEn: Timestamp.fromMillis(ahora),
      expiraEn: Timestamp.fromMillis(ahora + MS_VIGENCIA_PROCESADO),
    });
    return true;
  } catch (err) {
    // ALREADY_EXISTS de Firestore: otra ejecución ya tomó este mensaje.
    if (err && err.code === 6) return false;
    throw err;
  }
}

/** Procesa un mensaje de WhatsApp. No lanza: un error se registra y, si es posible, se avisa a quien escribió. */
async function procesarMensaje(mensaje, inicio) {
  // Si algo falla a mitad del proceso, a quien escribió se le avisa en vez de dejarle solo el acuse.
  let pendiente = null;

  try {
    if (!mensaje || (mensaje.type !== 'text' && mensaje.type !== 'interactive')) return; // Estados, imágenes, etc. — se ignoran.
    // Un mensaje se responde una sola vez: si otra ejecución ya lo tomó, aquí se termina.
    if (!(await reservarMensaje(mensaje))) {
      logger.info('Mensaje de WhatsApp ya respondido o en proceso; se omite');
      return;
    }

    const desde = mensaje.from; // wa_id: dígitos con código de país, sin "+".
    const token = WHATSAPP_ACCESS_TOKEN.value();
    const phoneId = WHATSAPP_PHONE_NUMBER_ID.value();
    pendiente = { desde, token, phoneId };

    // Una opción de una lista para elegir (opciones.js): su elección es un mensaje más de la persona y sigue por el flujo normal.
    const elegida = mensaje.type === 'interactive' && mensaje.interactive && mensaje.interactive.list_reply
      ? opcionesElegir.idDeFila(mensaje.interactive.list_reply.id)
      : null;
    // Elegir un candidato de la lista: se responde con su ficha, armada aquí y sin pasar por el modelo.
    if (mensaje.type === 'interactive' && mensaje.interactive && mensaje.interactive.list_reply && !elegida) {
      const idFila = String(mensaje.interactive.list_reply.id || '');
      // «Ver más candidatos» / «Candidatos anteriores»: otra página de la misma lista.
      const pag = idFila.match(/^pag:([a-f0-9]{16}):(\d{1,3})$/);
      if (pag) {
        const permisosPagina = await resolverPermisosPorCelular(desde);
        if (rechazoTechLeap(permisosPagina)) {
          await enviarWhatsApp(desde, rechazoTechLeap(permisosPagina), token, phoneId);
          return;
        }
        const guardada = await db.collection(LISTAS_COLLECTION).doc(pag[1]).get();
        const datos = guardada.exists ? guardada.data() : null;
        // Solo la conversación que pidió la lista puede pedir sus páginas, y solo mientras la lista siga vigente.
        const vigente = !!datos && !!datos.expiraEn && datos.expiraEn.toMillis() > Date.now();
        if (!vigente || datos.sesionId !== `wa_${soloDigitos(desde)}`) {
          await enviarWhatsApp(desde, 'Esa lista ya no está disponible. Vuelve a pedir la búsqueda.', token, phoneId);
          return;
        }
        const pagina = Number(pag[2]);
        await enviarWhatsAppInteractivo(
          desde,
          listaCandidatosPaginada({ cuerpo: datos.cuerpo, candidatos: datos.candidatos, total: datos.total, pagina, token: pag[1] }),
          textoRespaldoLista({ respuesta: datos.cuerpo, candidatos: datos.candidatos, total: datos.total, pagina }),
          token,
          phoneId,
        );
        pendiente = null;
        return;
      }
      const fila = idFila.match(/^cand:(.+)$/);
      if (!fila) return;
      const permisosLista = await resolverPermisosPorCelular(desde);
      if (rechazoTechLeap(permisosLista)) {
        await enviarWhatsApp(desde, rechazoTechLeap(permisosLista), token, phoneId);
        return;
      }
      const sesionId = `wa_${soloDigitos(desde)}`;
      // Igual que al escribir otro mensaje, las propuestas sin responder vencen al elegir una ficha.
      await obtenerHistorial(sesionId);
      const ficha = await obtenerFichaCandidato(fila[1], permisosLista);
      if (ficha) {
        // Solo queda el nombre: el documento, el correo y el teléfono no se guardan en la conversación (contrato §0.6). El
        // modelo sigue al candidato por su nombre cuando la persona pide algo sobre él («elimínalo»).
        const nombre = ficha.nombre || 'un candidato';
        await guardarMensaje({ sesionId, canal: 'whatsapp', usuarioEmail: permisosLista.email, rol: 'usuario', texto: `Me refiero a ${nombre}.` });
        await guardarMensaje({ sesionId, canal: 'whatsapp', usuarioEmail: permisosLista.email, rol: 'asistente', texto: `Mostré la ficha de ${nombre}.` });
      }
      const verDatosPersonales = puedeVerDatosPersonalesCandidatoTechLeap(permisosLista.roles, permisosLista.funcion);
      const textoFicha = ficha ? fichaCandidatoWhatsApp(ficha, { verDatosPersonales }) : 'No encontré ese candidato. Puede que ya no esté registrado.';
      await enviarWhatsApp(desde, textoFicha, token, phoneId);
      pendiente = null;
      return;
    }

    // Toque de un botón Confirmar/Cancelar de una propuesta del asistente.
    if (mensaje.type === 'interactive' && !elegida) {
      const boton = mensaje.interactive && mensaje.interactive.button_reply;
      const partes = boton && String(boton.id || '').match(/^acc_(ok|no)_(.+)$/);
      if (!partes) return;
      const permisosBoton = await resolverPermisosPorCelular(desde);
      if (!permisosBoton) {
        await enviarWhatsApp(desde, MENSAJE_NO_AUTORIZADO, token, phoneId);
        return;
      }
      const areaBoton = await areaDeAccion(partes[2]);
      if (!permisosBoton.areas.includes(areaBoton)) {
        await enviarWhatsApp(desde, areaBoton === 'tech-leap' ? MENSAJE_SIN_TECH_LEAP : MENSAJE_SIN_AREA, token, phoneId);
        return;
      }
      const r = await resolverAccionChat({
        mensajeId: partes[2], decision: partes[1] === 'ok' ? 'confirmar' : 'cancelar',
        permisos: permisosBoton, sesionEsperada: `wa_${soloDigitos(desde)}`,
      });
      if (r.siguiente) {
        // 1.ª confirmación de una eliminación en masa superada: llega la última, con su resumen y sus propios botones.
        await enviarWhatsAppBotones(desde, r.texto, r.siguiente.mensajeId, r.siguiente.accion.peligrosa, token, phoneId, r.siguiente.accion.botonOk);
      } else {
        await enviarWhatsApp(desde, r.texto, token, phoneId);
      }
      pendiente = null;
      return;
    }

    const texto = elegida ? opcionesElegir.textoDeEleccion(mensaje.interactive.list_reply.title, elegida) : (mensaje.text && mensaje.text.body || '').trim();
    if (!texto) return;
    // Como en la web, un mensaje demasiado largo se rechaza con un aviso: nunca se recorta en silencio.
    if (texto.length > CHATBOT_MAX_PREGUNTA) {
      await enviarWhatsApp(desde, `Tu mensaje tiene más de ${CHATBOT_MAX_PREGUNTA} caracteres. Acórtalo e inténtalo de nuevo.`, token, phoneId);
      pendiente = null;
      return;
    }

    const permisos = await resolverPermisosPorCelular(desde);
    if (!permisos) {
      await enviarWhatsApp(desde, MENSAJE_NO_AUTORIZADO, token, phoneId);
      pendiente = null;
      return;
    }

    const inicioAsistente = Date.now();
    const { respuesta, accion, lista, opciones, mensajeId } = await procesarPregunta({ sesionId: `wa_${soloDigitos(desde)}`, canal: 'whatsapp', permisos, pregunta: texto });
    if (accion) {
      // Eliminación en masa: primero la lista COMPLETA de lo que se borraría (armada por el servidor), luego los botones.
      if (accion.masiva) {
        for (const parte of listaTareasEliminacion(accion.tareas)) await enviarWhatsApp(desde, parte, token, phoneId);
      }
      await enviarWhatsAppBotones(desde, respuesta, mensajeId, accion.peligrosa, token, phoneId, accion.botonOk);
    } else if (opciones) {
      // Varias coincidencias: la persona elige en una lista interactiva. Su elección vuelve como un mensaje suyo (ver el webhook).
      await enviarWhatsAppInteractivo(desde, opcionesElegir.listaWhatsApp(opciones), opcionesElegir.textoDeLista(opciones), token, phoneId);
    } else if (lista) {
      // La lista se guarda para que sus páginas («Ver más candidatos») se pidan después, desde esta misma conversación.
      const tokenLista = await guardarListaCandidatos(`wa_${soloDigitos(desde)}`, lista);
      // Si Meta rechaza la lista, el texto de respaldo trae los mismos candidatos: nunca se queda solo el «encontré N».
      await enviarWhatsAppInteractivo(
        desde,
        listaCandidatosPaginada({ cuerpo: lista.cuerpo, candidatos: lista.candidatos, total: lista.total, pagina: 1, token: tokenLista }),
        textoRespaldoLista({ respuesta: lista.cuerpo, candidatos: lista.candidatos, total: lista.total }),
        token,
        phoneId,
      );
    } else {
      await enviarWhatsApp(desde, respuesta, token, phoneId);
    }
    pendiente = null;
    logger.info(`WhatsApp de Orbit respondido en ${Date.now() - inicio} ms (asistente ${Date.now() - inicioAsistente} ms)`);
  } catch (err) {
    logger.error('Error procesando mensaje de WhatsApp de Orbit', err);
    if (pendiente) {
      await enviarWhatsApp(pendiente.desde, 'Tuve un problema para procesar tu mensaje. Intenta de nuevo en un momento.', pendiente.token, pendiente.phoneId)
        .catch((errAviso) => logger.error('No se pudo avisar del error a quien escribió por WhatsApp', errAviso));
    }
  }
}

async function enviarWhatsApp(paraNumero, texto, accessToken, phoneNumberId) {
  // Meta rechaza un texto vacío y no admite más de 4096 caracteres: si no queda contenido se avisa en su lugar.
  const cuerpo = recortar(String(texto ?? '').trim() || 'No obtuve una respuesta clara. Intenta reformular la pregunta.', LIMITES.TEXTO);
  const respuesta = await fetch(`https://graph.facebook.com/v21.0/${phoneNumberId}/messages`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      to: paraNumero,
      type: 'text',
      text: { body: cuerpo },
    }),
  });
  if (!respuesta.ok) {
    const detalle = await respuesta.text().catch(() => '');
    logger.error(`Error enviando WhatsApp: ${respuesta.status} ${detalle.slice(0, 300)}`);
    // Se lanza para que quien llame sepa que la persona no recibió la respuesta (el webhook le avisa del error).
    throw new Error(`Meta rechazó el mensaje de texto (${respuesta.status})`);
  }
}

/**
 * Envía un mensaje interactivo (p. ej. una lista). Si Meta lo rechaza o la red falla, manda el texto de respaldo: la
 * persona nunca se queda sin respuesta.
 */
async function enviarWhatsAppInteractivo(paraNumero, interactivo, textoRespaldo, accessToken, phoneNumberId) {
  let respuesta = null;
  try {
    respuesta = await fetch(`https://graph.facebook.com/v21.0/${phoneNumberId}/messages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify({ messaging_product: 'whatsapp', to: paraNumero, type: 'interactive', interactive: interactivo }),
    });
  } catch (err) {
    logger.error('Error de red enviando mensaje interactivo de WhatsApp (se envía en texto)', err);
  }
  if (respuesta && respuesta.ok) return;
  if (respuesta) {
    const cuerpo = await respuesta.text().catch(() => '');
    logger.error(`Error enviando mensaje interactivo de WhatsApp (se envía en texto): ${respuesta.status} ${cuerpo.slice(0, 300)}`);
  }
  await enviarWhatsApp(paraNumero, textoRespaldo, accessToken, phoneNumberId);
}

/**
 * Mensaje con dos botones de respuesta rápida (Confirmar / Cancelar): WhatsApp permite hasta 3 botones, de hasta 20
 * caracteres cada uno, y un cuerpo de 1024. El id lleva el mensaje de la propuesta; al tocarlo, Meta lo devuelve como
 * `button_reply` (ver el webhook). Si los botones no se pueden enviar, la propuesta se avisa en texto para que la persona
 * no espere una confirmación que no va a llegar.
 */
async function enviarWhatsAppBotones(paraNumero, texto, mensajeId, peligrosa, accessToken, phoneNumberId, etiquetaOk) {
  const cuerpo = recortar(texto, LIMITES.CUERPO_INTERACTIVO);
  const tituloOk = recortar(etiquetaOk || (peligrosa ? 'Sí, eliminar' : 'Confirmar'), LIMITES.BOTON_RESPUESTA);
  let respuesta = null;
  try {
    respuesta = await fetch(`https://graph.facebook.com/v21.0/${phoneNumberId}/messages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: paraNumero,
        type: 'interactive',
        interactive: {
          type: 'button',
          body: { text: cuerpo },
          action: {
            buttons: [
              { type: 'reply', reply: { id: `acc_ok_${mensajeId}`, title: tituloOk } },
              { type: 'reply', reply: { id: `acc_no_${mensajeId}`, title: 'Cancelar' } },
            ],
          },
        },
      }),
    });
  } catch (err) {
    logger.error('Error de red enviando botones de WhatsApp', err);
  }
  if (respuesta && respuesta.ok) return;
  if (respuesta) {
    const detalle = await respuesta.text().catch(() => '');
    logger.error(`Error enviando botones de WhatsApp: ${respuesta.status} ${detalle.slice(0, 300)}`);
  }
  // El respaldo lleva la propuesta completa (hasta el límite del texto), no la versión recortada para el botón.
  const aviso = '\n\nNo pude mostrar los botones para confirmar. Vuelve a pedir la acción para intentarlo de nuevo.';
  await enviarWhatsApp(paraNumero, `${recortar(texto, LIMITES.TEXTO - aviso.length)}${aviso}`, accessToken, phoneNumberId);
}

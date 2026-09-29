// Alertas Tech Leap (§5.9 y §10 de la especificación funcional del módulo): tarea próxima a
// vencer/vencida, fecha de inicio de facturación próxima (Staffing), oportunidades/vacantes
// sin movimiento reciente, entrevistas/pruebas de hoy o mañana y documentos pendientes
// (en revisión, pendientes de firma, vinculaciones esperando documentos). Corre programada (aunque nadie tenga el CRM abierto — exactamente
// lo que pide la especificación) como respaldo del efecto equivalente en el cliente
// (NotificationContext.tsx), que sigue corriendo también para dar feedback inmediato mientras
// alguien navega la app. AMBOS usan el mismo esquema de id determinístico
// (`tl_<tipo>_<entidadId>_<fecha>`) para que, sin importar cuál corra primero, el otro no
// duplique la notificación — ver la nota en NotificationContext.tsx.
//
// Si cambia la lógica de un lado, debe cambiar en el otro — no hay una sola fuente de verdad
// compartida entre frontend (TypeScript, bundle de Vite) y esta Cloud Function (Node/CommonJS,
// deploy independiente), así que se documentan los dos puntos de espejo explícitamente.

const { onSchedule } = require('firebase-functions/v2/scheduler');
const { onCall, HttpsError } = require('firebase-functions/v2/https');
const { onRequest } = require('firebase-functions/v2/https');
const { defineSecret } = require('firebase-functions/params');
const logger = require('firebase-functions/logger');
const crypto = require('crypto');
const admin = require('firebase-admin');
const { responderPregunta } = require('./techLeapAssistant');
const { ejecutarAccion, MINUTOS_VIGENCIA_PROPUESTA } = require('./techLeapAcciones');

admin.initializeApp();
const db = admin.firestore();

const MS_POR_DIA = 24 * 60 * 60 * 1000;
const DIAS_ALERTA_TAREA_TECH_LEAP = 2;
const DIAS_ALERTA_INICIO_VINCULACION = 5;
const DIAS_SIN_MOVIMIENTO_TECH_LEAP = 7;

// Espejo de alertasTechLeapData.ts (frontend/src/features/tech-leap/data) — entrevistas y
// documentos pendientes. Mismos umbrales, mensajes e ids que el cliente.
const DIAS_ALERTA_ENTREVISTA = 1;
const DIAS_ALERTA_DOCUMENTO_PENDIENTE = 3;
const ESTADOS_POSTULACION_CON_AGENDA = new Set(['En entrevista', 'En prueba técnica']);
const ESTADOS_VINCULACION_ESPERANDO_DOCUMENTOS = new Set(['Pendiente de documentos', 'Pendiente de acuerdo o contrato']);
const AREA_APROBADORA_POR_TIPO = {
  Cotización: 'Comercial',
  'Propuesta comercial': 'Comercial',
  'Acuerdo comercial': 'Administrativa/Jurídica',
  Contrato: 'Administrativa/Jurídica',
  'Formato de vinculación': 'Administrativa/Jurídica',
  Otro: 'Líderes',
};

const ETAPAS_OPORTUNIDAD_ACTIVAS = new Set([
  'Identificada', 'Requerimiento levantado', 'En gestión', 'Perfiles enviados', 'En entrevistas', 'En negociación',
]);
const ESTADOS_VACANTE_ACTIVOS = new Set([
  'Abierta', 'En búsqueda de perfiles', 'Perfiles presentados', 'En evaluación por la empresa',
]);

function inicioDelDia(fecha) {
  const d = new Date(fecha);
  d.setHours(0, 0, 0, 0);
  return d;
}

function isoDate(fecha) {
  return inicioDelDia(fecha).toISOString().slice(0, 10);
}

/** `createdAt`/`updatedAt` llegan como `Timestamp` del Admin SDK (no como string ni Date) — a
 * diferencia del cliente, donde `convertFirestoreData()` en firebaseService.ts ya los convierte
 * a JS Date antes de que el resto del código los toque. `new Date(Timestamp)` no falla al
 * crearse, pero produce un Invalid Date silencioso que revienta más tarde en `.toISOString()`
 * (encontrado en vivo: "Invalid time value" al desplegar). */
function comoFecha(valor) {
  if (valor && typeof valor.toDate === 'function') return valor.toDate();
  return new Date(valor);
}

function diasEntre(desde, hasta) {
  return Math.round((inicioDelDia(hasta).getTime() - inicioDelDia(desde).getTime()) / MS_POR_DIA);
}

/** Espejo de fechaSoloDiaALocal() en frontend/src/features/tech-leap/data/fechaUtils.ts —
 * evita el mismo bug de zona horaria (new Date("YYYY-MM-DD") se interpreta como medianoche
 * UTC) para campos de fecha-sin-hora como fechaVencimiento/fechaInicioFacturacion. */
function fechaSoloDiaALocal(fecha) {
  const [anio, mes, dia] = fecha.split('-').map(Number);
  return new Date(anio, (mes || 1) - 1, dia || 1);
}

function cuandoTexto(dias) {
  if (dias === 0) return 'hoy';
  if (dias === 1) return 'mañana';
  return `en ${dias} días`;
}

function formatearFecha(fecha) {
  return fecha.toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' });
}

function horaLegible(hora) {
  const [h, m] = hora.split(':').map(Number);
  if (Number.isNaN(h)) return hora;
  return `${h % 12 || 12}:${String(m || 0).padStart(2, '0')} ${h >= 12 ? 'p. m.' : 'a. m.'}`;
}

/** Espejo de marcaId() en alertasTechLeapData.ts: usa el valor guardado tal cual. */
function marcaId(valor) {
  return String(valor || 'inicial').replace(/[^0-9A-Za-z_-]/g, '');
}

/** Espejo de alertasEntrevistasTechLeap(). */
function alertasEntrevistas(postulaciones, responsablePorVacante, hoy) {
  const alertas = [];
  postulaciones.forEach((p) => {
    if (!ESTADOS_POSTULACION_CON_AGENDA.has(p.estado) || !p.fechaEntrevista) return;
    const dias = diasEntre(hoy, fechaSoloDiaALocal(p.fechaEntrevista));
    if (dias < 0 || dias > DIAS_ALERTA_ENTREVISTA) return;
    const esPrueba = p.estado === 'En prueba técnica';
    const hora = p.horaEntrevista ? ` a las ${horaLegible(p.horaEntrevista)}` : '';
    alertas.push({
      id: `tl_entrevista_${p.id}_${p.fechaEntrevista}_${esPrueba ? 'prueba' : 'entrevista'}`,
      tipo: 'tech_leap_entrevista_proxima',
      mensaje: `${esPrueba ? 'Prueba técnica' : 'Entrevista'} ${dias === 0 ? 'hoy' : 'mañana'}${hora}: ${p.candidatoNombre} · "${p.vacanteTitulo}" (${p.empresaNombre})`,
      visibilidad: (responsablePorVacante.get(p.vacanteId) || 'todos').toLowerCase(),
      accion: { label: 'Ver', tipo: 'ver', ruta: '/tech-leap/vacantes' },
    });
  });
  return alertas;
}

/** Espejo de alertasDocumentosTechLeap(). */
function alertasDocumentos(documentos, vinculaciones, aprobadores, hoy) {
  const alertas = [];
  const rutaDe = (doc) => (doc.entidadTipo === 'Vinculacion' ? '/tech-leap/vinculaciones' : '/tech-leap/oportunidades');
  const origenDe = (doc) => `${doc.entidadTipo === 'Vinculacion' ? 'Vinculación' : 'Oportunidad'} · ${doc.entidadNombre}`;

  documentos.forEach((doc) => {
    if (doc.estado === 'En revisión') {
      const funcion = AREA_APROBADORA_POR_TIPO[doc.tipo];
      const destinatarios = aprobadores.filter((a) => a.funcionTechLeap === funcion).map((a) => a.email.toLowerCase());
      const version = (doc.versiones && doc.versiones.length) || 1;
      (destinatarios.length > 0 ? destinatarios : ['todos']).forEach((visibilidad) => {
        alertas.push({
          id: `tl_doc_revision_${doc.id}_v${version}_${visibilidad}`,
          tipo: 'tech_leap_documento_pendiente',
          mensaje: `Documento por aprobar (${funcion}): ${doc.tipo} "${doc.nombre}" — ${origenDe(doc)}`,
          visibilidad,
          accion: { label: 'Ver', tipo: 'ver', ruta: rutaDe(doc) },
        });
      });
      return;
    }
    if (doc.estado === 'Pendiente de firma') {
      const referencia = doc.updatedAt ? new Date(doc.updatedAt) : comoFecha(doc.createdAt);
      if (Number.isNaN(referencia.getTime())) return;
      const dias = diasEntre(referencia, hoy);
      if (dias < DIAS_ALERTA_DOCUMENTO_PENDIENTE) return;
      alertas.push({
        id: `tl_doc_firma_${doc.id}_${marcaId(doc.updatedAt)}`,
        tipo: 'tech_leap_documento_pendiente',
        mensaje: `${doc.tipo} "${doc.nombre}" lleva ${dias} días pendiente de firma — ${origenDe(doc)}`,
        visibilidad: 'todos',
        accion: { label: 'Ver', tipo: 'ver', ruta: rutaDe(doc) },
      });
    }
  });

  vinculaciones.forEach((v) => {
    if (!ESTADOS_VINCULACION_ESPERANDO_DOCUMENTOS.has(v.estado)) return;
    const ultimo = v.historialEstados && v.historialEstados[0];
    const referencia = ultimo && ultimo.fecha ? new Date(ultimo.fecha) : comoFecha(v.createdAt);
    if (Number.isNaN(referencia.getTime())) return;
    const dias = diasEntre(referencia, hoy);
    if (dias < DIAS_ALERTA_DOCUMENTO_PENDIENTE) return;
    const falta = v.estado === 'Pendiente de documentos' ? 'documentos' : 'el acuerdo o contrato';
    alertas.push({
      id: `tl_vinc_docs_${v.id}_${marcaId(ultimo && ultimo.id)}`,
      tipo: 'tech_leap_documento_pendiente',
      mensaje: `La vinculación de ${v.candidatoNombre} con ${v.empresaNombre} lleva ${dias} días esperando ${falta}`,
      visibilidad: 'todos',
      accion: { label: 'Ver', tipo: 'ver', ruta: '/tech-leap/vinculaciones' },
    });
  });
  return alertas;
}

const DIAS_ALERTA_FACTURA_VENCIMIENTO = 3;
const DIAS_ALERTA_FIN_VINCULACION = 5;
const ESTADOS_VINCULACION_EN_CURSO = new Set(['Vinculado', 'En seguimiento']);

// Espejo de destinatarios()/correosDe()/marcaInstante() en alertasTechLeapData.ts.
function destinatarios(...correos) {
  const unicos = new Set(correos.filter((c) => c && String(c).trim() !== '').map((c) => String(c).trim().toLowerCase()));
  return unicos.size > 0 ? [...unicos] : ['todos'];
}

function correosDe(usuarios, funcion) {
  return usuarios.filter((u) => u.funcionTechLeap === funcion).map((u) => u.email);
}

function marcaInstante(valor) {
  const d = comoFecha(valor);
  return Number.isNaN(d.getTime()) ? 'inicial' : marcaId(d.toISOString());
}

function cuandoDias(dias) {
  return dias === 0 ? 'hoy' : dias === 1 ? 'mañana' : `en ${dias} días`;
}

/** Espejo de alertasSinMovimientoTechLeap(): al responsable Y a los líderes. */
function alertasSinMovimiento(oportunidades, vacantes, postulaciones, usuarios, hoy) {
  const lideres = correosDe(usuarios, 'Líderes');
  const responsablePorVacante = new Map(vacantes.map((v) => [v.id, v.responsable]));
  const alertas = [];

  oportunidades.forEach((op) => {
    if (!ETAPAS_OPORTUNIDAD_ACTIVAS.has(op.etapa)) return;
    const referencia = op.updatedAt || op.createdAt;
    const dias = diasEntre(comoFecha(referencia), hoy);
    if (dias < DIAS_SIN_MOVIMIENTO_TECH_LEAP) return;
    destinatarios(op.responsable, ...lideres).forEach((dest) => alertas.push({
      id: `tl_op_sin_mov_${op.id}_${marcaInstante(referencia)}_${marcaId(dest)}`,
      tipo: 'tech_leap_proceso_sin_movimiento',
      mensaje: `La oportunidad "${op.nombre}" (${op.empresaNombre}) lleva ${dias} días sin movimiento en "${op.etapa}"`,
      visibilidad: dest,
      accion: { label: 'Ver', tipo: 'ver', ruta: '/tech-leap/oportunidades' },
    }));
  });

  vacantes.forEach((v) => {
    if (!ESTADOS_VACANTE_ACTIVOS.has(v.estado)) return;
    const referencia = v.updatedAt || v.createdAt;
    const dias = diasEntre(comoFecha(referencia), hoy);
    if (dias < DIAS_SIN_MOVIMIENTO_TECH_LEAP) return;
    destinatarios(v.responsable, ...lideres).forEach((dest) => alertas.push({
      id: `tl_vac_sin_mov_${v.id}_${marcaInstante(referencia)}_${marcaId(dest)}`,
      tipo: 'tech_leap_proceso_sin_movimiento',
      mensaje: `La vacante "${v.titulo}" (${v.empresaNombre}) lleva ${dias} días sin movimiento en "${v.estado}"`,
      visibilidad: dest,
      accion: { label: 'Ver', tipo: 'ver', ruta: '/tech-leap/vacantes' },
    }));
  });

  postulaciones.forEach((p) => {
    if (p.estado !== 'Presentado a empresa') return;
    const referencia = p.updatedAt || p.fechaPostulacion;
    const dias = diasEntre(comoFecha(referencia), hoy);
    if (dias < DIAS_SIN_MOVIMIENTO_TECH_LEAP) return;
    destinatarios(responsablePorVacante.get(p.vacanteId), ...lideres).forEach((dest) => alertas.push({
      id: `tl_post_sin_resp_${p.id}_${marcaInstante(referencia)}_${marcaId(dest)}`,
      tipo: 'tech_leap_proceso_sin_movimiento',
      mensaje: `${p.empresaNombre} lleva ${dias} días sin responder por ${p.candidatoNombre} ("${p.vacanteTitulo}")`,
      visibilidad: dest,
      accion: { label: 'Ver', tipo: 'ver', ruta: '/tech-leap/vacantes' },
    }));
  });

  return alertas;
}

/** Espejo de alertasFacturasTechLeap(). */
function alertasFacturas(facturas, vinculaciones, oportunidades, usuarios, hoy) {
  const financieros = correosDe(usuarios, 'Financiera');
  const alertas = [];
  facturas.forEach((f) => {
    if (f.estado === 'Pagado' || !f.fechaVencimiento) return;
    const dias = diasEntre(hoy, fechaSoloDiaALocal(f.fechaVencimiento));
    if (dias > DIAS_ALERTA_FACTURA_VENCIMIENTO) return;
    const vinculacion = vinculaciones.find((v) => v.id === f.vinculacionId);
    const oportunidad = oportunidades.find((o) => vinculacion && o.id === vinculacion.oportunidadId);
    const vencida = dias < 0;
    destinatarios(...financieros, oportunidad && oportunidad.responsable).forEach((dest) => alertas.push({
      id: `tl_factura_${vencida ? 'vencida' : 'proxima'}_${f.id}_${f.fechaVencimiento}_${marcaId(dest)}`,
      tipo: 'tech_leap_factura_proxima',
      mensaje: vencida
        ? `La factura de ${f.candidatoNombre} con ${f.empresaNombre} está vencida (venció hace ${-dias} ${-dias === 1 ? 'día' : 'días'}) y sigue sin pagarse`
        : `La factura de ${f.candidatoNombre} con ${f.empresaNombre} vence ${cuandoDias(dias)}`,
      visibilidad: dest,
      accion: { label: 'Ver', tipo: 'ver', ruta: '/tech-leap/vinculaciones' },
    }));
  });
  return alertas;
}

/** Espejo de alertasFinVinculacionTechLeap(). */
function alertasFinVinculacion(vinculaciones, oportunidades, usuarios, hoy) {
  const fijos = [...correosDe(usuarios, 'Líderes'), ...correosDe(usuarios, 'Administrativa/Jurídica')];
  const alertas = [];
  vinculaciones.forEach((v) => {
    if (!v.fechaFin || !ESTADOS_VINCULACION_EN_CURSO.has(v.estado)) return;
    const dias = diasEntre(hoy, fechaSoloDiaALocal(v.fechaFin));
    if (dias < 0 || dias > DIAS_ALERTA_FIN_VINCULACION) return;
    const oportunidad = oportunidades.find((o) => o.id === v.oportunidadId);
    destinatarios(oportunidad && oportunidad.responsable, ...fijos).forEach((dest) => alertas.push({
      id: `tl_vinc_fin_${v.id}_${v.fechaFin}_${marcaId(dest)}`,
      tipo: 'tech_leap_vinculacion_fin_proximo',
      mensaje: `La vinculación de ${v.candidatoNombre} con ${v.empresaNombre} termina ${cuandoDias(dias)}`,
      visibilidad: dest,
      accion: { label: 'Ver', tipo: 'ver', ruta: '/tech-leap/vinculaciones' },
    }));
  });
  return alertas;
}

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
  await ref.set({ ...data, leidoPor: [], createdAt: admin.firestore.Timestamp.now() });
}

exports.alertasTechLeap = onSchedule('every day 07:00', async () => {
  const hoy = new Date();

  const tareasSnap = await db.collection('tech_leap_tareas').get();
  await Promise.all(tareasSnap.docs.map(async (doc) => {
    const tarea = doc.data();
    if (tarea.estado === 'Completada' || !tarea.fechaVencimiento || !tarea.responsable) return;
    const vencimiento = fechaSoloDiaALocal(tarea.fechaVencimiento);
    const dias = diasEntre(hoy, vencimiento);
    const origen = tarea.entidadNombre ? ` (${tarea.entidadTipo} · ${tarea.entidadNombre})` : '';

    if (dias < 0) {
      await crearNotificacionSiNoExiste(`tl_tarea_vencida_${doc.id}`, {
        tipo: 'tech_leap_tarea_vencida',
        mensaje: `Tarea vencida: ${tarea.titulo}${origen}`,
        visibilidad: tarea.responsable.toLowerCase(),
        creadoPor: 'sistema',
      });
    } else if (dias <= DIAS_ALERTA_TAREA_TECH_LEAP) {
      await crearNotificacionSiNoExiste(`tl_tarea_proxima_${doc.id}_${isoDate(vencimiento)}`, {
        tipo: 'tech_leap_tarea_proxima',
        mensaje: `Tarea próxima a vencer ${cuandoTexto(dias)}: ${tarea.titulo}${origen}`,
        visibilidad: tarea.responsable.toLowerCase(),
        creadoPor: 'sistema',
      });
    }
  }));

  const vinculacionesSnap = await db.collection('tech_leap_vinculaciones').get();
  await Promise.all(vinculacionesSnap.docs.map(async (doc) => {
    const vinculacion = doc.data();
    if (!vinculacion.fechaInicioFacturacion) return;
    const fechaInicio = fechaSoloDiaALocal(vinculacion.fechaInicioFacturacion);
    const dias = diasEntre(hoy, fechaInicio);
    if (dias < 0 || dias > DIAS_ALERTA_INICIO_VINCULACION) return;

    await crearNotificacionSiNoExiste(`tl_vinc_inicio_${doc.id}_${isoDate(fechaInicio)}`, {
      tipo: 'tech_leap_vinculacion_inicio_proximo',
      mensaje: `Inicia ${cuandoTexto(dias)} la vinculación de ${vinculacion.candidatoNombre} con ${vinculacion.empresaNombre} (${formatearFecha(fechaInicio)})`,
      visibilidad: 'todos',
      creadoPor: 'sistema',
      accion: { label: 'Ver', tipo: 'ver', ruta: '/tech-leap/vinculaciones' },
    });
  }));

  // Oportunidades y vacantes se cargan aquí; sus avisos de "sin movimiento" se generan más abajo,
  // junto al resto, para poder dirigirlos al responsable y a los líderes.
  const oportunidadesSnap = await db.collection('tech_leap_oportunidades').get();
  const vacantesSnap = await db.collection('tech_leap_vacantes').get();

  // Entrevistas/pruebas de hoy o mañana y documentos pendientes.
  const [facturasSnap, postulacionesSnap, documentosSnap, aprobadoresSnap] = await Promise.all([
    db.collection('tech_leap_facturas').get(),
    db.collection('tech_leap_postulaciones').get(),
    db.collection('tech_leap_documentos_formalizacion').where('estado', 'in', ['En revisión', 'Pendiente de firma']).get(),
    db.collection('allowed_users').where('roles', 'array-contains', 'tech-leap').get(),
  ]);
  const responsablePorVacante = new Map(vacantesSnap.docs.map((d) => [d.id, d.data().responsable]));
  const aprobadores = aprobadoresSnap.docs
    .map((d) => ({ email: d.data().email || d.id, funcionTechLeap: d.data().funcionTechLeap }))
    .filter((a) => a.funcionTechLeap);
  const conId = (snap) => snap.docs.map((d) => ({ id: d.id, ...d.data() }));

  const alertas = [
    ...alertasEntrevistas(conId(postulacionesSnap), responsablePorVacante, hoy),
    ...alertasDocumentos(conId(documentosSnap), conId(vinculacionesSnap), aprobadores, hoy),
    ...alertasSinMovimiento(conId(oportunidadesSnap), conId(vacantesSnap), conId(postulacionesSnap), aprobadores, hoy),
    ...alertasFacturas(conId(facturasSnap), conId(vinculacionesSnap), conId(oportunidadesSnap), aprobadores, hoy),
    ...alertasFinVinculacion(conId(vinculacionesSnap), conId(oportunidadesSnap), aprobadores, hoy),
  ];
  await Promise.all(alertas.map(({ id, ...alerta }) => crearNotificacionSiNoExiste(id, { ...alerta, creadoPor: 'sistema' })));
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
  const mensajes = snap.docs.map((d) => d.data()).sort((a, b) => comoFecha(a.createdAt) - comoFecha(b.createdAt));
  return mensajes.slice(-CHATBOT_MAX_HISTORIAL).map((m) => ({ rol: m.rol, texto: m.texto }));
}

async function guardarMensaje({ sesionId, canal, usuarioEmail, rol, texto, accion }) {
  const ref = await db.collection(CHATBOT_COLLECTION).add({
    sesionId, canal, usuarioEmail, rol, texto, createdAt: admin.firestore.Timestamp.now(),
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
    if (!firma || !crypto.timingSafeEqual(Buffer.from(firma), Buffer.from(esperada))) {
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

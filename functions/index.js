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
const admin = require('firebase-admin');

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

  const oportunidadesSnap = await db.collection('tech_leap_oportunidades').get();
  await Promise.all(oportunidadesSnap.docs.map(async (doc) => {
    const op = doc.data();
    if (!ETAPAS_OPORTUNIDAD_ACTIVAS.has(op.etapa)) return;
    const referencia = comoFecha(op.updatedAt || op.createdAt);
    const dias = diasEntre(referencia, hoy);
    if (dias < DIAS_SIN_MOVIMIENTO_TECH_LEAP) return;

    await crearNotificacionSiNoExiste(`tl_op_sin_mov_${doc.id}_${isoDate(referencia)}`, {
      tipo: 'tech_leap_proceso_sin_movimiento',
      mensaje: `La oportunidad "${op.nombre}" (${op.empresaNombre}) lleva ${dias} días sin movimiento en "${op.etapa}"`,
      visibilidad: 'todos',
      creadoPor: 'sistema',
      accion: { label: 'Ver', tipo: 'ver', ruta: '/tech-leap/oportunidades' },
    });
  }));

  const vacantesSnap = await db.collection('tech_leap_vacantes').get();
  await Promise.all(vacantesSnap.docs.map(async (doc) => {
    const vac = doc.data();
    if (!ESTADOS_VACANTE_ACTIVOS.has(vac.estado)) return;
    const referencia = comoFecha(vac.updatedAt || vac.createdAt);
    const dias = diasEntre(referencia, hoy);
    if (dias < DIAS_SIN_MOVIMIENTO_TECH_LEAP) return;

    await crearNotificacionSiNoExiste(`tl_vac_sin_mov_${doc.id}_${isoDate(referencia)}`, {
      tipo: 'tech_leap_proceso_sin_movimiento',
      mensaje: `La vacante "${vac.titulo}" (${vac.empresaNombre}) lleva ${dias} días sin movimiento en "${vac.estado}"`,
      visibilidad: 'todos',
      creadoPor: 'sistema',
      accion: { label: 'Ver', tipo: 'ver', ruta: '/tech-leap/vacantes' },
    });
  }));

  // Entrevistas/pruebas de hoy o mañana y documentos pendientes.
  const [postulacionesSnap, documentosSnap, aprobadoresSnap] = await Promise.all([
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
  ];
  await Promise.all(alertas.map(({ id, ...alerta }) => crearNotificacionSiNoExiste(id, { ...alerta, creadoPor: 'sistema' })));
});

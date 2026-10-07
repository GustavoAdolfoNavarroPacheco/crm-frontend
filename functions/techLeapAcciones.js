// Acciones que el asistente de Tech Leap puede PROPONER y, solo tras la confirmación explícita de
// la persona (botón "Confirmar" en la web o botón de WhatsApp), EJECUTAR.
//
// Dos fases separadas a propósito:
//   1) `prepararAccion` — valida permisos y datos y devuelve la propuesta (texto legible + los
//      parámetros exactos). NO escribe nada. Es lo que el modelo puede llamar.
//   2) `ejecutarAccion` — hace la escritura real. Solo la invoca la Cloud Function de
//      confirmación, con la propuesta leída de Firestore (nunca lo que diga el modelo o el
//      cliente en ese momento) y volviendo a comprobar permisos y estado actual.
//
// Como usan Admin SDK (ignora firestore.rules), cada restricción se aplica aquí de forma explícita,
// con las reglas compartidas (permisos y requisitos). Espejo de las funciones de escritura de los stores del
// frontend (features/tech-leap/data/*Store.ts) — mismos campos, mismo historial, mismas tareas
// automáticas y mismas notificaciones. Si cambia alguno de esos stores, cambia aquí también.

const { getFirestore, Timestamp, FieldValue } = require('firebase-admin/firestore');
const { getStorage } = require('firebase-admin/storage');

const MINUTOS_VIGENCIA_PROPUESTA = 30;
const DIAS_PLAZO_TAREA_AUTOMATICA = 2;

const ETAPAS_OPORTUNIDAD = [
  'Identificada', 'Requerimiento levantado', 'En gestión', 'Perfiles enviados', 'En entrevistas',
  'En negociación', 'Ganada', 'Perdida', 'Pausada',
];
const ESTADOS_VACANTE = [
  'Abierta', 'En búsqueda de perfiles', 'Perfiles presentados', 'En evaluación por la empresa', 'Cubierta', 'Pausada', 'Cerrada',
];
const ESTADOS_POSTULACION = [
  'Identificado', 'Preseleccionado', 'Validado', 'Presentado a empresa', 'En entrevista', 'En prueba técnica',
  'Seleccionado', 'Vinculado', 'No seleccionado', 'Retirado',
];
const ESTADOS_POSTULACION_CON_AGENDA = ['En entrevista', 'En prueba técnica'];
// "Listo para vinculación" y "Vinculado" quedan fuera: exigen crear el Cliente de la empresa y
// validar las condiciones de facturación (genera además la factura) desde el diálogo del CRM.
const ESTADOS_VINCULACION_PERMITIDOS = [
  'Pendiente de documentos', 'En validación', 'Pendiente de acuerdo o contrato', 'En seguimiento', 'Finalizado',
];
const ESTADOS_TAREA = ['Pendiente', 'En progreso', 'Completada'];
const PRIORIDADES_TAREA = ['Baja', 'Media', 'Alta', 'Urgente'];

// Espejo de CHECKLIST_DEFAULT_ETAPAS_TECH_LEAP (oportunidadesData.ts): tareas que se crean solas
// al llegar una oportunidad a cada etapa.
const TAREAS_POR_ETAPA = {
  Identificada: ['Investigar la necesidad de talento de la empresa', 'Identificar interlocutor clave (RRHH / líder técnico)'],
  'Requerimiento levantado': [
    'Registrar perfil requerido, conocimientos técnicos y experiencia',
    'Definir modalidad de vinculación (SENA / Talent Pool / Staffing)',
    'Confirmar presupuesto y fecha esperada de inicio',
  ],
  'En gestión': ['Buscar y validar candidatos con el equipo de Talento', 'Preseleccionar perfiles que cumplan el requerimiento'],
  'Perfiles enviados': ['Presentar los perfiles preseleccionados a la empresa'],
  'En entrevistas': ['Coordinar entrevistas y pruebas técnicas', 'Dar seguimiento a los resultados de cada etapa'],
  'En negociación': ['Confirmar el candidato seleccionado y las condiciones finales', 'Validar la modalidad final de vinculación'],
  Ganada: ['Registrar la(s) vacante(s) formales', 'Iniciar el proceso de formalización'],
};

const db = () => getFirestore();
const ahoraTs = () => Timestamp.now();
const ahoraIso = () => new Date().toISOString();

// Permisos y requisitos: FUENTE ÚNICA compartida con la web (src/features/tech-leap/reglas,
// empaquetada en ./reglasTechLeap.generado.js). Admin SDK ignora firestore.rules, así que el
// asistente las aplica aquí de forma explícita con ese mismo código. Sin función, solo lectura.
const reglas = require('./reglasTechLeap.generado');

const puedeEscribir = (area, permisos) => reglas.puedeEscribirTechLeap(area, permisos.roles, permisos.funcion);
const puedeOmitirRequisitos = (permisos) => reglas.puedeOmitirRequisitosTechLeap(permisos.roles, permisos.funcion);
const puedeEliminar = (permisos) => reglas.puedeEliminarTechLeap(permisos.roles, permisos.funcion);
const faltantesOportunidad = reglas.requisitosOportunidad;
const faltantesPostulacion = reglas.requisitosPostulacion;
const faltantesVinculacion = reglas.requisitosVinculacion;
const faltantesVacante = reglas.requisitosVacante;
const motivoConExcepcion = reglas.motivoConExcepcion;

/** Texto de error si la persona no puede escribir en ese área; null si puede. */
function errorEscritura(area, nombreArea, permisos) {
  if (puedeEscribir(area, permisos)) return null;
  return permisos.funcion
    ? `La función ${permisos.funcion} no puede modificar ${nombreArea} (solo ${reglas.FUNCIONES_ESCRITURA_TECH_LEAP[area].join(', ')}).`
    : `Tu usuario no tiene una función asignada en Tech Leap, así que solo puede consultar ${nombreArea}.`;
}

/** Con faltantes: quien no es Líder recibe un error; un Líder recibe una propuesta «con excepción». */
function resolverRequisitos(faltantes, permisos) {
  if (faltantes.length === 0) return {};
  if (!puedeOmitirRequisitos(permisos)) {
    return { error: `No se puede avanzar: falta ${faltantes.join('; ')}. Solo un Líder puede avanzar como excepción.` };
  }
  return { omitir: true, nota: ` OJO: no cumple los requisitos (falta ${faltantes.join('; ')}); avanzará como excepción de Líderes y quedará en el historial.` };
}

const ERROR_ELIMINAR = 'Quien pregunta no tiene permiso para eliminar: solo la función Líderes (o acceso total) puede hacerlo.';
const esFecha = (v) => /^\d{4}-\d{2}-\d{2}$/.test(String(v || ''));
const esHora = (v) => /^([01]\d|2[0-3]):[0-5]\d$/.test(String(v || ''));

/** Firestore rechaza `undefined`: se quitan las claves sin valor antes de escribir. */
function limpiar(obj) {
  return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined));
}

function fechaEnDias(dias) {
  const f = new Date();
  f.setDate(f.getDate() + dias);
  return `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, '0')}-${String(f.getDate()).padStart(2, '0')}`;
}

async function obtener(coleccion, id, etiqueta) {
  const snap = await db().collection(coleccion).doc(String(id || '_')).get();
  if (!snap.exists) return { error: `No existe ${etiqueta} con ese id.` };
  return { snap, data: snap.data() };
}

/** Fase 1: valida y arma la propuesta. No escribe nada. */
async function prepararAccion(p, permisos) {
  const { tipo } = p;
  // `limpiar`: Firestore rechaza `undefined` en el documento del mensaje que guarda la propuesta.
  const propuesta = (base) => ({ ok: true, accion: limpiar({ estado: 'pendiente', creadaEn: Date.now(), tipo, ...base }) });
  const motivoOk = p.motivo && String(p.motivo).trim().length >= 3;

  if (tipo === 'eliminar_candidato') {
    if (!puedeEliminar(permisos)) return { error: ERROR_ELIMINAR };
    const r = await obtener('tech_leap_candidatos', p.id, 'un candidato'); if (r.error) return r;
    const posts = await db().collection('tech_leap_postulaciones').where('candidatoId', '==', r.snap.id).get();
    const vincs = await db().collection('tech_leap_vinculaciones').where('candidatoId', '==', r.snap.id).get();
    const nota = vincs.size > 0 ? ` Ojo: tiene ${vincs.size} vinculación(es) que NO se borran.` : '';
    return propuesta({
      id: r.snap.id, peligrosa: true,
      resumen: `Eliminar al candidato ${r.data.nombreCompleto} (doc. ${r.data.documento}) y sus ${posts.size} postulación(es).${nota}`,
      exito: `Listo, eliminé al candidato ${r.data.nombreCompleto} y sus postulaciones.`,
    });
  }

  if (tipo === 'eliminar_oportunidad') {
    if (!puedeEliminar(permisos)) return { error: ERROR_ELIMINAR };
    const r = await obtener('tech_leap_oportunidades', p.id, 'una oportunidad'); if (r.error) return r;
    const vacs = await db().collection('tech_leap_vacantes').where('oportunidadId', '==', r.snap.id).get();
    const nota = vacs.size > 0 ? ` Ojo: tiene ${vacs.size} vacante(s) asociada(s) que NO se borran.` : '';
    return propuesta({
      id: r.snap.id, peligrosa: true,
      resumen: `Eliminar la oportunidad "${r.data.nombre}" (${r.data.empresaNombre}).${nota}`,
      exito: `Listo, eliminé la oportunidad "${r.data.nombre}".`,
    });
  }

  if (tipo === 'eliminar_vacante') {
    if (!puedeEliminar(permisos)) return { error: ERROR_ELIMINAR };
    const r = await obtener('tech_leap_vacantes', p.id, 'una vacante'); if (r.error) return r;
    const posts = await db().collection('tech_leap_postulaciones').where('vacanteId', '==', r.snap.id).get();
    const nota = posts.size > 0 ? ` Ojo: tiene ${posts.size} postulación(es) que NO se borran.` : '';
    return propuesta({
      id: r.snap.id, peligrosa: true,
      resumen: `Eliminar la vacante "${r.data.titulo}" (${r.data.empresaNombre}).${nota}`,
      exito: `Listo, eliminé la vacante "${r.data.titulo}".`,
    });
  }

  if (tipo === 'eliminar_vinculacion') {
    if (!puedeEliminar(permisos)) return { error: ERROR_ELIMINAR };
    const r = await obtener('tech_leap_vinculaciones', p.id, 'una vinculación'); if (r.error) return r;
    return propuesta({
      id: r.snap.id, peligrosa: true,
      resumen: `Eliminar la vinculación de ${r.data.candidatoNombre} con ${r.data.empresaNombre} (${r.data.vacanteTitulo}). Sus facturas no se borran.`,
      exito: `Listo, eliminé la vinculación de ${r.data.candidatoNombre} con ${r.data.empresaNombre}.`,
    });
  }

  if (tipo === 'cambiar_etapa_oportunidad') {
    const errPermiso = errorEscritura('oportunidades', 'las oportunidades', permisos); if (errPermiso) return { error: errPermiso };
    if (!ETAPAS_OPORTUNIDAD.includes(p.estado_nuevo)) return { error: `Etapa inválida. Opciones: ${ETAPAS_OPORTUNIDAD.join(', ')}.` };
    if (!motivoOk) return { error: 'Falta el motivo del cambio (es obligatorio). Pídeselo al usuario antes de continuar.' };
    const r = await obtener('tech_leap_oportunidades', p.id, 'una oportunidad'); if (r.error) return r;
    if (r.data.etapa === p.estado_nuevo) return { error: `La oportunidad ya está en "${p.estado_nuevo}".` };
    const req = resolverRequisitos(faltantesOportunidad(r.data, p.estado_nuevo), permisos); if (req.error) return req;
    return propuesta({
      id: r.snap.id, peligrosa: false, nuevo: p.estado_nuevo, anterior: r.data.etapa, motivo: String(p.motivo).trim(), omitir: req.omitir,
      resumen: `Mover la oportunidad "${r.data.nombre}" (${r.data.empresaNombre}) de "${r.data.etapa}" a "${p.estado_nuevo}". Motivo: ${String(p.motivo).trim()}${req.nota || ''}`,
      exito: `Listo, moví "${r.data.nombre}" a "${p.estado_nuevo}".`,
    });
  }

  if (tipo === 'cambiar_estado_vacante') {
    const errPermiso = errorEscritura('vacantes', 'las vacantes', permisos); if (errPermiso) return { error: errPermiso };
    if (!ESTADOS_VACANTE.includes(p.estado_nuevo)) return { error: `Estado inválido. Opciones: ${ESTADOS_VACANTE.join(', ')}.` };
    if (!motivoOk) return { error: 'Falta el motivo del cambio (es obligatorio). Pídeselo al usuario antes de continuar.' };
    const r = await obtener('tech_leap_vacantes', p.id, 'una vacante'); if (r.error) return r;
    if (r.data.estado === p.estado_nuevo) return { error: `La vacante ya está en "${p.estado_nuevo}".` };
    const postsVacante = p.estado_nuevo === 'Cubierta' ? (await db().collection('tech_leap_postulaciones').where('vacanteId', '==', r.snap.id).get()).docs.map((d) => d.data()) : [];
    const req = resolverRequisitos(faltantesVacante(p.estado_nuevo, postsVacante), permisos); if (req.error) return req;
    return propuesta({
      id: r.snap.id, peligrosa: false, nuevo: p.estado_nuevo, anterior: r.data.estado, motivo: String(p.motivo).trim(), omitir: req.omitir,
      resumen: `Cambiar la vacante "${r.data.titulo}" (${r.data.empresaNombre}) de "${r.data.estado}" a "${p.estado_nuevo}". Motivo: ${String(p.motivo).trim()}${req.nota || ''}`,
      exito: `Listo, la vacante "${r.data.titulo}" ahora está en "${p.estado_nuevo}".`,
    });
  }

  if (tipo === 'cambiar_estado_postulacion') {
    const errPermiso = errorEscritura('postulaciones', 'las postulaciones de candidatos', permisos); if (errPermiso) return { error: errPermiso };
    if (!ESTADOS_POSTULACION.includes(p.estado_nuevo)) return { error: `Estado inválido. Opciones: ${ESTADOS_POSTULACION.join(', ')}.` };
    if (!motivoOk) return { error: 'Falta el motivo del cambio (es obligatorio). Pídeselo al usuario antes de continuar.' };
    const conAgenda = ESTADOS_POSTULACION_CON_AGENDA.includes(p.estado_nuevo);
    if (conAgenda && !esFecha(p.fecha)) return { error: `Para "${p.estado_nuevo}" falta la fecha (YYYY-MM-DD) y, si la hay, la hora (HH:mm). Pídelas al usuario.` };
    if (p.hora && !esHora(p.hora)) return { error: 'La hora debe tener formato HH:mm (24 horas).' };
    const r = await obtener('tech_leap_postulaciones', p.id, 'una postulación'); if (r.error) return r;
    if (r.data.estado === p.estado_nuevo) return { error: `La postulación ya está en "${p.estado_nuevo}".` };
    const req = resolverRequisitos(faltantesPostulacion(r.data, p.estado_nuevo), permisos); if (req.error) return req;
    const agenda = conAgenda ? ` para el ${p.fecha}${p.hora ? ` a las ${p.hora}` : ''}` : '';
    return propuesta({
      id: r.snap.id, peligrosa: false, nuevo: p.estado_nuevo, anterior: r.data.estado, motivo: String(p.motivo).trim(), omitir: req.omitir,
      fecha: conAgenda ? p.fecha : undefined, hora: conAgenda ? (p.hora || null) : undefined,
      resumen: `Pasar a ${r.data.candidatoNombre} en "${r.data.vacanteTitulo}" (${r.data.empresaNombre}) de "${r.data.estado}" a "${p.estado_nuevo}"${agenda}. Motivo: ${String(p.motivo).trim()}${req.nota || ''}`,
      exito: `Listo, ${r.data.candidatoNombre} quedó en "${p.estado_nuevo}" para "${r.data.vacanteTitulo}".`,
    });
  }

  if (tipo === 'cambiar_estado_vinculacion') {
    const errPermiso = errorEscritura('vinculaciones', 'las vinculaciones', permisos); if (errPermiso) return { error: errPermiso };
    if (!ESTADOS_VINCULACION_PERMITIDOS.includes(p.estado_nuevo)) {
      return { error: `Desde el chat solo puedes usar: ${ESTADOS_VINCULACION_PERMITIDOS.join(', ')}. "Listo para vinculación" y "Vinculado" requieren crear el cliente y validar la facturación desde el CRM (Tech Leap > Vinculaciones).` };
    }
    if (!motivoOk) return { error: 'Falta el motivo del cambio (es obligatorio). Pídeselo al usuario antes de continuar.' };
    const r = await obtener('tech_leap_vinculaciones', p.id, 'una vinculación'); if (r.error) return r;
    if (r.data.estado === p.estado_nuevo) return { error: `La vinculación ya está en "${p.estado_nuevo}".` };
    // Desde el chat solo se usan estados que no piden documentos aprobados, pero se mantiene la
    // comprobación por si esa lista cambia (mismo criterio que la pantalla).
    const docsVinc = (await db().collection('tech_leap_documentos_formalizacion').where('entidadId', '==', r.snap.id).get()).docs.map((d) => d.data());
    const req = resolverRequisitos(faltantesVinculacion(r.data, p.estado_nuevo, docsVinc), permisos); if (req.error) return req;
    return propuesta({
      id: r.snap.id, peligrosa: false, nuevo: p.estado_nuevo, anterior: r.data.estado, motivo: String(p.motivo).trim(), omitir: req.omitir,
      resumen: `Cambiar la vinculación de ${r.data.candidatoNombre} con ${r.data.empresaNombre} de "${r.data.estado}" a "${p.estado_nuevo}". Motivo: ${String(p.motivo).trim()}${req.nota || ''}`,
      exito: `Listo, la vinculación de ${r.data.candidatoNombre} ahora está en "${p.estado_nuevo}".`,
    });
  }

  if (tipo === 'cambiar_estado_tarea') {
    if (!ESTADOS_TAREA.includes(p.estado_nuevo)) return { error: `Estado inválido. Opciones: ${ESTADOS_TAREA.join(', ')}.` };
    const r = await obtener('tech_leap_tareas', p.id, 'una tarea'); if (r.error) return r;
    if (r.data.estado === p.estado_nuevo) return { error: `La tarea ya está en "${p.estado_nuevo}".` };
    return propuesta({
      id: r.snap.id, peligrosa: false, nuevo: p.estado_nuevo, anterior: r.data.estado,
      resumen: `Marcar la tarea "${r.data.titulo}" como "${p.estado_nuevo}" (estaba en "${r.data.estado}").`,
      exito: `Listo, la tarea "${r.data.titulo}" quedó en "${p.estado_nuevo}".`,
    });
  }

  if (tipo === 'eliminar_tarea') {
    const r = await obtener('tech_leap_tareas', p.id, 'una tarea'); if (r.error) return r;
    return propuesta({
      id: r.snap.id, peligrosa: true,
      resumen: `Eliminar la tarea "${r.data.titulo}" (responsable: ${r.data.responsable}).`,
      exito: `Listo, eliminé la tarea "${r.data.titulo}".`,
    });
  }

  if (tipo === 'crear_tarea') {
    const titulo = String(p.titulo || '').trim();
    if (titulo.length < 3) return { error: 'Falta el título de la tarea.' };
    if (!esFecha(p.fecha_vencimiento)) return { error: 'Falta la fecha de vencimiento (YYYY-MM-DD). Pídesela al usuario o infiérela de "hoy/mañana".' };
    const prioridad = p.prioridad || 'Media';
    if (!PRIORIDADES_TAREA.includes(prioridad)) return { error: `Prioridad inválida. Opciones: ${PRIORIDADES_TAREA.join(', ')}.` };
    const responsable = String(p.responsable || permisos.email).toLowerCase();
    const usuario = await db().collection('allowed_users').doc(responsable).get();
    if (!usuario.exists) return { error: `No existe un usuario con el correo ${responsable}.` };
    return propuesta({
      id: 'nueva', peligrosa: false, titulo, prioridad, responsable, fecha: p.fecha_vencimiento,
      descripcion: p.descripcion ? String(p.descripcion).trim() : undefined,
      resumen: `Crear la tarea "${titulo}" — prioridad ${prioridad}, vence el ${p.fecha_vencimiento}, responsable ${responsable}.`,
      exito: `Listo, creé la tarea "${titulo}" para ${responsable} (vence el ${p.fecha_vencimiento}).`,
    });
  }

  return { error: `Acción no soportada: ${tipo}` };
}

// ----------------------------------------------------------------------------------------
// Efectos secundarios compartidos (espejo de los stores del frontend)
// ----------------------------------------------------------------------------------------

async function registrarHistorial(evento) {
  await db().collection('tech_leap_historial').add({ ...limpiar(evento), createdAt: ahoraTs() });
}

async function notificar(tipo, mensaje, ruta, creadoPor) {
  await db().collection('notificaciones').add({
    tipo, mensaje, visibilidad: 'todos', creadoPor, leidoPor: [], createdAt: ahoraTs(),
    accion: { label: 'Ver', tipo: 'ver', ruta },
  });
}

/** Comprueba que el registro siga como estaba cuando se propuso el cambio. */
function exigirSinCambios(actual, anterior, etiqueta) {
  if (actual !== anterior) {
    throw new Error(`${etiqueta} cambió a "${actual}" desde que se propuso la acción. Pídelo de nuevo.`);
  }
}

async function borrarHojaDeVida(url) {
  if (!url || !String(url).startsWith('http')) return;
  try {
    const m = String(url).match(/\/b\/([^/]+)\/o\/([^?]+)/);
    if (!m) return;
    await getStorage().bucket(m[1]).file(decodeURIComponent(m[2])).delete();
  } catch (err) {
    console.warn('No se pudo eliminar la hoja de vida de Storage:', err && err.message);
  }
}

/** Al ejecutar: si aún faltan requisitos, solo se avanza si la propuesta ya era una excepción de
 * Líderes Y quien confirma sigue pudiendo omitirlos; devuelve el motivo para el historial. */
function confirmarRequisitos(faltantes, accion, permisos) {
  if (faltantes.length === 0) return accion.motivo;
  if (!accion.omitir || !puedeOmitirRequisitos(permisos)) {
    throw new Error(`Faltan requisitos para avanzar: ${faltantes.join('; ')}.`);
  }
  return motivoConExcepcion(accion.motivo, faltantes);
}

/** Fase 2: ejecuta la propuesta ya confirmada. `actor` = correo de quien confirma. */
async function ejecutarAccion(accion, permisos, actor) {
  const { tipo, id } = accion;
  const mismaPermisologia = (esEliminar) => {
    // Se vuelven a comprobar al ejecutar (los permisos pudieron cambiar desde la propuesta).
    if (esEliminar && !puedeEliminar(permisos)) throw new Error(ERROR_ELIMINAR);
  };

  if (tipo === 'eliminar_candidato') {
    mismaPermisologia(true);
    const r = await obtener('tech_leap_candidatos', id, 'el candidato'); if (r.error) throw new Error('El candidato ya no existe.');
    const posts = await db().collection('tech_leap_postulaciones').where('candidatoId', '==', id).get();
    for (let i = 0; i < posts.docs.length; i += 400) {
      const batch = db().batch();
      posts.docs.slice(i, i + 400).forEach((d) => batch.delete(d.ref));
      await batch.commit();
    }
    await borrarHojaDeVida(r.data.hojaVidaUrl);
    await Promise.all((r.data.soportes || []).map((x) => borrarHojaDeVida(x.url)));
    await r.snap.ref.delete();
    return;
  }

  if (tipo === 'eliminar_oportunidad' || tipo === 'eliminar_vacante' || tipo === 'eliminar_vinculacion') {
    mismaPermisologia(true);
    const coleccion = { eliminar_oportunidad: 'tech_leap_oportunidades', eliminar_vacante: 'tech_leap_vacantes', eliminar_vinculacion: 'tech_leap_vinculaciones' }[tipo];
    const r = await obtener(coleccion, id, 'el registro'); if (r.error) throw new Error('El registro ya no existe.');
    await r.snap.ref.delete();
    return;
  }

  if (tipo === 'cambiar_etapa_oportunidad') {
    const errPermiso = errorEscritura('oportunidades', 'las oportunidades', permisos); if (errPermiso) throw new Error(errPermiso);
    const r = await obtener('tech_leap_oportunidades', id, 'la oportunidad'); if (r.error) throw new Error('La oportunidad ya no existe.');
    const op = r.data;
    exigirSinCambios(op.etapa, accion.anterior, 'La oportunidad');
    const motivoFinal = confirmarRequisitos(faltantesOportunidad(op, accion.nuevo), accion, permisos);
    const updates = { etapa: accion.nuevo, updatedAt: ahoraIso() };
    if (accion.nuevo === 'Ganada') updates.fechaCierreReal = ahoraIso();
    if (accion.nuevo === 'Perdida') { updates.fechaCierreReal = ahoraIso(); updates.motivoPerdida = accion.motivo; }
    await r.snap.ref.update(updates);
    await registrarHistorial({
      entidadTipo: 'Oportunidad', entidadId: id, accion: 'Cambio de etapa', campo: 'etapa',
      valorAnterior: op.etapa, valorNuevo: accion.nuevo, responsable: actor, motivo: motivoFinal,
    });
    const tareas = TAREAS_POR_ETAPA[accion.nuevo] || [];
    const vence = fechaEnDias(DIAS_PLAZO_TAREA_AUTOMATICA);
    await Promise.all(tareas.map((titulo) => db().collection('tech_leap_tareas').add({
      titulo, entidadTipo: 'Oportunidad', entidadId: id, entidadNombre: op.nombre, prioridad: 'Media',
      responsable: op.responsable || actor, creadoPor: actor, fechaVencimiento: vence, estado: 'Pendiente', createdAt: ahoraTs(),
    })));
    const reactivada = op.etapa === 'Pausada' && accion.nuevo !== 'Pausada';
    if (['Ganada', 'Perdida', 'Pausada'].includes(accion.nuevo) || reactivada) {
      await notificar(
        'tech_leap_oportunidad_etapa',
        reactivada
          ? `La oportunidad "${op.nombre}" (${op.empresaNombre}) se reactivó — pasó a "${accion.nuevo}"`
          : `La oportunidad "${op.nombre}" (${op.empresaNombre}) pasó a "${accion.nuevo}"`,
        '/tech-leap/oportunidades', actor,
      );
    }
    return;
  }

  if (tipo === 'cambiar_estado_vacante') {
    const errPermiso = errorEscritura('vacantes', 'las vacantes', permisos); if (errPermiso) throw new Error(errPermiso);
    const r = await obtener('tech_leap_vacantes', id, 'la vacante'); if (r.error) throw new Error('La vacante ya no existe.');
    exigirSinCambios(r.data.estado, accion.anterior, 'La vacante');
    const postsV = accion.nuevo === 'Cubierta' ? (await db().collection('tech_leap_postulaciones').where('vacanteId', '==', id).get()).docs.map((d) => d.data()) : [];
    const motivoFinal = confirmarRequisitos(faltantesVacante(accion.nuevo, postsV), accion, permisos);
    await r.snap.ref.update({ estado: accion.nuevo, updatedAt: ahoraIso() });
    await registrarHistorial({
      entidadTipo: 'Vacante', entidadId: id, accion: 'Cambio de estado', campo: 'estado',
      valorAnterior: r.data.estado, valorNuevo: accion.nuevo, responsable: actor, motivo: motivoFinal,
    });
    return;
  }

  if (tipo === 'cambiar_estado_postulacion') {
    const errPermiso = errorEscritura('postulaciones', 'las postulaciones de candidatos', permisos); if (errPermiso) throw new Error(errPermiso);
    const r = await obtener('tech_leap_postulaciones', id, 'la postulación'); if (r.error) throw new Error('La postulación ya no existe.');
    const po = r.data;
    exigirSinCambios(po.estado, accion.anterior, 'La postulación');
    const motivoFinal = confirmarRequisitos(faltantesPostulacion(po, accion.nuevo), accion, permisos);
    const ahora = ahoraIso();
    const evento = limpiar({ id: `evt_${Date.now()}`, estado: accion.nuevo, fecha: ahora, responsable: actor, motivo: motivoFinal });
    await r.snap.ref.update(limpiar({
      estado: accion.nuevo,
      historialEstados: [evento, ...(po.historialEstados || [])],
      ...(ESTADOS_POSTULACION_CON_AGENDA.includes(accion.nuevo) && accion.fecha
        ? { fechaEntrevista: accion.fecha, horaEntrevista: accion.hora || null } : {}),
      updatedAt: ahora,
    }));
    if (['Seleccionado', 'No seleccionado', 'Vinculado'].includes(accion.nuevo)) {
      const cola = `"${po.vacanteTitulo}" (${po.empresaNombre})`;
      await notificar(
        'tech_leap_postulacion_estado',
        accion.nuevo === 'Seleccionado' ? `${po.candidatoNombre} fue seleccionado para ${cola}`
          : accion.nuevo === 'No seleccionado' ? `${po.candidatoNombre} no fue seleccionado para ${cola}`
            : `${po.candidatoNombre} quedó vinculado a ${cola}`,
        '/tech-leap/vacantes', actor,
      );
    }
    return;
  }

  if (tipo === 'cambiar_estado_vinculacion') {
    const errPermiso = errorEscritura('vinculaciones', 'las vinculaciones', permisos); if (errPermiso) throw new Error(errPermiso);
    const r = await obtener('tech_leap_vinculaciones', id, 'la vinculación'); if (r.error) throw new Error('La vinculación ya no existe.');
    const v = r.data;
    exigirSinCambios(v.estado, accion.anterior, 'La vinculación');
    const docsV = (await db().collection('tech_leap_documentos_formalizacion').where('entidadId', '==', id).get()).docs.map((d) => d.data());
    const motivoFinal = confirmarRequisitos(faltantesVinculacion(v, accion.nuevo, docsV), accion, permisos);
    const ahora = ahoraIso();
    const evento = limpiar({ id: `evt_${Date.now()}`, estado: accion.nuevo, fecha: ahora, responsable: actor, motivo: motivoFinal });
    await r.snap.ref.update({ estado: accion.nuevo, historialEstados: [evento, ...(v.historialEstados || [])], updatedAt: ahora });
    if (accion.nuevo === 'Finalizado') {
      await notificar('tech_leap_vinculacion_estado', `Se finalizó la vinculación de ${v.candidatoNombre} con ${v.empresaNombre}`, '/tech-leap/vinculaciones', actor);
    }
    return;
  }

  if (tipo === 'cambiar_estado_tarea') {
    const r = await obtener('tech_leap_tareas', id, 'la tarea'); if (r.error) throw new Error('La tarea ya no existe.');
    exigirSinCambios(r.data.estado, accion.anterior, 'La tarea');
    await r.snap.ref.update({
      estado: accion.nuevo,
      fechaCompletada: accion.nuevo === 'Completada' ? ahoraIso() : FieldValue.delete(),
      updatedAt: ahoraIso(),
    });
    return;
  }

  if (tipo === 'eliminar_tarea') {
    const r = await obtener('tech_leap_tareas', id, 'la tarea'); if (r.error) throw new Error('La tarea ya no existe.');
    await r.snap.ref.delete();
    return;
  }

  if (tipo === 'crear_tarea') {
    await db().collection('tech_leap_tareas').add(limpiar({
      titulo: accion.titulo, descripcion: accion.descripcion, entidadTipo: 'General', prioridad: accion.prioridad,
      responsable: accion.responsable, creadoPor: actor, fechaVencimiento: accion.fecha, estado: 'Pendiente', createdAt: ahoraTs(),
    }));
    return;
  }

  throw new Error(`Acción no soportada: ${tipo}`);
}

module.exports = { prepararAccion, ejecutarAccion, MINUTOS_VIGENCIA_PROPUESTA };

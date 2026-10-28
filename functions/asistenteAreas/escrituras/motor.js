// Motor de escrituras del asistente (CREAR, EDITAR, ELIMINAR) para todas las áreas. Reglas que no se negocian:
//  1) Proponer NO escribe. Cada propuesta queda en la conversación y solo se ejecuta cuando la persona la confirma.
//  2) Editar y eliminar pasan por varias confirmaciones: el registro, el cambio o, al eliminar, una advertencia de que no hay vuelta atrás.
//  3) Al ejecutar se vuelve a comprobar todo: permisos, que el registro siga igual que cuando se propuso, y que no haya duplicados.
//  4) Lo que escribe el asistente pasa por el mismo código que el CRM (los campos de cada entidad están en ./entidades): nunca se
//     escriben campos fuera del esquema, y cada escritura deja un registro en chatbot_auditoria.
// Admin SDK ignora firestore.rules: los permisos de cada área se aplican aquí, con la misma lógica que la pantalla.

const crypto = require('node:crypto');
const { getFirestore, Timestamp } = require('firebase-admin/firestore');
const { validarRegistro, validarValor } = require('./validar');
const { resolverReferencias } = require('./referencias');
const { mensajeManual } = require('./manual');
const { normalizarTexto } = require('../comun');

const db = () => getFirestore();
/** Igual que la vigencia de las propuestas de Tech Leap: una propuesta vieja no se puede confirmar. */
const MINUTOS_VIGENCIA = 30;
/** Una selección de registro confirmada vale para la conversación, pero vence: no se arrastra a otro día. */
const MINUTOS_VIGENCIA_SELECCION = 60;
const COLECCION_SELECCIONES = 'chatbot_selecciones';
const COLECCION_AUDITORIA = 'chatbot_auditoria';

const ENTIDADES = new Map();

/** Registra una entidad que el asistente puede escribir. Lanza un error si le falta algo: un registro a medias no debe llegar a producción. */
function registrarEntidad(spec) {
  // Cada operación que la entidad declara exige su función; las que no declara no hacen falta.
  const obligatorios = ['area', 'id', 'etiqueta', 'coleccion', 'campos', 'operaciones', 'permiso', 'duplicados', 'dependencias', 'etiquetaRegistro', 'resumenRegistro', ...spec.operaciones || []];
  if (spec.operaciones.some((o) => !['crear', 'editar', 'eliminar'].includes(o))) throw new Error(`Operación no válida en ${spec.area}:${spec.id}.`);
  const faltan = obligatorios.filter((k) => spec[k] === undefined);
  if (faltan.length) throw new Error(`Entidad ${spec.area}:${spec.id} sin ${faltan.join(', ')}.`);
  if ((spec.editables || []).some((c) => (spec.campos[c] || {}).tipo === 'referencia')) throw new Error(`Entidad ${spec.area}:${spec.id} no puede editar una referencia.`);
  ENTIDADES.set(`${spec.area}:${spec.id}`, { ...spec, editables: spec.editables || [], sensibles: spec.sensibles || [] });
  // Sin `editar`, las entidades no admiten cambios desde el chat (aunque tengan campos editables).
}

const entidadDe = (area, entidad) => ENTIDADES.get(`${area}:${entidad}`) || null;
const entidadesDe = (area, operacion) => [...ENTIDADES.values()]
  .filter((e) => e.area === area && e.operaciones.includes(operacion));

/** Campos que el chat nunca repite (cédula, teléfono, correo, datos de pago…): se quitan de cualquier resumen o auditoría. */
/** Cómo se compara un valor de un campo entre la propuesta y la confirmación (p. ej. fechas: solo el día). */
const comparable = (spec, clave, valor) => (spec.valorComparable ? spec.valorComparable(clave, valor) : String(valor ?? ''));
/** Cómo se muestra un valor de un campo en el resumen. */
const visible = (spec, clave, valor) => (spec.valorVisible ? spec.valorVisible(clave, valor) : String(valor ?? '(vacío)'));

/** Reglas de negocio que dependen de otros datos (catálogos, referencias existentes). Devuelve la lista de problemas (vacía si no hay). */
async function validarNegocio(spec, datos, ctx) {
  return spec.validarNegocio ? spec.validarNegocio(datos, ctx) : [];
}

const sinSensibles = (spec, datos) => Object.fromEntries(Object.entries(datos || {}).filter(([k]) => !spec.sensibles.includes(k)));

const limpiar = (obj) => Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined));

/** Huella del registro tal como estaba al proponer el cambio: si cambia antes de confirmar, la propuesta se rechaza. */
function huellaDe(doc) {
  const orden = (v) => (v && typeof v === 'object' && !(v instanceof Date) && typeof v.toDate !== 'function'
    ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, orden(v[k])]))
    : v);
  return crypto.createHash('sha256').update(JSON.stringify(orden(doc))).digest('hex');
}

function propuesta(base) {
  const tipo = base.operacion && base.entidad ? `${base.operacion}_${base.entidad}` : undefined;
  return { ...limpiar({ estado: 'pendiente', creadaEn: Date.now(), escritura: true, tipo, ...base }) };
}

const CAMPOS_NOMBRE = ['nombre', 'titulo', 'nombreCompleto', 'numeroFactura', 'numeroRecaudo'];

/**
 * Lee el registro por su id. Si no hay uno con ese id (el modelo pasó el nombre en vez del id, o un id mal copiado), se busca por nombre
 * EXACTO: solo se sigue si coincide un único registro; si coinciden varios, se pide elegir. El registro que se propone y se confirma
 * siempre lleva su id real, y la vista previa muestra sus datos para que la persona compruebe que es el que quiere.
 */
async function leerRegistro(spec, id, { porNombre = true } = {}) {
  const snap = await db().collection(spec.coleccion).doc(String(id || '_')).get();
  if (snap.exists) return { id: snap.id, doc: snap.data(), ref: snap.ref };
  const buscado = porNombre ? normalizarTexto(id) : '';
  if (buscado) {
    const todos = await db().collection(spec.coleccion).get();
    const iguales = todos.docs.filter((d) => CAMPOS_NOMBRE.some((c) => normalizarTexto(d.data()[c]) === buscado));
    if (iguales.length === 1) return { id: iguales[0].id, doc: iguales[0].data(), ref: iguales[0].ref };
    if (iguales.length > 1) {
      const lista = iguales.slice(0, 6).map((d) => `«${spec.etiquetaRegistro(d.data())}» (id: ${d.id})`).join(', ');
      return { error: `Hay varios registros con ese nombre: ${lista}. Pregúntale a la persona cuál es (puedes ofrecerle las opciones) y usa su id.` };
    }
  }
  return { error: `No existe ${spec.etiqueta} con ese id. Usa el id que devolvió la búsqueda; si no lo tienes, busca primero el registro.` };
}

// ----------------------------------------------------------------------------------------
// Selección confirmada: sin ella no se puede cambiar un campo (paso 1 de editar).
// ----------------------------------------------------------------------------------------

const idSeleccion = (email, area, entidad, id) => crypto.createHash('sha256').update(`${email}|${area}|${entidad}|${id}`).digest('hex');

async function guardarSeleccion(email, area, entidad, id) {
  const ahora = Date.now();
  await db().collection(COLECCION_SELECCIONES).doc(idSeleccion(email, area, entidad, id)).set({
    email, area, entidad, id: String(id), creadaEn: ahora, vence: ahora + MINUTOS_VIGENCIA_SELECCION * 60_000,
  });
}

async function haySeleccion(email, area, entidad, id) {
  const snap = await db().collection(COLECCION_SELECCIONES).doc(idSeleccion(email, area, entidad, id)).get();
  if (!snap.exists) return false;
  const s = snap.data();
  return s.email === email && s.vence > Date.now();
}

// ----------------------------------------------------------------------------------------
// Auditoría: cada escritura queda registrada con quién, cuándo y qué (sin datos sensibles).
// ----------------------------------------------------------------------------------------

async function auditar(spec, { operacion, id, actor, cambios, antes, despues }) {
  await db().collection(COLECCION_AUDITORIA).add(limpiar({
    area: spec.area, entidad: spec.id, operacion, id: String(id), actor,
    cambios: cambios ? sinSensibles(spec, cambios) : undefined,
    antes: antes ? sinSensibles(spec, antes) : undefined,
    despues: despues ? sinSensibles(spec, despues) : undefined,
    createdAt: Timestamp.now(),
  }));
}

// ----------------------------------------------------------------------------------------
// Preparar (no escribe): cada función devuelve { ok, accion } o { error } para el modelo.
// ----------------------------------------------------------------------------------------

function errorEntidad(area, entidad, operacion) {
  const spec = entidadDe(area, entidad);
  if (!spec) return { error: `Desde el chat no se puede trabajar con «${entidad}» en esta área.` };
  if (!spec.operaciones.includes(operacion)) {
    const manual = mensajeManual(area, entidad, operacion);
    return { error: `Desde el chat no se puede ${operacion} ${spec.etiqueta}.${manual ? ` ${manual}` : ''}` };
  }
  return { spec };
}

function leerDatos(datos) {
  if (datos && typeof datos === 'object' && !Array.isArray(datos)) return { datos };
  try {
    const parseado = JSON.parse(String(datos || '{}'));
    if (parseado && typeof parseado === 'object' && !Array.isArray(parseado)) return { datos: parseado };
  } catch {
    // Se informa abajo: el modelo debe reenviar los datos como un objeto JSON.
  }
  return { error: 'Los datos no son un objeto JSON válido. Vuelve a llamar la herramienta con los campos como objeto (p. ej. {"nombre": "..."}).' };
}

/** CREAR: valida todo, revisa duplicados y propone la creación con la vista previa completa. Una sola confirmación. */
async function prepararCrear({ area, entidad, datos }, permisos, contexto) {
  const { spec, error } = errorEntidad(area, entidad, 'crear');
  if (error) return { error };
  const permisoError = spec.permiso('crear', permisos, null, contexto);
  if (permisoError) return { error: permisoError };
  const entrada = leerDatos(datos);
  if (entrada.error) return { error: entrada.error };
  const { valores, errores } = validarRegistro(spec.campos, entrada.datos);
  errores.push(...await resolverReferencias(spec.campos, valores));
  errores.push(...await validarNegocio(spec, valores, { id: null, contexto }));
  if (errores.length) return { error: `Antes de crear ${spec.etiqueta} hay que corregir: ${errores.join(' ')} Pregúntale a la persona.` };
  const repetidos = await spec.duplicados(valores, { id: null, contexto });
  if (repetidos.length) return { error: `Ya existe ${spec.etiqueta} con esos datos: ${repetidos.join('; ')}. No lo creo otra vez: pregúntale a la persona si quiere otro.` };
  // La vista previa muestra lo que quedará guardado: el nombre del registro y los datos que se completan solos.
  const previa = spec.enriquecer ? await spec.enriquecer(valores) : valores;
  const vista = spec.resumenRegistro(previa);
  return {
    ok: true,
    accion: propuesta({
      // Los datos completos van a la propuesta (la creación los necesita); el resumen y la auditoría sí los omiten si son sensibles.
      area, entidad: spec.id, operacion: 'crear', etapa: 'crear', datos: valores, peligrosa: false,
      botonOk: 'Confirmar creación',
      resumen: `Voy a crear ${spec.etiqueta} ${spec.etiquetaRegistro(previa)} con estos datos:\n${vista.map((l) => `• ${l}`).join('\n')}\n¿Está todo correcto?`,
      exito: `Listo, creé ${spec.etiqueta} ${spec.etiquetaRegistro(valores)}.`,
    }),
  };
}

/** EDITAR, paso 1: identifica el registro y pide confirmar que es ese. Nada más se cambia todavía. */
async function prepararEditarSeleccion({ area, entidad, id }, permisos, contexto) {
  const { spec, error } = errorEntidad(area, entidad, 'editar');
  if (error) return { error };
  if (!spec.editables.length) return { error: `Desde el chat no se edita ${spec.etiqueta}: solo se puede crear o eliminar.` };
  const lectura = await leerRegistro(spec, id);
  if (lectura.error) return { error: lectura.error };
  const permisoError = spec.permiso('editar', permisos, lectura.doc, contexto);
  if (permisoError) return { error: permisoError };
  return {
    ok: true,
    accion: propuesta({
      area, entidad: spec.id, operacion: 'editar', etapa: 'seleccion', id: lectura.id, peligrosa: false,
      botonOk: 'Sí, es este',
      resumen: `Vas a actualizar ${spec.etiqueta} ${spec.etiquetaRegistro(lectura.doc)}:\n${spec.resumenRegistro(lectura.doc).map((l) => `• ${l}`).join('\n')}\n¿Es este el registro correcto?`,
      exito: `Listo, trabajaremos con ${spec.etiquetaRegistro(lectura.doc)}.`,
      huella: huellaDe(lectura.doc),
    }),
  };
}

/**
 * EDITAR, paso 2: el campo y el valor nuevos. Exige que el registro esté confirmado en esta conversación; si no, devuelve el paso 1.
 * Valida el campo (solo los editables) y el valor (enums con sus opciones exactas), revisa duplicados y propone el cambio con una
 * última confirmación que recuerda qué se pidió.
 */
async function prepararEditarCambio({ area, entidad, id, campo, valor }, permisos, contexto) {
  const { spec, error } = errorEntidad(area, entidad, 'editar');
  if (error) return { error };
  if (!(await haySeleccion(permisos.email, area, entidad, id))) {
    return prepararEditarSeleccion({ area, entidad, id }, permisos, contexto);
  }
  const lectura = await leerRegistro(spec, id);
  if (lectura.error) return { error: lectura.error };
  const permisoError = spec.permiso('editar', permisos, lectura.doc, contexto);
  if (permisoError) return { error: permisoError };
  const clave = spec.editables.find((c) => c === campo || normalizarTexto(spec.campos[c].etiqueta) === normalizarTexto(campo));
  if (!clave) {
    // Un campo que el chat no cambia (p. ej. el monto de una factura) se dice con la pantalla donde sí se cambia.
    const manual = mensajeManual(area, entidad, 'editar');
    return { error: `No se puede cambiar «${campo}». Campos que sí puedes cambiar: ${spec.editables.map((c) => spec.campos[c].etiqueta || c).join(', ')}.${manual ? ` ${manual}` : ''}` };
  }
  const def = spec.campos[clave];
  const validado = validarValor(def, valor);
  if (!validado.ok) return { error: `${validado.error} Pregúntale a la persona el valor correcto.` };
  const actual = lectura.doc[clave];
  if (comparable(spec, clave, actual) === comparable(spec, clave, validado.valor)) {
    return { error: `${def.etiqueta} ya tiene ese valor («${visible(spec, clave, validado.valor)}»): no hay nada que cambiar.` };
  }
  const negocio = await validarNegocio(spec, { [clave]: validado.valor }, { id: lectura.id, contexto });
  if (negocio.length) return { error: `No puedo hacer ese cambio: ${negocio.join(' ')}` };
  const repetidos = await spec.duplicados({ [clave]: validado.valor }, { id: lectura.id, contexto });
  if (repetidos.length) return { error: `Ese cambio repetiría un dato que ya existe: ${repetidos.join('; ')}.` };
  return {
    ok: true,
    accion: propuesta({
      area, entidad: spec.id, operacion: 'editar', etapa: 'cambio', id: lectura.id, campo: clave,
      valorAnterior: comparable(spec, clave, actual), valorNuevo: validado.valor, peligrosa: false, botonOk: 'Confirmar cambio',
      huella: huellaDe(lectura.doc),
      resumen: `Vas a cambiar «${def.etiqueta}» de «${visible(spec, clave, actual)}» a «${visible(spec, clave, validado.valor)}» en ${spec.etiquetaRegistro(lectura.doc)}. ¿Confirmas este cambio?`,
      exito: `Listo, cambié «${def.etiqueta}» de ${spec.etiquetaRegistro(lectura.doc)} a «${visible(spec, clave, validado.valor)}».`,
    }),
  };
}

/** ELIMINAR, paso 1 de 2: el registro y sus dependencias, con la primera confirmación. */
async function prepararEliminar({ area, entidad, id }, permisos, contexto) {
  const { spec, error } = errorEntidad(area, entidad, 'eliminar');
  if (error) return { error };
  const lectura = await leerRegistro(spec, id);
  if (lectura.error) return { error: lectura.error };
  const permisoError = spec.permiso('eliminar', permisos, lectura.doc, contexto);
  if (permisoError) return { error: permisoError };
  const bloqueos = spec.bloqueosEliminar ? await spec.bloqueosEliminar(lectura.id, lectura.doc, contexto) : [];
  if (bloqueos.length) return { error: `No puedo eliminar ${spec.etiquetaRegistro(lectura.doc)}: ${bloqueos.join(' ')} Primero hay que resolver eso.` };
  const dependencias = await spec.dependencias(lectura.id, lectura.doc, contexto);
  const nota = dependencias.length ? ` Ojo: ${dependencias.join(' ')}` : '';
  return {
    ok: true,
    accion: propuesta({
      area, entidad: spec.id, operacion: 'eliminar', etapa: 'confirmar_1', id: lectura.id, peligrosa: true,
      botonOk: 'Sí, continuar', huella: huellaDe(lectura.doc),
      resumen: `Quieres eliminar ${spec.etiqueta} ${spec.etiquetaRegistro(lectura.doc)}.${nota} Esta es la primera de dos confirmaciones.`,
      exito: `Listo, eliminé ${spec.etiqueta} ${spec.etiquetaRegistro(lectura.doc)}.`,
    }),
  };
}

// ----------------------------------------------------------------------------------------
// Avanzar y ejecutar (solo lo llama la confirmación, con la propuesta leída de Firestore).
// ----------------------------------------------------------------------------------------

/** Qué pasa cuando la persona confirma un paso: abre el siguiente paso, o ejecuta si ya era el último. */
async function avanzar(accion, permisos, contexto) {
  const spec = entidadDe(accion.area, accion.entidad);
  if (!spec) throw new Error('Esa propuesta ya no es válida.');
  if (accion.operacion === 'editar' && accion.etapa === 'seleccion') {
    await guardarSeleccion(permisos.email, accion.area, accion.entidad, accion.id);
    const lectura = await leerRegistro(spec, accion.id, { porNombre: false });
    const nombre = lectura.error ? spec.etiqueta : spec.etiquetaRegistro(lectura.doc);
    return {
      texto: `Confirmado: trabajaremos con ${nombre}. ¿Qué campo quieres cambiar y a qué valor?`,
      siguiente: null,
    };
  }
  if (accion.operacion === 'eliminar' && accion.etapa === 'confirmar_1') {
    return {
      texto: null,
      siguiente: propuesta({
        area: accion.area, entidad: accion.entidad, operacion: 'eliminar', etapa: 'confirmar_2', id: accion.id, peligrosa: true,
        botonOk: 'Sí, eliminar', huella: accion.huella,
        resumen: `ÚLTIMA CONFIRMACIÓN: vas a eliminar ${spec.etiqueta} ${accion.id}. Esto no tiene vuelta atrás: no puedo deshacerlo desde el chat. ¿Confirmas la eliminación definitiva?`,
        exito: accion.exito,
      }),
    };
  }
  return { texto: await ejecutar(accion, permisos, contexto, spec), siguiente: null };
}

/** Ejecuta una propuesta terminal, volviendo a comprobar permisos, huella, duplicados y auditoría. Devuelve el texto de éxito. */
async function ejecutar(accion, permisos, contexto, spec = entidadDe(accion.area, accion.entidad)) {
  if (!spec) throw new Error('Esa propuesta ya no es válida.');
  const actor = permisos.email;
  if (accion.operacion === 'crear') {
    const permisoError = spec.permiso('crear', permisos, null, contexto);
    if (permisoError) throw new Error(permisoError);
    const repetidos = await spec.duplicados(accion.datos, { id: null, contexto });
    if (repetidos.length) throw new Error(`Ya existe ${spec.etiqueta} con esos datos: ${repetidos.join('; ')}.`);
    const negocio = await validarNegocio(spec, accion.datos, { id: null, contexto });
    if (negocio.length) throw new Error(negocio.join(' '));
    const id = await spec.crear(accion.datos, { actor, contexto, db });
    await auditar(spec, { operacion: 'crear', id, actor, despues: accion.datos });
    return accion.exito;
  }
  const lectura = await leerRegistro(spec, accion.id, { porNombre: false });
  if (lectura.error) throw new Error(`${spec.etiqueta} ya no existe.`);
  // El permiso se mira con el registro delante: en IA Academy un trainer solo puede tocar sus formaciones.
  const permisoError = spec.permiso(accion.operacion, permisos, lectura.doc, contexto);
  if (permisoError) throw new Error(permisoError);
  if (accion.operacion === 'editar') {
    const actual = lectura.doc[accion.campo];
    if (comparable(spec, accion.campo, actual) !== String(accion.valorAnterior ?? '')) {
      throw new Error(`${spec.campos[accion.campo].etiqueta} cambió a «${visible(spec, accion.campo, actual)}» desde que se propuso. Pídelo de nuevo.`);
    }
    const negocioCambio = await validarNegocio(spec, { [accion.campo]: accion.valorNuevo }, { id: lectura.id, contexto });
    if (negocioCambio.length) throw new Error(negocioCambio.join(' '));
    const repetidos = await spec.duplicados({ [accion.campo]: accion.valorNuevo }, { id: lectura.id, contexto });
    if (repetidos.length) throw new Error(`Ese cambio repetiría un dato que ya existe: ${repetidos.join('; ')}.`);
    await spec.editar(lectura.id, { [accion.campo]: accion.valorNuevo }, { actor, contexto, db, antes: lectura.doc });
    await auditar(spec, { operacion: 'editar', id: lectura.id, actor, cambios: { [accion.campo]: accion.valorNuevo }, antes: { [accion.campo]: actual } });
    return accion.exito;
  }
  if (accion.operacion === 'eliminar') {
    if (huellaDe(lectura.doc) !== accion.huella) {
      throw new Error(`${spec.etiqueta} cambió desde que se propuso la eliminación. Pídelo de nuevo.`);
    }
    const bloqueos = spec.bloqueosEliminar ? await spec.bloqueosEliminar(lectura.id, lectura.doc, contexto) : [];
    if (bloqueos.length) throw new Error(`No puedo eliminar ${spec.etiquetaRegistro(lectura.doc)}: ${bloqueos.join(' ')}`);
    await spec.eliminar(lectura.id, { actor, contexto, db, doc: lectura.doc });
    await auditar(spec, { operacion: 'eliminar', id: lectura.id, actor, antes: lectura.doc });
    return accion.exito;
  }
  throw new Error(`Operación no soportada: ${accion.operacion}`);
}

// ----------------------------------------------------------------------------------------
// Herramientas del modelo: un solo punto de entrada para las tres operaciones.
// ----------------------------------------------------------------------------------------

/** Ejecuta una herramienta de escritura. Devuelve { ok, accion } o { error }; nunca escribe. */
async function ejecutarHerramientaEscritura({ area, nombre, args, permisos, contexto }) {
  if (nombre === 'crear_registro') return prepararCrear({ area, entidad: args.entidad, datos: args.datos }, permisos, contexto);
  if (nombre === 'eliminar_registro') return prepararEliminar({ area, entidad: args.entidad, id: args.id }, permisos, contexto);
  if (nombre === 'editar_registro') {
    const sinCampo = args.campo === undefined || args.campo === '';
    if (sinCampo) return prepararEditarSeleccion({ area, entidad: args.entidad, id: args.id }, permisos, contexto);
    return prepararEditarCambio({ area, entidad: args.entidad, id: args.id, campo: args.campo, valor: args.valor }, permisos, contexto);
  }
  return { error: `Herramienta de escritura desconocida: ${nombre}` };
}

/** Lo que el modelo puede escribir en un área, según la persona (para que no proponga lo que no le toca). */
function escriturasPermitidas(area, permisos, contexto) {
  return entidadesDe(area, 'crear').concat(entidadesDe(area, 'editar'), entidadesDe(area, 'eliminar'))
    .filter((e, i, lista) => lista.indexOf(e) === i)
    .map((e) => ({
      entidad: e.id,
      etiqueta: e.etiqueta,
      crear: e.operaciones.includes('crear') && !e.permiso('crear', permisos, null, contexto),
      editar: e.operaciones.includes('editar') && e.editables.length > 0 && !e.permiso('editar', permisos, null, contexto),
      eliminar: e.operaciones.includes('eliminar') && !e.permiso('eliminar', permisos, null, contexto),
    }))
    .filter((p) => p.crear || p.editar || p.eliminar);
}

module.exports = {
  registrarEntidad,
  entidadDe,
  entidadesDe,
  ejecutarHerramientaEscritura,
  escriturasPermitidas,
  avanzar,
  ejecutar,
  huellaDe,
  MINUTOS_VIGENCIA,
  COLECCION_SELECCIONES,
  COLECCION_AUDITORIA,
};

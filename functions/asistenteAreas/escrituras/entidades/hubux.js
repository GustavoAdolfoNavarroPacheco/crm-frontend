// Entidades de Hubux que el asistente puede escribir: espacios, agendamientos y oportunidades.
// Espejo de src/features/hubux/data (espaciosHubuxStore, agendamientosHubuxStore, oportunidadesHubuxStore). Reglas:
//  · Un agendamiento se crea en una TRANSACCIÓN que revalida los choques de horario y escribe su registro en el historial.
//    Todo cambio de un agendamiento deja su entrada en hubux_agendamientos_historial (quién, cuándo y qué cambió).
//  · Un espacio o una oportunidad con agendamientos no se elimina desde el chat: quedarían huérfanos.
//  · El contacto de una oportunidad (nombre y teléfono) no pasa por el chat: son datos personales de terceros.
//  · La etapa de una oportunidad solo cambia por las transiciones válidas del pipeline (transicionEtapaValidaHubux).

const { registrarEntidad } = require('../motor');
const { db, ahora, ahoraIso, limpio, leer, donde, claveNombre, esHubux, sinPermiso } = require('./base');
const { formatearMonto, hoyISO } = require('../../comun');

const TIPOS_ESPACIO = ['Salón', 'Auditorio', 'Sala', 'Pizza'];
const ETAPAS_OPORTUNIDAD = ['Prospecto', 'Cotizado', 'Disponibilidad', 'Reservado', 'Cerrado', 'Facturado', 'Perdido', 'Cancelado'];
const ORDEN_PIPELINE = ['Prospecto', 'Cotizado', 'Disponibilidad', 'Reservado', 'Cerrado', 'Facturado'];
const FINALES = new Set(['Facturado', 'Perdido', 'Cancelado']);
const ESTADOS_AGENDAMIENTO = ['Reservado', 'Confirmado', 'Bloqueado'];
const HORAS_INICIO = ['07:00', '08:00', '09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00', '18:00', '19:00', '20:00'];
const HORAS_FIN = ['08:00', '09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00', '18:00', '19:00', '20:00', '21:00'];
const ETIQUETA_CAMPO = { estado: 'Estado', cliente: 'Cliente', observaciones: 'Observaciones' };

/** Transición de etapa válida (espejo de transicionEtapaValidaHubux). */
function transicionValida(actual, siguiente) {
  if (actual === siguiente) return true;
  if (siguiente === 'Perdido' || siguiente === 'Cancelado') return !FINALES.has(actual);
  if (FINALES.has(actual)) return actual === 'Facturado' && siguiente === 'Cerrado';
  const idxActual = ORDEN_PIPELINE.indexOf(actual);
  const idxSiguiente = ORDEN_PIPELINE.indexOf(siguiente);
  if (idxActual === -1 || idxSiguiente === -1) return false;
  return idxSiguiente > idxActual;
}

const minutos = (hora) => Number(hora.slice(0, 2)) * 60 + Number(hora.slice(3, 5));
/** Dos franjas se cruzan si cada una empieza antes de que la otra termine (el mismo criterio de agendamientos). */
const seCruzan = (aIni, aFin, bIni, bFin) => minutos(aIni) < minutos(bFin) && minutos(bIni) < minutos(aFin);

/** Agendamientos del mismo espacio y día que se cruzan con la franja, sin importar su estado (un bloqueo también ocupa). */
async function choques(espacioId, fecha, horaInicio, horaFin, ignorarId, tx) {
  const consulta = db().collection('hubux_agendamientos').where('espacioId', '==', espacioId).where('fecha', '==', fecha);
  const snap = tx ? await tx.get(consulta) : await consulta.get();
  return snap.docs
    .filter((d) => d.id !== ignorarId && seCruzan(horaInicio, horaFin, d.data().horaInicio, d.data().horaFin))
    .map((d) => `${d.data().horaInicio}–${d.data().horaFin}`);
}

/** Registro del historial de un agendamiento, con la foto de cómo quedó (así el registro se lee aunque cambie el espacio). */
function fotoHistorial(accion, agendamiento, espacioNombre, usuario, extra = {}) {
  return limpio({
    agendamientoId: agendamiento.id,
    accion,
    usuario,
    espacioId: agendamiento.espacioId,
    espacioNombre,
    fecha: agendamiento.fecha,
    horaInicio: agendamiento.horaInicio,
    horaFin: agendamiento.horaFin,
    cliente: agendamiento.cliente || '',
    estado: agendamiento.estado,
    createdAt: ahora(),
    ...extra,
  });
}

// ---------------------------------------------------------------------------------------------
// ESPACIO. Nombre único (normalizado, activos o no). Editar incluye activo: desactivar es la alternativa reversible a borrar.
// ---------------------------------------------------------------------------------------------
registrarEntidad({
  area: 'hubux',
  id: 'espacio',
  etiqueta: 'el espacio',
  coleccion: 'hubux_espacios',
  campos: {
    nombre: { tipo: 'texto', etiqueta: 'El nombre', obligatorio: true, min: 2, max: 120 },
    tipo: { tipo: 'enum', etiqueta: 'El tipo', valores: TIPOS_ESPACIO, obligatorio: true },
    capacidad: { tipo: 'entero', etiqueta: 'La capacidad', obligatorio: true, min: 1, max: 1000 },
    ubicacion: { tipo: 'texto', etiqueta: 'La ubicación', obligatorio: true, min: 2, max: 200 },
    observaciones: { tipo: 'texto_largo', etiqueta: 'Las observaciones', obligatorio: false, max: 500 },
    activo: { tipo: 'booleano', etiqueta: 'Activo', obligatorio: false },
  },
  editables: ['nombre', 'tipo', 'capacidad', 'ubicacion', 'observaciones', 'activo'],
  operaciones: ['crear', 'editar', 'eliminar'],
  permiso: (_op, permisos) => sinPermiso(esHubux(permisos), 'Tu cuenta no puede modificar espacios desde el chat.'),
  duplicados: async (valores, { id }) => {
    if (valores.nombre === undefined) return [];
    const clave = claveNombre(valores.nombre);
    const iguales = (await db().collection('hubux_espacios').get()).docs
      .filter((d) => d.id !== id && claveNombre(d.data().nombre) === clave);
    return iguales.map((d) => `el espacio «${d.data().nombre}» (${d.id})`);
  },
  crear: async (valores) => {
    const ref = await db().collection('hubux_espacios').add(limpio({
      nombre: valores.nombre, tipo: valores.tipo, capacidad: valores.capacidad, ubicacion: valores.ubicacion,
      observaciones: valores.observaciones || '', activo: valores.activo ?? true, createdAt: ahora(),
    }));
    return ref.id;
  },
  editar: async (id, cambios) => {
    await db().collection('hubux_espacios').doc(id).update(cambios);
  },
  eliminar: async (id) => {
    await db().collection('hubux_espacios').doc(id).delete();
  },
  bloqueosEliminar: async (id) => {
    const agendamientos = await donde('hubux_agendamientos', 'espacioId', id);
    return agendamientos.length
      ? [`Tiene ${agendamientos.length} agendamiento(s) y quedarían sin espacio. Puedes desactivarlo en lugar de eliminarlo.`]
      : [];
  },
  dependencias: async () => [],
  etiquetaRegistro: (d) => `«${d.nombre}»`,
  resumenRegistro: (d) => [
    `Tipo: ${d.tipo || '(sin tipo)'} · Capacidad: ${d.capacidad ?? '?'}`,
    `Ubicación: ${d.ubicacion || '(sin ubicación)'}`,
    `Activo: ${d.activo === false ? 'no' : 'sí'}`,
  ],
});

// ---------------------------------------------------------------------------------------------
// AGENDAMIENTO. Crear revalida choques en una transacción y deja el historial «Creado». Editar solo estado, cliente y observaciones
// (lo que la pantalla también permite): mover fecha, horas o espacio se hace en la pantalla. Eliminar deja el historial «Eliminado».
// ---------------------------------------------------------------------------------------------
registrarEntidad({
  area: 'hubux',
  id: 'agendamiento',
  etiqueta: 'el agendamiento',
  coleccion: 'hubux_agendamientos',
  campos: {
    espacioId: { tipo: 'referencia', etiqueta: 'El espacio', obligatorio: true, coleccion: 'hubux_espacios', nombreDe: (e) => e.nombre },
    fecha: { tipo: 'fecha', etiqueta: 'La fecha', obligatorio: true },
    horaInicio: { tipo: 'enum', etiqueta: 'La hora de inicio', valores: HORAS_INICIO, obligatorio: true },
    horaFin: { tipo: 'enum', etiqueta: 'La hora de fin', valores: HORAS_FIN, obligatorio: true },
    estado: { tipo: 'enum', etiqueta: 'El estado', valores: ESTADOS_AGENDAMIENTO, obligatorio: false },
    cliente: { tipo: 'texto', etiqueta: 'El cliente', obligatorio: false, min: 1, max: 150 },
    observaciones: { tipo: 'texto_largo', etiqueta: 'Las observaciones', obligatorio: false, max: 500 },
    origen: { tipo: 'enum', etiqueta: 'El origen', valores: ['manual', 'automatización'], obligatorio: false },
  },
  editables: ['estado', 'cliente', 'observaciones'],
  operaciones: ['crear', 'editar', 'eliminar'],
  permiso: (_op, permisos) => sinPermiso(esHubux(permisos), 'Tu cuenta no puede modificar agendamientos desde el chat.'),
  valorComparable: (clave, valor) => String(valor ?? ''),
  // Un agendamiento no se repite: lo que sí puede chocar es el horario, y eso lo revisa validarNegocio.
  duplicados: async () => [],
  validarNegocio: async (valores, { id }) => {
    const errores = [];
    const actual = id ? await leer('hubux_agendamientos', id) : null;
    const espacioId = valores.espacioId ?? actual?.espacioId;
    if (valores.espacioId !== undefined) {
      const espacio = await leer('hubux_espacios', valores.espacioId);
      if (!espacio) errores.push('El espacio indicado no existe.');
      else if (espacio.activo === false) errores.push(`«${espacio.nombre}» está inactivo: no se agenda ahí.`);
    }
    const horaInicio = valores.horaInicio ?? actual?.horaInicio;
    const horaFin = valores.horaFin ?? actual?.horaFin;
    if (horaInicio && horaFin && minutos(horaInicio) >= minutos(horaFin)) errores.push('La hora de fin debe ser posterior a la de inicio.');
    if (valores.fecha !== undefined && valores.fecha < hoyISO()) {
      errores.push('No se agenda en una fecha que ya pasó.');
    }
    if (espacioId && valores.fecha !== undefined && horaInicio && horaFin) {
      const cruces = await choques(espacioId, valores.fecha, horaInicio, horaFin, id);
      if (cruces.length) errores.push(`Ese espacio ya está ocupado en ese horario (${cruces.join(', ')}).`);
    }
    return errores;
  },
  crear: async (valores, { actor }) => db().runTransaction(async (tx) => {
    const espacioSnap = await tx.get(db().collection('hubux_espacios').doc(valores.espacioId));
    const espacio = espacioSnap.exists ? espacioSnap.data() : { nombre: '' };
    // Se revalida dentro de la transacción: dos altas casi simultáneas no pueden ocupar el mismo horario.
    const cruces = await choques(valores.espacioId, valores.fecha, valores.horaInicio, valores.horaFin, null, tx);
    if (cruces.length) throw new Error(`Ese espacio ya está ocupado en ese horario (${cruces.join(', ')}).`);
    const ref = db().collection('hubux_agendamientos').doc();
    const datos = limpio({
      espacioId: valores.espacioId, fecha: valores.fecha, horaInicio: valores.horaInicio, horaFin: valores.horaFin,
      estado: valores.estado || 'Reservado', cliente: valores.cliente || '', observaciones: valores.observaciones || '',
      origen: valores.origen || 'manual', createdAt: ahora(), updatedAt: ahoraIso(),
    });
    tx.set(ref, datos);
    tx.set(db().collection('hubux_agendamientos_historial').doc(), fotoHistorial('Creado', { id: ref.id, ...datos }, espacio.nombre, actor));
    return ref.id;
  }),
  editar: async (id, cambios, { actor, antes }) => {
    const espacio = await leer('hubux_espacios', antes.espacioId);
    return db().runTransaction(async (tx) => {
      const ref = db().collection('hubux_agendamientos').doc(id);
      const actualizado = { ...antes, ...cambios };
      tx.update(ref, { ...cambios, updatedAt: ahoraIso() });
      const cambiosHistorial = Object.entries(cambios).map(([campo, despues]) => ({
        campo: ETIQUETA_CAMPO[campo] || campo, antes: String(antes[campo] ?? ''), despues: String(despues ?? ''),
      }));
      tx.set(db().collection('hubux_agendamientos_historial').doc(), fotoHistorial('Modificado', { id, ...actualizado }, espacio ? espacio.nombre : '', actor, { cambios: cambiosHistorial }));
    });
  },
  eliminar: async (id, { actor, doc }) => db().runTransaction(async (tx) => {
    const espacio = await leer('hubux_espacios', doc.espacioId);
    tx.delete(db().collection('hubux_agendamientos').doc(id));
    tx.set(db().collection('hubux_agendamientos_historial').doc(), fotoHistorial('Eliminado', { id, ...doc }, espacio ? espacio.nombre : '', actor));
  }),
  dependencias: async () => ['Queda registrado en el historial como eliminado; no se puede deshacer desde el chat.'],
  etiquetaRegistro: (d) => `del ${d.fecha || 'sin fecha'} de ${d.horaInicio || '?'} a ${d.horaFin || '?'}${d.cliente ? ` (${d.cliente})` : ''}`,
  resumenRegistro: (d) => [
    `Fecha: ${d.fecha || '(sin fecha)'} de ${d.horaInicio || '?'} a ${d.horaFin || '?'}`,
    `Estado: ${d.estado || '(sin estado)'} · Cliente: ${d.cliente || '(sin cliente)'}`,
  ],
});

// ---------------------------------------------------------------------------------------------
// OPORTUNIDAD. Alta en Prospecto con su nota inicial «Oportunidad creada.» (como la app). Etapa solo por transiciones válidas.
// El cliente no se edita (la pantalla tampoco lo permite) y el contacto con teléfono no pasa por el chat.
// ---------------------------------------------------------------------------------------------
registrarEntidad({
  area: 'hubux',
  id: 'oportunidad',
  etiqueta: 'la oportunidad',
  coleccion: 'hubux_oportunidades',
  campos: {
    cliente: { tipo: 'texto', etiqueta: 'El cliente', obligatorio: true, min: 2, max: 150 },
    tipoEspacio: { tipo: 'enum', etiqueta: 'El tipo de espacio', valores: TIPOS_ESPACIO, obligatorio: true },
    etapa: { tipo: 'enum', etiqueta: 'La etapa', valores: ETAPAS_OPORTUNIDAD, obligatorio: false },
    valor: { tipo: 'monto', etiqueta: 'El valor', obligatorio: false },
    fechaEvento: { tipo: 'fecha', etiqueta: 'La fecha del evento', obligatorio: false },
    observaciones: { tipo: 'texto_largo', etiqueta: 'Las observaciones', obligatorio: false, max: 500 },
  },
  editables: ['tipoEspacio', 'etapa', 'valor', 'fechaEvento', 'observaciones'],
  operaciones: ['crear', 'editar', 'eliminar'],
  permiso: (_op, permisos) => sinPermiso(esHubux(permisos), 'Tu cuenta no puede modificar oportunidades desde el chat.'),
  // Varias oportunidades para el mismo cliente son legítimas: no se bloquean por nombre.
  duplicados: async () => [],
  valorComparable: (clave, valor) => (valor && typeof valor.toDate === 'function' ? valor.toDate().toISOString().slice(0, 10) : String(valor ?? '')),
  validarNegocio: async (valores, { id }) => {
    if (valores.etapa === undefined || !id) return [];
    const actual = await leer('hubux_oportunidades', id);
    if (!actual) return ['La oportunidad ya no existe.'];
    if (!transicionValida(actual.etapa, valores.etapa)) {
      return [`No se puede pasar de «${actual.etapa}» a «${valores.etapa}» (el pipeline solo avanza; Facturado ⇄ Cerrado es la excepción).`];
    }
    return [];
  },
  crear: async (valores, { actor }) => {
    const ref = await db().collection('hubux_oportunidades').add(limpio({
      cliente: valores.cliente,
      tipoEspacio: valores.tipoEspacio,
      etapa: valores.etapa || 'Prospecto',
      valor: valores.valor ?? 0,
      fechaEvento: valores.fechaEvento || '',
      observaciones: valores.observaciones || '',
      contacto: '',
      contactoTelefono: '',
      bitacora: [{ id: `nota_${Date.now()}`, fecha: ahoraIso(), usuario: 'Sistema', comentario: 'Oportunidad creada.' }],
      creadoPor: actor,
      createdAt: ahora(),
      updatedAt: ahoraIso(),
    }));
    return ref.id;
  },
  editar: async (id, cambios) => {
    await db().collection('hubux_oportunidades').doc(id).update({ ...cambios, updatedAt: ahoraIso() });
  },
  eliminar: async (id) => {
    await db().collection('hubux_oportunidades').doc(id).delete();
  },
  bloqueosEliminar: async (id) => {
    const agendamientos = await donde('hubux_agendamientos', 'oportunidadId', id);
    return agendamientos.length ? [`Tiene ${agendamientos.length} agendamiento(s) vinculados y quedarían con una referencia suelta.`] : [];
  },
  dependencias: async () => ['No tiene historial propio: se pierde su bitácora de notas.'],
  etiquetaRegistro: (d) => `de «${d.cliente}»`,
  resumenRegistro: (d) => [
    `Etapa: ${d.etapa || '(sin etapa)'} · Tipo: ${d.tipoEspacio || '(sin tipo)'}`,
    `Valor: ${formatearMonto(d.valor) ?? '$0'} · Fecha del evento: ${d.fechaEvento || '(sin fecha)'}`,
  ],
});

module.exports = { transicionValida, seCruzan, ETAPAS_OPORTUNIDAD, FINALES };

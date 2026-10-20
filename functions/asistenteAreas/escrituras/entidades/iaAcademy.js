// Entidades de IA Academy que el asistente puede escribir: formaciones, sesiones y estudiantes (solo datos académicos).
// Espejo de src/features/ia-academy/data (formacionesStore, sesionesStore, estudiantesStore, calendarioData). Reglas de negocio:
//  · Un estudiante NO se crea desde el chat: su alta exige cédula, teléfono y correo (datos personales que no pasan por el modelo).
//    Tampoco se mueve de formación desde el chat (cambia las listas de sesiones) ni se tocan sus datos de pago.
//  · El valor de una formación (dinero) solo lo cambia quien administra el área, igual que su consulta.
//  · Una sesión no se programa en domingo (el calendario no lo muestra) ni choca con otra del mismo trainer.

const { rangoDeFecha } = require('../../comun');
const { registrarEntidad } = require('../motor');
const { db, ahora, ahoraIso, limpio, leer, donde, esIaAcademy, sinPermiso } = require('./base');

const ESTADOS_FORMACION = ['Pendiente', 'Pagada', 'Pago Parcial', 'Programada', 'Finalizada', 'Cancelada', 'Reprogramada', 'Gratuito'];
const TRAINERS = ['Jorge Cristancho', 'Juan Florez', 'Santiago Laguado', 'Sergio Rojas'];
const ESTADOS_SESION = ['Programada', 'Realizada', 'Cancelada'];
const RESPONSABLES_SESION = [...TRAINERS, 'Sin asignar'];
const ESTADOS_ESTUDIANTE = ['En formación', 'Inscrito', 'Formado', 'Retirado', 'Sin iniciar'];
const PLANES_ESTUDIANTE = ['Odyssey', 'Booster'];
const ROLES_ESTUDIANTE = ['Estratégico', 'Táctico', 'Supervisión', 'Operativo', 'Soporte'];
const MESES_CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

const minutos = (hora) => Number(hora.slice(0, 2)) * 60 + Number(hora.slice(3, 5));
/** "2026-08-24" → "24 ago 2026": así se guarda la fecha de una sesión en la app (formatFechaLarga). */
const fechaSesionTexto = (iso) => {
  const [anio, mes, dia] = iso.split('-').map(Number);
  return `${dia} ${MESES_CORTOS[mes - 1]} ${anio}`;
};
const esDomingo = (iso) => new Date(`${iso}T12:00:00Z`).getUTCDay() === 0;
const claveFormacion = (texto) => String(texto || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

/** Fecha de sesión guardada como texto: se compara por día, como en las consultas. */
const valorComparableSesion = (clave, valor) => (clave === 'fecha' ? (rangoDeFecha(String(valor ?? ''))?.inicio ?? '') : String(valor ?? ''));
const valorVisibleSesion = (clave, valor) => String(valor ?? '(vacío)');

/** Sesiones del mismo trainer el mismo día cuyo horario se cruza con [horaInicio, horaFin). Usa la fecha como texto de la app. */
async function conflictoDeTrainer(responsable, fechaTexto, horaInicio, horaFin, ignorarId) {
  if (responsable === 'Sin asignar') return [];
  const mismas = (await donde('ia_academy_sesiones', 'responsable', responsable))
    .filter((s) => s.id !== ignorarId && s.fecha === fechaTexto && s.estado !== 'Cancelada');
  return mismas.filter((s) => minutos(horaInicio) < minutos(s.horaFin) && minutos(s.horaInicio) < minutos(horaFin))
    .map((s) => `«${s.nombre}» de ${s.horaInicio} a ${s.horaFin}`);
}

// ---------------------------------------------------------------------------------------------
// FORMACIÓN. Alta con los mismos valores iniciales que NuevaFormacionPage (Pendiente, sin cupos ni fechas).
// Las cifras derivadas (fechas, horas y sesiones realizadas, personas actuales, propuesta) no se escriben desde el chat.
// ---------------------------------------------------------------------------------------------
registrarEntidad({
  area: 'ia-academy',
  id: 'formacion',
  etiqueta: 'la formación',
  coleccion: 'ia_academy_formaciones',
  campos: {
    nombre: { tipo: 'texto', etiqueta: 'El nombre', obligatorio: true, min: 3, max: 150 },
    descripcion: { tipo: 'texto_largo', etiqueta: 'La descripción', obligatorio: false, max: 500 },
    estado: { tipo: 'enum', etiqueta: 'El estado', valores: ESTADOS_FORMACION, obligatorio: false },
    tipoOrganizacion: { tipo: 'enum', etiqueta: 'El tipo de organización', valores: ['Natural', 'Empresa'], obligatorio: true },
    empresa: { tipo: 'texto', etiqueta: 'La empresa', obligatorio: false, min: 1, max: 150 },
    plan: { tipo: 'enum', etiqueta: 'El plan', valores: PLANES_ESTUDIANTE, obligatorio: true },
    modalidad: { tipo: 'enum', etiqueta: 'La modalidad', valores: ['Presencial', 'Virtual', 'Híbrida'], obligatorio: false },
    trainer: { tipo: 'enum', etiqueta: 'El trainer', valores: TRAINERS, obligatorio: false },
    dinero: { tipo: 'monto', etiqueta: 'El valor de la formación', obligatorio: true },
    personasCapacidad: { tipo: 'entero', etiqueta: 'La capacidad', obligatorio: true, min: 1, max: 10000 },
    horasTotales: { tipo: 'entero', etiqueta: 'Las horas totales', obligatorio: true, min: 1, max: 10000 },
    sesionesTotales: { tipo: 'entero', etiqueta: 'Las sesiones totales', obligatorio: true, min: 1, max: 1000 },
  },
  editables: ['nombre', 'descripcion', 'estado', 'modalidad', 'trainer', 'personasCapacidad', 'horasTotales', 'sesionesTotales', 'dinero'],
  operaciones: ['crear', 'editar', 'eliminar'],
  permiso: (_op, permisos) => sinPermiso(esIaAcademy(permisos), 'Tu cuenta no puede modificar formaciones desde el chat.'),
  validarNegocio: async (valores, { contexto }) => {
    // Un trainer no cambia el valor económico de la formación: el dato no es suyo para tocar (y no lo ve en las consultas).
    if (contexto && contexto.restringido && (valores.dinero !== undefined)) return ['Solo quien administra el área puede cambiar el valor de la formación.'];
    return [];
  },
  duplicados: async (valores, { id }) => {
    if (valores.nombre === undefined) return [];
    const clave = claveFormacion(valores.nombre);
    const iguales = (await db().collection('ia_academy_formaciones').get()).docs
      .filter((d) => d.id !== id && claveFormacion(d.data().nombre) === clave);
    return iguales.map((d) => `la formación «${d.data().nombre}» (${d.id})`);
  },
  crear: async (valores, { actor }) => {
    const ref = await db().collection('ia_academy_formaciones').add(limpio({
      nombre: valores.nombre,
      descripcion: valores.descripcion || '',
      estado: valores.estado || 'Pendiente',
      tipoOrganizacion: valores.tipoOrganizacion,
      empresa: valores.empresa || '',
      plan: valores.plan,
      modalidad: valores.modalidad || 'Presencial',
      trainer: valores.trainer || '',
      dinero: valores.dinero,
      personasCapacidad: valores.personasCapacidad,
      personasActuales: 0,
      horasTotales: valores.horasTotales,
      horasRealizadas: 0,
      sesionesTotales: valores.sesionesTotales,
      sesionesRealizadas: 0,
      fechaInicio: null,
      fechaFin: null,
      creadoPor: actor,
      createdAt: ahora(),
    }));
    return ref.id;
  },
  editar: async (id, cambios) => {
    await db().collection('ia_academy_formaciones').doc(id).update({ ...cambios, updatedAt: ahoraIso() });
  },
  eliminar: async (id) => {
    await db().collection('ia_academy_formaciones').doc(id).delete();
  },
  // Sin cascada desde el chat: primero hay que resolver sus sesiones y sus estudiantes (ver bloqueosEliminar).
  bloqueosEliminar: async (id) => {
    const [sesiones, estudiantes] = await Promise.all([
      donde('ia_academy_sesiones', 'formacionId', id),
      donde('ia_academy_estudiantes', 'formacionId', id),
    ]);
    const motivos = [];
    if (sesiones.length) motivos.push(`tiene ${sesiones.length} sesión(es)`);
    if (estudiantes.length) motivos.push(`tiene ${estudiantes.length} estudiante(s) inscrito(s)`);
    return motivos.length ? [`La formación ${motivos.join(' y ')}.`] : [];
  },
  dependencias: async () => ['Su archivo de propuesta en Storage no se borra.'],
  etiquetaRegistro: (d) => `«${d.nombre}»`,
  resumenRegistro: (d) => [
    `Tipo: ${d.tipoOrganizacion || '(sin tipo)'} · Plan: ${d.plan || '(sin plan)'}`,
    `Estado: ${d.estado || '(sin estado)'} · Trainer: ${d.trainer || '(sin asignar)'}`,
    `Capacidad: ${d.personasCapacidad ?? '?'} personas · Sesiones: ${d.sesionesTotales ?? '?'}`,
  ],
});

// ---------------------------------------------------------------------------------------------
// SESIÓN. La fecha se guarda como texto («24 ago 2026»), como en la app. No se programa en domingo ni se cruza con otra del trainer.
// Editar una sesión con Outlook sincronizado NO actualiza el evento desde el chat (eso requiere el token de la pantalla).
// ---------------------------------------------------------------------------------------------
registrarEntidad({
  area: 'ia-academy',
  id: 'sesion',
  etiqueta: 'la sesión',
  coleccion: 'ia_academy_sesiones',
  campos: {
    formacionId: { tipo: 'referencia', etiqueta: 'La formación', obligatorio: true, coleccion: 'ia_academy_formaciones', nombreDe: (f) => f.nombre },
    nombre: { tipo: 'texto', etiqueta: 'El nombre', obligatorio: true, min: 3, max: 150 },
    fecha: { tipo: 'fecha', etiqueta: 'La fecha', obligatorio: true },
    horaInicio: { tipo: 'texto', etiqueta: 'La hora de inicio', obligatorio: true, min: 5, max: 5 },
    horaFin: { tipo: 'texto', etiqueta: 'La hora de fin', obligatorio: true, min: 5, max: 5 },
    modalidad: { tipo: 'enum', etiqueta: 'La modalidad', valores: ['Presencial', 'Virtual', 'Híbrida'], obligatorio: true },
    estado: { tipo: 'enum', etiqueta: 'El estado', valores: ESTADOS_SESION, obligatorio: false },
    responsable: { tipo: 'enum', etiqueta: 'El responsable', valores: RESPONSABLES_SESION, obligatorio: true },
    ubicacion: { tipo: 'texto', etiqueta: 'La ubicación', obligatorio: false, min: 1, max: 200 },
    descripcion: { tipo: 'texto_largo', etiqueta: 'La descripción', obligatorio: false, max: 500 },
  },
  editables: ['nombre', 'fecha', 'horaInicio', 'horaFin', 'modalidad', 'estado', 'responsable', 'ubicacion', 'descripcion'],
  operaciones: ['crear', 'editar', 'eliminar'],
  permiso: (_op, permisos) => sinPermiso(esIaAcademy(permisos), 'Tu cuenta no puede modificar sesiones desde el chat.'),
  valorComparable: valorComparableSesion,
  valorVisible: valorVisibleSesion,
  validarNegocio: async (valores, { id }) => {
    const errores = [];
    if (valores.formacionId !== undefined && !(await leer('ia_academy_formaciones', valores.formacionId))) {
      errores.push('La formación indicada no existe.');
    }
    if (valores.fecha !== undefined && esDomingo(valores.fecha)) {
      errores.push('No se programan sesiones en domingo: el calendario no lo muestra.');
    }
    const actual = id ? await leer('ia_academy_sesiones', id) : null;
    const horaInicio = valores.horaInicio ?? actual?.horaInicio;
    const horaFin = valores.horaFin ?? actual?.horaFin;
    const responsable = valores.responsable ?? actual?.responsable;
    const fechaIso = valores.fecha;
    if (valores.horaInicio !== undefined && !HORA.test(valores.horaInicio)) errores.push('La hora de inicio debe tener formato HH:MM (24 horas).');
    if (valores.horaFin !== undefined && !HORA.test(valores.horaFin)) errores.push('La hora de fin debe tener formato HH:MM (24 horas).');
    if (horaInicio && horaFin && HORA.test(horaInicio) && HORA.test(horaFin) && minutos(horaInicio) >= minutos(horaFin)) {
      errores.push('La hora de fin debe ser posterior a la de inicio.');
    }
    const fechaTexto = fechaIso !== undefined ? fechaSesionTexto(fechaIso) : actual?.fecha;
    if (fechaTexto && horaInicio && horaFin && HORA.test(horaInicio) && HORA.test(horaFin)) {
      const choques = await conflictoDeTrainer(responsable, fechaTexto, horaInicio, horaFin, id);
      if (choques.length) errores.push(`${responsable} ya tiene ${choques.join('; ')} en ese horario.`);
    }
    return errores;
  },
  duplicados: async (valores, { id }) => {
    const toca = ['nombre', 'fecha', 'horaInicio', 'formacionId'].some((c) => valores[c] !== undefined);
    if (!toca) return [];
    const actual = id ? await leer('ia_academy_sesiones', id) : null;
    const formacionId = valores.formacionId ?? actual?.formacionId;
    const nombre = valores.nombre ?? actual?.nombre;
    const fechaTexto = valores.fecha !== undefined ? fechaSesionTexto(valores.fecha) : actual?.fecha;
    const horaInicio = valores.horaInicio ?? actual?.horaInicio;
    if (!formacionId || !nombre || !fechaTexto || !horaInicio) return [];
    const iguales = (await donde('ia_academy_sesiones', 'formacionId', formacionId))
      .filter((x) => x.id !== id && claveFormacion(x.nombre) === claveFormacion(nombre) && x.fecha === fechaTexto && x.horaInicio === horaInicio);
    return iguales.map((x) => `la sesión «${x.nombre}» del mismo día y hora (${x.id})`);
  },
  crear: async (valores, { actor }) => {
    const formacion = await leer('ia_academy_formaciones', valores.formacionId);
    const ref = await db().collection('ia_academy_sesiones').add(limpio({
      formacionId: valores.formacionId,
      nombre: valores.nombre,
      descripcion: valores.descripcion || '',
      fecha: fechaSesionTexto(valores.fecha),
      horaInicio: valores.horaInicio,
      horaFin: valores.horaFin,
      modalidad: valores.modalidad,
      estado: valores.estado || 'Programada',
      responsable: valores.responsable,
      ubicacion: valores.ubicacion || '',
      participantesActuales: 0,
      participantesCapacidad: formacion.personasCapacidad ?? 0,
      outlookSincronizado: false,
      creadoPor: actor,
      createdAt: ahora(),
      updatedAt: ahoraIso(),
    }));
    return ref.id;
  },
  editar: async (id, cambios) => {
    const datos = { ...cambios, outlookSincronizado: false, updatedAt: ahoraIso() };
    if (datos.fecha !== undefined) datos.fecha = fechaSesionTexto(datos.fecha);
    await db().collection('ia_academy_sesiones').doc(id).update(datos);
  },
  eliminar: async (id) => {
    // Como sesionesStore: se borran también su bloque de calendario y su asistencia, para no dejar bloqueado el horario del trainer.
    const [bloques, asistencia] = await Promise.all([
      donde('ia_academy_calendario_bloques', 'sesionId', id),
      donde('ia_academy_asistencia', 'sesionId', id),
    ]);
    const lote = db().batch();
    bloques.forEach((b) => lote.delete(db().collection('ia_academy_calendario_bloques').doc(b.id)));
    asistencia.forEach((a) => lote.delete(db().collection('ia_academy_asistencia').doc(a.id)));
    lote.delete(db().collection('ia_academy_sesiones').doc(id));
    await lote.commit();
  },
  dependencias: async (id, doc) => (doc.outlookEventId
    ? ['Tiene un evento en Outlook que el chat no puede borrar: hay que eliminarlo desde la pantalla.']
    : []),
  etiquetaRegistro: (d) => `«${d.nombre}» (${d.fecha || 'sin fecha'}, ${d.horaInicio || '?'}–${d.horaFin || '?'})`,
  resumenRegistro: (d) => [
    `Fecha: ${d.fecha || '(sin fecha)'} de ${d.horaInicio || '?'} a ${d.horaFin || '?'}`,
    `Responsable: ${d.responsable || '(sin responsable)'} · Modalidad: ${d.modalidad || '(sin modalidad)'}`,
    `Estado: ${d.estado || '(sin estado)'}`,
  ],
});

// ---------------------------------------------------------------------------------------------
// ESTUDIANTE. Solo se edita lo académico y se puede eliminar. Sin alta desde el chat (datos personales y de pago).
// ---------------------------------------------------------------------------------------------
registrarEntidad({
  area: 'ia-academy',
  id: 'estudiante',
  etiqueta: 'el estudiante',
  coleccion: 'ia_academy_estudiantes',
  campos: {
    estado: { tipo: 'enum', etiqueta: 'El estado', valores: ESTADOS_ESTUDIANTE, obligatorio: false },
    plan: { tipo: 'enum', etiqueta: 'El plan', valores: PLANES_ESTUDIANTE, obligatorio: false },
    rol: { tipo: 'enum', etiqueta: 'El rol', valores: ROLES_ESTUDIANTE, obligatorio: false },
    cargo: { tipo: 'texto', etiqueta: 'El cargo', obligatorio: false, min: 1, max: 120 },
    empresa: { tipo: 'texto', etiqueta: 'La empresa', obligatorio: false, min: 1, max: 150 },
  },
  editables: ['estado', 'plan', 'rol', 'cargo', 'empresa'],
  operaciones: ['editar', 'eliminar'],
  permiso: (_op, permisos) => sinPermiso(esIaAcademy(permisos), 'Tu cuenta no puede modificar estudiantes desde el chat.'),
  duplicados: async () => [],
  editar: async (id, cambios) => {
    await db().collection('ia_academy_estudiantes').doc(id).update({ ...cambios, updatedAt: ahoraIso() });
  },
  eliminar: async (id) => {
    await db().collection('ia_academy_estudiantes').doc(id).delete();
  },
  // La asistencia y las encuestas guardan copias o referencias; el certificado ya emitido sigue en su PDF. Se avisa, no se bloquea.
  dependencias: async (id) => {
    const asistencia = await donde('ia_academy_asistencia', 'estudianteId', id);
    const avisos = [];
    if (asistencia.length) avisos.push(`Su asistencia (${asistencia.length} registro(s)) se conserva.`);
    avisos.push('Si ya tiene certificado emitido, el PDF entregado sigue vigente pero su código deja de estar en la base.');
    return avisos;
  },
  etiquetaRegistro: (d) => `«${d.nombre}»`,
  resumenRegistro: (d) => [`Estado: ${d.estado || '(sin estado)'}`, `Plan: ${d.plan || '(sin plan)'}`, `Rol: ${d.rol || '(sin rol)'}`],
});

module.exports = { fechaSesionTexto, esDomingo, conflictoDeTrainer, ESTADOS_FORMACION };

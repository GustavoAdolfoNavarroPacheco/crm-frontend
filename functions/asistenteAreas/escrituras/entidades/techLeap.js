// Entidades de Tech Leap que el asistente puede escribir. Los permisos salen del mismo módulo que usa la app (reglasTechLeap.generado).
// Espejo de src/features/tech-leap/data (*Store.ts) y de functions/techLeapAcciones.js. Reglas:
//  · Los cambios de etapa o de estado de oportunidades, vacantes, postulaciones y vinculaciones tienen su propio flujo (motivo y
//    requisitos): NO se editan aquí. Las vinculaciones no se crean ni se editan desde el chat (condiciones económicas y facturación).
//  · Datos personales de candidatos (documento, correo, teléfono): el chat no los crea ni los cambia (no pasan por el modelo).
//  · Eliminar candidatos borra en cascada lo mismo que la app: postulaciones, índice de cédula, datos personales y archivos.

const reglas = require('../../../reglasTechLeap.generado');
const { registrarEntidad } = require('../motor');
const { db, ahora, ahoraIso, limpio, leer, donde, claveNombre, borrarArchivoStorage, registrarHistorialTechLeap, eventosDeCambios, eventoDeEliminacion, eventoEnLote, sinPermiso } = require('./base');

const puedeEditar = (area) => (permisos) => reglas.puedeEscribirTechLeap(area, permisos.roles, permisos.funcion);
const puedeEliminar = (permisos) => reglas.puedeEliminarTechLeap(permisos.roles, permisos.funcion);
const MENSAJE_ESCRITURA = (area) => `Tu función no puede modificar ${area} desde el chat.`;
const MENSAJE_ELIMINAR = 'Solo la función Líderes (o acceso total) puede eliminar desde el chat.';

const MODALIDADES_TRABAJO = ['Presencial', 'Remoto', 'Híbrido'];
const TIPOS_VINCULACION = ['Aprendiz SENA', 'Talent Pool', 'Staffing'];
const CANALES = ['Referido', 'LinkedIn', 'Llamada en frío', 'Feria/Evento', 'Página web', 'Otro'];
const MODALIDADES_OPORTUNIDAD = ['Aprendiz SENA', 'Talent Pool', 'Staffing'];
const ESTADOS_VACANTE = ['Abierta', 'En búsqueda de perfiles', 'Perfiles presentados', 'En evaluación por la empresa', 'Cubierta', 'Pausada', 'Cerrada'];
const ESTADOS_POSTULACION = ['Identificado', 'Preseleccionado', 'Validado', 'Presentado a empresa', 'En entrevista', 'En prueba técnica', 'Seleccionado', 'Vinculado', 'No seleccionado', 'Retirado'];
const PRIORIDADES = ['Baja', 'Media', 'Alta', 'Urgente'];

/** Correo de un responsable: debe ser un usuario del CRM (igual que crear_tarea). */
async function responsableValido(correo) {
  const correoLimpio = String(correo || '').trim().toLowerCase();
  const usuario = await leer('allowed_users', correoLimpio);
  return usuario ? correoLimpio : null;
}

// ---------------------------------------------------------------------------------------------
// OPORTUNIDAD. Solo editar campos del perfil (sin etapa, estado ni valor) y eliminar (doble confirmación). El alta
// requiere un correo de contacto (dato personal): se hace desde la pantalla.
// ---------------------------------------------------------------------------------------------
registrarEntidad({
  area: 'tech-leap',
  id: 'oportunidad',
  etiqueta: 'la oportunidad',
  coleccion: 'tech_leap_oportunidades',
  campos: {
    nombre: { tipo: 'texto', etiqueta: 'El nombre', obligatorio: true, min: 3, max: 150 },
    modalidad: { tipo: 'enum', etiqueta: 'La modalidad', valores: MODALIDADES_OPORTUNIDAD, obligatorio: false },
    canalProspeccion: { tipo: 'enum', etiqueta: 'El canal de prospección', valores: CANALES, obligatorio: false },
    cantidadPerfilesEstimada: { tipo: 'entero', etiqueta: 'La cantidad de perfiles estimada', obligatorio: false, min: 0, max: 10000 },
    contactoNombre: { tipo: 'texto', etiqueta: 'El nombre del contacto', obligatorio: false, min: 2, max: 120 },
  },
  editables: ['nombre', 'modalidad', 'canalProspeccion', 'cantidadPerfilesEstimada', 'contactoNombre'],
  operaciones: ['editar', 'eliminar'],
  permiso: (op, permisos) => (op === 'eliminar'
    ? sinPermiso(puedeEliminar(permisos), MENSAJE_ELIMINAR)
    : sinPermiso(puedeEditar('oportunidades')(permisos), MENSAJE_ESCRITURA('las oportunidades'))),
  duplicados: async () => [],
  editar: async (id, cambios, { actor, antes }) => {
    const lote = db().batch();
    lote.update(db().collection('tech_leap_oportunidades').doc(id), { ...cambios, updatedAt: ahoraIso() });
    // G-05: igual que la app, un evento por campo auditado que cambió, en el mismo lote.
    eventosDeCambios('Oportunidad', id, antes, cambios, actor).forEach((e) => eventoEnLote(lote, e));
    await lote.commit();
  },
  eliminar: async (id, { actor, doc }) => {
    const lote = db().batch();
    lote.delete(db().collection('tech_leap_oportunidades').doc(id));
    lote.delete(db().collection('tech_leap_oportunidades_valores').doc(id));
    eventoEnLote(lote, eventoDeEliminacion('Oportunidad', id, `${doc.nombre} (${doc.empresaNombre})`, actor));
    await lote.commit();
  },
  // Como en la app: las vacantes y vinculaciones con esta oportunidad NO se borran; se avisa de que quedan sueltas.
  dependencias: async (id) => {
    const [vacantes, vinculaciones] = await Promise.all([
      donde('tech_leap_vacantes', 'oportunidadId', id),
      donde('tech_leap_vinculaciones', 'oportunidadId', id),
    ]);
    const avisos = [];
    if (vacantes.length) avisos.push(`Tiene ${vacantes.length} vacante(s) que NO se borran y quedarán sin oportunidad.`);
    if (vinculaciones.length) avisos.push(`Tiene ${vinculaciones.length} vinculación(es) que NO se borran.`);
    return avisos;
  },
  etiquetaRegistro: (d) => `«${d.nombre}» (${d.empresaNombre || 'sin empresa'})`,
  resumenRegistro: (d) => [`Empresa: ${d.empresaNombre || '(sin empresa)'}`, `Etapa: ${d.etapa || '(sin etapa)'}`, `Modalidad: ${d.modalidad || '(sin modalidad)'}`],
});

// ---------------------------------------------------------------------------------------------
// VACANTE. Alta solo si la oportunidad de origen está Ganada (validado aquí, no solo en la pantalla). El salario no se escribe desde el chat.
// ---------------------------------------------------------------------------------------------
registrarEntidad({
  area: 'tech-leap',
  id: 'vacante',
  etiqueta: 'la vacante',
  coleccion: 'tech_leap_vacantes',
  campos: {
    oportunidadId: { tipo: 'referencia', etiqueta: 'La oportunidad de origen', obligatorio: true, coleccion: 'tech_leap_oportunidades', nombreDe: (o) => o.nombre },
    titulo: { tipo: 'texto', etiqueta: 'El título del cargo', obligatorio: true, min: 3, max: 150 },
    perfilRequerido: { tipo: 'texto_largo', etiqueta: 'El perfil requerido', obligatorio: true, min: 3, max: 1000 },
    modalidadTrabajo: { tipo: 'enum', etiqueta: 'La modalidad de trabajo', valores: MODALIDADES_TRABAJO, obligatorio: true },
    tipoVinculacion: { tipo: 'enum', etiqueta: 'El tipo de vinculación', valores: TIPOS_VINCULACION, obligatorio: true },
    fechaEsperadaInicio: { tipo: 'fecha', etiqueta: 'La fecha esperada de inicio', obligatorio: true },
    cantidadVacantes: { tipo: 'entero', etiqueta: 'La cantidad de vacantes', obligatorio: true, min: 1, max: 1000 },
    duracionEstimada: { tipo: 'texto', etiqueta: 'La duración estimada', obligatorio: false, min: 1, max: 120 },
    estado: { tipo: 'enum', etiqueta: 'El estado', valores: ESTADOS_VACANTE, obligatorio: false },
  },
  editables: ['titulo', 'perfilRequerido', 'modalidadTrabajo', 'fechaEsperadaInicio', 'cantidadVacantes', 'duracionEstimada'],
  operaciones: ['crear', 'editar', 'eliminar'],
  permiso: (op, permisos) => (op === 'eliminar'
    ? sinPermiso(puedeEliminar(permisos), MENSAJE_ELIMINAR)
    : sinPermiso(puedeEditar('vacantes')(permisos), MENSAJE_ESCRITURA('las vacantes'))),
  valorComparable: (clave, valor) => (valor && typeof valor.toDate === 'function' ? valor.toDate().toISOString().slice(0, 10) : String(valor ?? '')),
  validarNegocio: async (valores) => {
    if (valores.oportunidadId === undefined) return [];
    const oportunidad = await leer('tech_leap_oportunidades', valores.oportunidadId);
    if (!oportunidad) return ['La oportunidad de origen no existe.'];
    if (oportunidad.etapa !== 'Ganada') return [`La oportunidad «${oportunidad.nombre}» está en «${oportunidad.etapa || 'sin etapa'}»: una vacante solo se crea cuando la oportunidad está Ganada.`];
    return [];
  },
  duplicados: async (valores, { id }) => {
    if (valores.titulo === undefined) return [];
    const actual = id ? await leer('tech_leap_vacantes', id) : null;
    const oportunidadId = valores.oportunidadId ?? actual?.oportunidadId;
    const clave = claveNombre(valores.titulo);
    const iguales = (await donde('tech_leap_vacantes', 'oportunidadId', oportunidadId ?? ''))
      .filter((v) => v.id !== id && claveNombre(v.titulo) === clave);
    return iguales.map((v) => `la vacante «${v.titulo}» (${v.id})`);
  },
  crear: async (valores, { actor }) => {
    const oportunidad = await leer('tech_leap_oportunidades', valores.oportunidadId);
    const ref = await db().collection('tech_leap_vacantes').add(limpio({
      oportunidadId: oportunidad.id,
      empresaId: oportunidad.empresaId || '',
      empresaNombre: oportunidad.empresaNombre || '',
      titulo: valores.titulo,
      perfilRequerido: valores.perfilRequerido,
      modalidadTrabajo: valores.modalidadTrabajo,
      tipoVinculacion: valores.tipoVinculacion,
      fechaEsperadaInicio: valores.fechaEsperadaInicio,
      cantidadVacantes: valores.cantidadVacantes,
      duracionEstimada: valores.duracionEstimada || '',
      estado: valores.estado || 'Abierta',
      responsable: oportunidad.responsable || actor,
      createdAt: ahora(),
      updatedAt: ahoraIso(),
    }));
    await registrarHistorialTechLeap({ entidadTipo: 'Vacante', entidadId: ref.id, accion: 'Creación', valorNuevo: valores.titulo, responsable: actor });
    return ref.id;
  },
  editar: async (id, cambios, { actor, antes }) => {
    const lote = db().batch();
    lote.update(db().collection('tech_leap_vacantes').doc(id), { ...cambios, updatedAt: ahoraIso() });
    eventosDeCambios('Vacante', id, antes, cambios, actor).forEach((e) => eventoEnLote(lote, e));
    await lote.commit();
  },
  eliminar: async (id, { actor, doc }) => {
    const lote = db().batch();
    lote.delete(db().collection('tech_leap_vacantes').doc(id));
    lote.delete(db().collection('tech_leap_vacantes_salario').doc(id));
    eventoEnLote(lote, eventoDeEliminacion('Vacante', id, `${doc.titulo} (${doc.empresaNombre})`, actor));
    await lote.commit();
  },
  dependencias: async (id) => {
    const postulaciones = await donde('tech_leap_postulaciones', 'vacanteId', id);
    return postulaciones.length ? [`Tiene ${postulaciones.length} postulación(es) que NO se borran y quedarán sin vacante.`] : [];
  },
  etiquetaRegistro: (d) => `«${d.titulo}» (${d.empresaNombre || 'sin empresa'})`,
  resumenRegistro: (d) => [`Empresa: ${d.empresaNombre || '(sin empresa)'}`, `Estado: ${d.estado || '(sin estado)'}`, `Vacantes: ${d.cantidadVacantes ?? '?'}`],
});

// ---------------------------------------------------------------------------------------------
// CANDIDATO. Solo se edita el perfil no sensible. El alta y los datos personales NO pasan por el chat.
// Eliminar borra en cascada lo mismo que la app.
// ---------------------------------------------------------------------------------------------
registrarEntidad({
  area: 'tech-leap',
  id: 'candidato',
  etiqueta: 'el candidato',
  coleccion: 'tech_leap_candidatos',
  campos: {
    nombreCompleto: { tipo: 'texto', etiqueta: 'El nombre completo', obligatorio: true, min: 3, max: 150 },
    experiencia: { tipo: 'texto_largo', etiqueta: 'La experiencia', obligatorio: false, max: 1000 },
    habilidadesTecnicas: { tipo: 'texto_largo', etiqueta: 'Las habilidades técnicas', obligatorio: false, max: 1000 },
    disponibilidad: { tipo: 'texto', etiqueta: 'La disponibilidad', obligatorio: false, max: 200 },
    ciudad: { tipo: 'texto', etiqueta: 'La ciudad', obligatorio: false, min: 2, max: 120 },
    experienciaAnios: { tipo: 'entero', etiqueta: 'Los años de experiencia', obligatorio: false, min: 0, max: 60 },
  },
  editables: ['nombreCompleto', 'experiencia', 'habilidadesTecnicas', 'disponibilidad', 'ciudad', 'experienciaAnios'],
  operaciones: ['editar', 'eliminar'],
  permiso: (op, permisos) => (op === 'eliminar'
    ? sinPermiso(puedeEliminar(permisos), MENSAJE_ELIMINAR)
    : sinPermiso(puedeEditar('candidatos')(permisos), MENSAJE_ESCRITURA('los candidatos'))),
  duplicados: async () => [],
  editar: async (id, cambios, { actor, antes }) => {
    const lote = db().batch();
    lote.update(db().collection('tech_leap_candidatos').doc(id), { ...cambios, updatedAt: ahoraIso() });
    // G-05: como actualizarCandidatoTechLeap, un evento por cada campo que cambió, en el mismo lote.
    eventosDeCambios('Candidato', id, antes, cambios, actor).forEach((e) => eventoEnLote(lote, { ...e, accion: 'Actualización de datos' }));
    await lote.commit();
  },
  eliminar: async (id, { actor, doc }) => {
    const datos = (await db().collection('tech_leap_candidatos_datos').doc(String(id)).get()).data() || {};
    // La cédula normalizada es la clave del índice: si no queda nada tras normalizarla, no se borra nada.
    const cedula = reglas.normalizarDocumentoCandidato(String(datos.documento || ''));
    if (!cedula) throw new Error('No se puede eliminar: faltan los datos personales del candidato.');
    // El índice solo se borra si todavía apunta a este candidato (la cédula pudo quedar asignada a otro).
    const refIndice = db().collection('tech_leap_candidatos_cedulas').doc(cedula);
    const indice = await refIndice.get();
    const apuntaAEste = indice.exists && (indice.data() || {}).candidatoId === String(id);
    const postulaciones = await db().collection('tech_leap_postulaciones').where('candidatoId', '==', id).get();
    for (let i = 0; i < postulaciones.docs.length; i += 400) {
      const lote = db().batch();
      postulaciones.docs.slice(i, i + 400).forEach((d) => lote.delete(d.ref));
      await lote.commit();
    }
    await borrarArchivoStorage(datos.hojaVidaUrl);
    await Promise.all((datos.soportes || []).map((x) => borrarArchivoStorage(x.url)));
    const lote = db().batch();
    if (apuntaAEste) lote.delete(refIndice);
    lote.delete(db().collection('tech_leap_candidatos_datos').doc(String(id)));
    lote.delete(db().collection('tech_leap_candidatos').doc(String(id)));
    eventoEnLote(lote, eventoDeEliminacion('Candidato', String(id), doc.nombreCompleto, actor));
    await lote.commit();
  },
  bloqueosEliminar: async (id, doc) => {
    const datos = (await db().collection('tech_leap_candidatos_datos').doc(String(id)).get()).data() || {};
    return reglas.normalizarDocumentoCandidato(String(datos.documento || ''))
      ? []
      : ['Faltan sus datos personales: no se puede eliminar de forma segura desde el chat.'];
  },
  dependencias: async (id) => {
    const vinculaciones = await donde('tech_leap_vinculaciones', 'candidatoId', id);
    const postulaciones = await donde('tech_leap_postulaciones', 'candidatoId', id);
    const avisos = [`Se eliminan sus ${postulaciones.length} postulación(es), su hoja de vida y sus soportes.`];
    if (vinculaciones.length) avisos.push(`Tiene ${vinculaciones.length} vinculación(es) que NO se borran.`);
    return avisos;
  },
  etiquetaRegistro: (d) => `«${d.nombreCompleto}»`,
  resumenRegistro: (d) => [`Ciudad: ${d.ciudad || '(sin ciudad)'}`, `Experiencia: ${d.experienciaAnios ?? '?'} año(s)`, `Disponibilidad: ${d.disponibilidad || '(sin dato)'}`],
});

// ---------------------------------------------------------------------------------------------
// VINCULACIÓN. Solo ELIMINAR: crear y editar tocan condiciones económicas y facturación (se hace en la pantalla).
// ---------------------------------------------------------------------------------------------
registrarEntidad({
  area: 'tech-leap',
  id: 'vinculacion',
  etiqueta: 'la vinculación',
  coleccion: 'tech_leap_vinculaciones',
  campos: {
    candidatoNombre: { tipo: 'texto', etiqueta: 'El candidato', obligatorio: false },
  },
  editables: [],
  operaciones: ['eliminar'],
  permiso: (_op, permisos) => sinPermiso(puedeEliminar(permisos), MENSAJE_ELIMINAR),
  duplicados: async () => [],
  eliminar: async (id, { actor, doc }) => {
    const lote = db().batch();
    lote.delete(db().collection('tech_leap_vinculaciones').doc(id));
    lote.delete(db().collection('tech_leap_vinculaciones_valores').doc(id));
    eventoEnLote(lote, eventoDeEliminacion('Vinculacion', id, `${doc.candidatoNombre} · ${doc.vacanteTitulo} (${doc.empresaNombre})`, actor));
    await lote.commit();
  },
  dependencias: async () => ['Sus facturas y documentos de formalización NO se borran.'],
  etiquetaRegistro: (d) => `de ${d.candidatoNombre || 'un candidato'} con ${d.empresaNombre || 'una empresa'}`,
  resumenRegistro: (d) => [`Vacante: ${d.vacanteTitulo || '(sin vacante)'}`, `Estado: ${d.estado || '(sin estado)'}`],
});

// ---------------------------------------------------------------------------------------------
// POSTULACIÓN. Alta con candidato y vacante existentes, sin repetir el par. Los cambios de estado tienen su propio flujo.
// ---------------------------------------------------------------------------------------------
registrarEntidad({
  area: 'tech-leap',
  id: 'postulacion',
  etiqueta: 'la postulación',
  coleccion: 'tech_leap_postulaciones',
  campos: {
    candidatoId: { tipo: 'referencia', etiqueta: 'El candidato', obligatorio: true, coleccion: 'tech_leap_candidatos', nombreDe: (c) => c.nombreCompleto, mostrarOpciones: false },
    vacanteId: { tipo: 'referencia', etiqueta: 'La vacante', obligatorio: true, coleccion: 'tech_leap_vacantes', nombreDe: (v) => v.titulo },
    estado: { tipo: 'enum', etiqueta: 'El estado', valores: ESTADOS_POSTULACION, obligatorio: false },
  },
  editables: [],
  operaciones: ['crear', 'eliminar'],
  // Crear y eliminar una postulación: quien puede escribir en postulaciones (Operativo, Líderes o acceso total), como en firestore.rules.
  permiso: (_op, permisos) => sinPermiso(puedeEditar('postulaciones')(permisos), MENSAJE_ESCRITURA('las postulaciones')),
  validarNegocio: async (valores) => {
    const errores = [];
    if (valores.candidatoId !== undefined && !(await leer('tech_leap_candidatos', valores.candidatoId))) errores.push('El candidato indicado no existe.');
    if (valores.vacanteId !== undefined && !(await leer('tech_leap_vacantes', valores.vacanteId))) errores.push('La vacante indicada no existe.');
    return errores;
  },
  duplicados: async (valores) => {
    if (valores.candidatoId === undefined || valores.vacanteId === undefined) return [];
    const mismas = await donde('tech_leap_postulaciones', 'candidatoId', valores.candidatoId);
    return mismas.filter((p) => p.vacanteId === valores.vacanteId).map((p) => `esa persona ya está postulada a esa vacante (${p.id})`);
  },
  crear: async (valores, { actor }) => {
    const [candidato, vacante] = await Promise.all([leer('tech_leap_candidatos', valores.candidatoId), leer('tech_leap_vacantes', valores.vacanteId)]);
    const ref = await db().collection('tech_leap_postulaciones').add(limpio({
      candidatoId: candidato.id,
      candidatoNombre: candidato.nombreCompleto || '',
      vacanteId: vacante.id,
      vacanteTitulo: vacante.titulo || '',
      empresaNombre: vacante.empresaNombre || '',
      estado: valores.estado || 'Identificado',
      historialEstados: [],
      fechaPostulacion: ahoraIso(),
      creadoPor: actor,
      createdAt: ahora(),
    }));
    return ref.id;
  },
  eliminar: async (id, { actor, doc }) => {
    const lote = db().batch();
    lote.delete(db().collection('tech_leap_postulaciones').doc(id));
    eventoEnLote(lote, eventoDeEliminacion('Postulacion', id, `${doc.candidatoNombre} → ${doc.vacanteTitulo} (${doc.empresaNombre})`, actor));
    await lote.commit();
  },
  dependencias: async (id) => {
    const vinculaciones = await donde('tech_leap_vinculaciones', 'postulacionId', id);
    return vinculaciones.length ? [`Tiene ${vinculaciones.length} vinculación(es) que quedarán apuntando a una postulación inexistente.`] : [];
  },
  etiquetaRegistro: (d) => `de ${d.candidatoNombre || 'un candidato'} a «${d.vacanteTitulo || 'una vacante'}»`,
  resumenRegistro: (d) => [`Estado: ${d.estado || '(sin estado)'}`, `Empresa: ${d.empresaNombre || '(sin empresa)'}`],
});

// ---------------------------------------------------------------------------------------------
// TAREA. El alta ya existe (crear_tarea); aquí se edita y se elimina. Estado: su propio cambio (cambiar_estado_tarea).
// ---------------------------------------------------------------------------------------------
registrarEntidad({
  area: 'tech-leap',
  id: 'tarea',
  etiqueta: 'la tarea',
  coleccion: 'tech_leap_tareas',
  campos: {
    titulo: { tipo: 'texto', etiqueta: 'El título', obligatorio: true, min: 3, max: 150 },
    descripcion: { tipo: 'texto_largo', etiqueta: 'La descripción', obligatorio: false, max: 1000 },
    prioridad: { tipo: 'enum', etiqueta: 'La prioridad', valores: PRIORIDADES, obligatorio: false },
    fechaVencimiento: { tipo: 'fecha', etiqueta: 'La fecha de vencimiento', obligatorio: false },
    responsable: { tipo: 'correo', etiqueta: 'El responsable', obligatorio: false },
  },
  editables: ['titulo', 'descripcion', 'prioridad', 'fechaVencimiento', 'responsable'],
  operaciones: ['editar', 'eliminar'],
  permiso: () => null,
  validarNegocio: async (valores) => {
    if (valores.responsable === undefined) return [];
    return (await responsableValido(valores.responsable)) ? [] : [`No existe un usuario con el correo ${valores.responsable}.`];
  },
  duplicados: async () => [],
  editar: async (id, cambios) => {
    await db().collection('tech_leap_tareas').doc(id).update({ ...cambios, updatedAt: ahoraIso() });
  },
  eliminar: async (id) => {
    await db().collection('tech_leap_tareas').doc(id).delete();
  },
  dependencias: async () => [],
  etiquetaRegistro: (d) => `«${d.titulo}» (responsable: ${d.responsable || 'sin responsable'})`,
  resumenRegistro: (d) => [`Estado: ${d.estado || '(sin estado)'}`, `Prioridad: ${d.prioridad || '(sin prioridad)'}`, `Vence: ${d.fechaVencimiento || '(sin fecha)'}`],
});

module.exports = { responsableValido };

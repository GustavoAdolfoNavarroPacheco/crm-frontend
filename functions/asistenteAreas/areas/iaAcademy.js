// Área IA Academy del asistente: formaciones, sesiones y estudiantes. SOLO lectura.
//
// Alcance dentro del área (espejo de src/features/ia-academy/data/trainerScope.ts): un administrador (acceso total, marca
// `adminUsuariosIaAcademy` o rol Admin en ia_academy_usuarios) ve todo; cualquier otra persona del área es un Trainer y SOLO ve sus
// formaciones, y con ellas sus sesiones y estudiantes. Si no se puede saber de quién es cada formación, no ve ninguna (lo seguro).
//
// Los datos personales de los estudiantes (cédula, teléfono, correo, datos de pago) NO se entregan al modelo en ningún caso.

const {
  normalizarTexto, contiene, contarPor, limitar, formatearMonto, herramienta, textoParam, HERRAMIENTA_NO_REQUIERE_DATOS,
} = require('../comun');

const ID = 'ia-academy';
// `ia_academy_usuarios` solo se lee para saber si quien escribe es Admin o Trainer.
const COLECCIONES = ['ia_academy_formaciones', 'ia_academy_sesiones', 'ia_academy_estudiantes', 'ia_academy_usuarios'];
const ROLES_ACCESO_TOTAL = ['dev', 'ceo', 'coordinador-operaciones'];

const HERRAMIENTAS = [
  HERRAMIENTA_NO_REQUIERE_DATOS,
  herramienta(
    'resumen_general',
    'Devuelve las cifras EXACTAS de lo que la persona puede ver (no una muestra): formaciones (total y por estado), sesiones (total y por estado) y estudiantes (total y por estado). Úsala para "¿cómo vamos?", cuántos hay o totales generales.',
  ),
  herramienta(
    'buscar_formaciones',
    'Busca formaciones por nombre, estado, trainer, empresa o modalidad. Sin filtros devuelve todas las que la persona puede ver.',
    {
      texto: textoParam('Parte del nombre de la formación.'),
      estado: textoParam('Estado de la formación (p. ej. Programada, En curso, Finalizada).'),
      trainer: textoParam('Parte del nombre del trainer.'),
      empresa: textoParam('Parte del nombre de la empresa.'),
      modalidad: textoParam('Modalidad (p. ej. Presencial, Virtual).'),
    },
  ),
  herramienta(
    'buscar_sesiones',
    'Busca sesiones de las formaciones por formación, estado, responsable o fecha. La fecha de cada sesión está guardada como texto, p. ej. "1 sept 2026".',
    {
      formacion: textoParam('Parte del nombre de la formación a la que pertenece la sesión.'),
      estado: textoParam('Estado de la sesión: Programada, Realizada o Cancelada.'),
      responsable: textoParam('Parte del nombre del responsable.'),
      fecha: textoParam('Texto de la fecha tal como se guarda, p. ej. "sept 2026" o "1 sept".'),
    },
  ),
  herramienta(
    'buscar_estudiantes',
    'Busca estudiantes por nombre, formación, estado o empresa. Devuelve solo datos académicos; no tienes acceso a documentos, teléfonos, correos ni pagos.',
    {
      texto: textoParam('Parte del nombre del estudiante.'),
      formacion: textoParam('Parte del nombre de la formación.'),
      estado: textoParam('Estado del estudiante (p. ej. Inscrito, En formación, Finalizado).'),
      empresa: textoParam('Parte del nombre de la empresa.'),
    },
  ),
];

/** Nombres equivalentes: igual o uno contenido en el otro (mismo criterio flexible que trainerScope.ts), con un mínimo para no
 * emparejar fragmentos de una letra. */
function mismoNombre(a, b) {
  const x = normalizarTexto(a);
  const y = normalizarTexto(b);
  if (x.length < 3 || y.length < 3) return false;
  return x === y || x.includes(y) || y.includes(x);
}

/**
 * Quién es quien pregunta dentro del área. Devuelve `{ restringido, trainerNombre }`.
 * `usuario` es su documento de allowed_users (roles, nombre y marcas).
 */
async function resolverContexto(usuario, leer) {
  const roles = Array.isArray(usuario.roles) ? usuario.roles : [];
  if (roles.some((r) => ROLES_ACCESO_TOTAL.includes(r)) || usuario.adminUsuariosIaAcademy === true) {
    return { restringido: false, trainerNombre: null };
  }
  const correo = normalizarTexto(usuario.email);
  const registro = (await leer('ia_academy_usuarios')).find((u) => normalizarTexto(u.correo) === correo);
  if (registro && registro.rol === 'Admin') return { restringido: false, trainerNombre: null };
  return { restringido: true, trainerNombre: (registro && registro.nombre) || usuario.nombre || null };
}

/** Formaciones que la persona puede ver según su alcance. */
function formacionesVisibles(formaciones, contexto) {
  if (!contexto.restringido) return formaciones;
  if (!contexto.trainerNombre) return [];
  return formaciones.filter((f) => mismoNombre(f.trainer, contexto.trainerNombre));
}

async function cargarAlcance(leer, contexto) {
  const formaciones = formacionesVisibles(await leer('ia_academy_formaciones'), contexto);
  const ids = new Set(formaciones.map((f) => f.id));
  const porId = new Map(formaciones.map((f) => [f.id, f]));
  /** Para un trainer, sesiones y estudiantes solo cuentan si son de sus formaciones; un administrador ve todo. */
  const visible = (formacionId) => !contexto.restringido || (formacionId && ids.has(formacionId));
  return { formaciones, porId, visible };
}

const avisoAlcance = (contexto) => (contexto.restringido
  ? { alcance: 'Solo ves las formaciones donde eres el trainer, con sus sesiones y estudiantes; no tienes permiso para ver las demás.' }
  : {});

async function resumenGeneral(leer, contexto) {
  const { formaciones, visible } = await cargarAlcance(leer, contexto);
  const [sesiones, estudiantes] = await Promise.all([
    leer('ia_academy_sesiones').then((l) => l.filter((s) => visible(s.formacionId))),
    leer('ia_academy_estudiantes').then((l) => l.filter((e) => visible(e.formacionId))),
  ]);
  return {
    formaciones_total: formaciones.length,
    formaciones_por_estado: contarPor(formaciones, { estado: (f) => f.estado }).estado,
    sesiones_total: sesiones.length,
    sesiones_por_estado: contarPor(sesiones, { estado: (s) => s.estado }).estado,
    estudiantes_total: estudiantes.length,
    estudiantes_por_estado: contarPor(estudiantes, { estado: (e) => e.estado }).estado,
    ...avisoAlcance(contexto),
  };
}

async function buscarFormaciones({ texto, estado, trainer, empresa, modalidad }, leer, contexto) {
  const { formaciones } = await cargarAlcance(leer, contexto);
  const lista = formaciones
    .filter((f) => (!texto || contiene(f.nombre, texto))
      && (!estado || contiene(f.estado, estado))
      && (!trainer || contiene(f.trainer, trainer))
      && (!empresa || contiene(f.empresa, empresa))
      && (!modalidad || contiene(f.modalidad, modalidad)))
    .map((f) => ({
      nombre: f.nombre,
      estado: f.estado,
      tipo: f.tipoOrganizacion,
      empresa: f.empresa || null,
      plan: f.plan,
      modalidad: f.modalidad || null,
      trainer: f.trainer || null,
      fechaInicio: f.fechaInicio || null,
      fechaFin: f.fechaFin || null,
      horas: `${f.horasRealizadas ?? 0} de ${f.horasTotales ?? 0}`,
      sesiones: `${f.sesionesRealizadas ?? 0} de ${f.sesionesTotales ?? 0}`,
      personas: `${f.personasActuales ?? 0} de ${f.personasCapacidad ?? 0}`,
      // El valor económico solo lo ve quien administra el área.
      ...(contexto.restringido ? {} : { valor: formatearMonto(f.dinero) }),
    }));
  return limitar(lista, { estado: (f) => f.estado, trainer: (f) => f.trainer }, avisoAlcance(contexto));
}

async function buscarSesiones({ formacion, estado, responsable, fecha }, leer, contexto) {
  const { porId, visible } = await cargarAlcance(leer, contexto);
  const sesiones = (await leer('ia_academy_sesiones')).filter((s) => visible(s.formacionId));
  // Una sesión de una formación que ya no existe no tiene nombre de formación: solo un administrador la ve así.
  const lista = sesiones
    .map((s) => ({ ...s, _formacion: porId.has(s.formacionId) ? porId.get(s.formacionId).nombre : null }))
    .filter((s) => (!formacion || contiene(s._formacion, formacion))
      && (!estado || contiene(s.estado, estado))
      && (!responsable || contiene(s.responsable, responsable))
      && (!fecha || contiene(s.fecha, fecha)))
    .map((s) => ({
      nombre: s.nombre,
      formacion: s._formacion,
      estado: s.estado,
      modalidad: s.modalidad,
      fecha: s.fecha,
      horaInicio: s.horaInicio,
      horaFin: s.horaFin,
      responsable: s.responsable,
      ubicacion: s.ubicacion,
      participantes: `${s.participantesActuales ?? 0} de ${s.participantesCapacidad ?? 0}`,
    }));
  return limitar(lista, { estado: (s) => s.estado }, avisoAlcance(contexto));
}

async function buscarEstudiantes({ texto, formacion, estado, empresa }, leer, contexto) {
  const { visible } = await cargarAlcance(leer, contexto);
  const estudiantes = (await leer('ia_academy_estudiantes')).filter((e) => visible(e.formacionId));
  // Solo campos académicos: cédula, teléfono, correo y datos de pago se descartan aquí, antes de que nada llegue al modelo.
  const lista = estudiantes
    .filter((e) => (!texto || contiene(e.nombre, texto))
      && (!formacion || contiene(e.formacionNombre, formacion))
      && (!estado || contiene(e.estado, estado))
      && (!empresa || contiene(e.empresa, empresa) || contiene(e.subCompania, empresa)))
    .map((e) => ({
      nombre: e.nombre,
      empresa: e.empresa || null,
      subCompania: e.subCompania || null,
      estado: e.estado,
      plan: e.plan,
      formacion: e.formacionNombre || null,
      inscritoDesde: e.inscritoDesde || null,
      fechaFinalizacion: e.fechaFinalizacion || null,
      cargo: e.cargo || null,
    }));
  return limitar(lista, { estado: (e) => e.estado, formacion: (e) => e.formacion }, avisoAlcance(contexto));
}

async function ejecutar(nombre, args, contexto, leer) {
  switch (nombre) {
    case 'no_requiere_datos': return { ok: true };
    case 'resumen_general': return resumenGeneral(leer, contexto);
    case 'buscar_formaciones': return buscarFormaciones(args, leer, contexto);
    case 'buscar_sesiones': return buscarSesiones(args, leer, contexto);
    case 'buscar_estudiantes': return buscarEstudiantes(args, leer, contexto);
    default: return { error: `Herramienta desconocida: ${nombre}` };
  }
}

module.exports = {
  id: ID,
  nombre: 'IA Academy',
  rolesPropios: ['ia-academy'],
  colecciones: COLECCIONES,
  alcance: 'formaciones, sesiones y estudiantes',
  ejemplosFueraDeAlcance: 'proyectos, facturas, espacios, agendamientos u oportunidades de otras áreas',
  herramientas: HERRAMIENTAS,
  resolverContexto,
  ejecutar,
};

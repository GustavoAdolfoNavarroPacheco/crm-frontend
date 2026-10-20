// Área IA Academy del asistente: formaciones, sesiones y estudiantes. SOLO lectura.
//
// Alcance dentro del área (espejo de src/features/ia-academy/data/trainerScope.ts): un administrador (acceso total, marca
// `adminUsuariosIaAcademy` o rol Admin en ia_academy_usuarios) ve todo; cualquier otra persona del área es un Trainer y SOLO ve sus
// formaciones, y con ellas sus sesiones y estudiantes. Si no se puede saber de quién es cada formación, no ve ninguna (lo seguro).
//
// Los datos personales de los estudiantes (cédula, teléfono, correo) y sus montos y métodos de pago NO se entregan al modelo en ningún caso.
// La única parte del pago que sale es el ESTADO (Pagado, Pendiente, Parcial, Vencido), y solo a quien administra el área (decisión de política).

const {
  normalizarTexto, contiene, contarPor, limitar, formatearMonto, herramienta, textoParam, HERRAMIENTA_NO_REQUIERE_DATOS,
  numeroDeCampo, limiteDeMonto, enRangoMonto, rangoDeFecha, limitesDeFecha, enRangoFechas, ordenarLista, parametroOrden, ordenaPorValor,
} = require('../comun');
const { herramientasDeEscritura } = require('../escrituras');

const ID = 'ia-academy';
// `ia_academy_usuarios` solo se lee para saber si quien escribe es Admin o Trainer.
const COLECCIONES = ['ia_academy_formaciones', 'ia_academy_sesiones', 'ia_academy_estudiantes', 'ia_academy_usuarios'];
const ROLES_ACCESO_TOTAL = ['dev', 'ceo', 'coordinador-operaciones'];

const HERRAMIENTAS_CONSULTA = [
  HERRAMIENTA_NO_REQUIERE_DATOS,
  herramienta(
    'resumen_general',
    'Devuelve las cifras EXACTAS de lo que la persona puede ver (no una muestra): formaciones (total y por estado), sesiones (total y por estado) y estudiantes (total y por estado). Úsala para "¿cómo vamos?", cuántos hay o totales generales.',
  ),
  herramienta(
    'buscar_formaciones',
    'Busca formaciones por nombre, estado, trainer, empresa, modalidad, rango de fechas de inicio o rango de valor. Sin filtros devuelve todas las que la persona puede ver.',
    {
      texto: textoParam('Parte del nombre de la formación.'),
      estado: textoParam('Estado de la formación (p. ej. Programada, En curso, Finalizada).'),
      trainer: textoParam('Parte del nombre del trainer.'),
      empresa: textoParam('Parte del nombre de la empresa.'),
      modalidad: textoParam('Modalidad (p. ej. Presencial, Virtual).'),
      desde: textoParam('Fecha de inicio de la formación desde esta fecha, formato YYYY-MM-DD.'),
      hasta: textoParam('Fecha de inicio de la formación hasta esta fecha, formato YYYY-MM-DD.'),
      valor_min: textoParam('Valor mínimo de la formación en pesos, solo el número. Solo lo puede usar quien administra el área.'),
      valor_max: textoParam('Valor máximo de la formación en pesos, solo el número. Solo lo puede usar quien administra el área.'),
      orden: parametroOrden('Cómo ordenar: mas_reciente o mas_antiguo (por fecha de inicio); mayor_valor o menor_valor (solo quien administra el área). Sin orden, el de los datos.'),
    },
  ),
  herramienta(
    'buscar_sesiones',
    'Busca sesiones de las formaciones por formación, estado, responsable, fecha o rango de fechas. La fecha de cada sesión está guardada como texto, p. ej. "1 sept 2026".',
    {
      formacion: textoParam('Parte del nombre de la formación a la que pertenece la sesión.'),
      estado: textoParam('Estado de la sesión: Programada, Realizada o Cancelada.'),
      responsable: textoParam('Parte del nombre del responsable.'),
      fecha: textoParam('Texto de la fecha tal como se guarda, p. ej. "sept 2026" o "1 sept".'),
      desde: textoParam('Sesiones desde esta fecha, formato YYYY-MM-DD.'),
      hasta: textoParam('Sesiones hasta esta fecha, formato YYYY-MM-DD.'),
      orden: parametroOrden('Por fecha de la sesión: mas_reciente o mas_antiguo. Sin orden, el de los datos.', ['mas_reciente', 'mas_antiguo']),
    },
  ),
  herramienta(
    'buscar_estudiantes',
    'Busca estudiantes por nombre, formación, estado, empresa, estado de pago o fecha de inscripción. Devuelve datos académicos y, solo si quien pregunta administra el área, el estado de pago. No tienes acceso a documentos, teléfonos, correos, ni a valores o métodos de pago.',
    {
      texto: textoParam('Parte del nombre del estudiante.'),
      formacion: textoParam('Parte del nombre de la formación.'),
      estado: textoParam('Estado del estudiante (p. ej. Inscrito, En formación, Finalizado).'),
      empresa: textoParam('Parte del nombre de la empresa.'),
      estado_pago: { type: 'string', enum: ['Pendiente', 'Pagado', 'Parcial', 'Vencido'], description: 'Estado del pago del estudiante. Solo lo puede usar quien administra el área.' },
      desde: textoParam('Inscritos desde esta fecha, formato YYYY-MM-DD.'),
      hasta: textoParam('Inscritos hasta esta fecha, formato YYYY-MM-DD.'),
      orden: parametroOrden('Por fecha de inscripción: mas_reciente o mas_antiguo. Sin orden, el de los datos.', ['mas_reciente', 'mas_antiguo']),
    },
  ),
];

// Consultas y escrituras (crear, editar, eliminar): las escrituras solo PROPONEN; la persona confirma con botones.
const HERRAMIENTAS = [...HERRAMIENTAS_CONSULTA, ...herramientasDeEscritura(ID)];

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

/** Mensaje cuando un trainer pide filtrar u ordenar por valor económico: no se filtra por algo que no puede ver. */
const MENSAJE_SOLO_ADMIN_VALOR = 'Solo quien administra el área puede filtrar u ordenar por valor económico.';
const MENSAJE_SOLO_ADMIN_PAGO = 'Solo quien administra el área puede consultar el estado de pago de los estudiantes.';

async function buscarFormaciones({ texto, estado, trainer, empresa, modalidad, desde, hasta, valor_min: min, valor_max: max, orden }, leer, contexto) {
  const { formaciones } = await cargarAlcance(leer, contexto);
  const fechas = limitesDeFecha(desde, hasta);
  const valorMin = limiteDeMonto(min);
  const valorMax = limiteDeMonto(max);
  if (contexto.restringido && (valorMin !== null || valorMax !== null || ordenaPorValor(orden))) throw new Error(MENSAJE_SOLO_ADMIN_VALOR);
  const filtradas = formaciones
    .filter((f) => (!texto || contiene(f.nombre, texto))
      && (!estado || contiene(f.estado, estado))
      && (!trainer || contiene(f.trainer, trainer))
      && (!empresa || contiene(f.empresa, empresa))
      && (!modalidad || contiene(f.modalidad, modalidad))
      && enRangoFechas(rangoDeFecha(f.fechaInicio), fechas.desde, fechas.hasta)
      && enRangoMonto(f.dinero, valorMin, valorMax));
  const lista = ordenarLista(filtradas, orden, { fecha: (f) => rangoDeFecha(f.fechaInicio)?.inicio, valor: (f) => numeroDeCampo(f.dinero) })
    .map((f) => ({
      id: f.id,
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

async function buscarSesiones({ formacion, estado, responsable, fecha, desde, hasta, orden }, leer, contexto) {
  const { porId, visible } = await cargarAlcance(leer, contexto);
  const fechas = limitesDeFecha(desde, hasta);
  const sesiones = (await leer('ia_academy_sesiones')).filter((s) => visible(s.formacionId));
  // Una sesión de una formación que ya no existe no tiene nombre de formación: solo un administrador la ve así.
  const filtradas = sesiones
    .map((s) => ({ ...s, _formacion: porId.has(s.formacionId) ? porId.get(s.formacionId).nombre : null }))
    .filter((s) => (!formacion || contiene(s._formacion, formacion))
      && (!estado || contiene(s.estado, estado))
      && (!responsable || contiene(s.responsable, responsable))
      && (!fecha || contiene(s.fecha, fecha))
      && enRangoFechas(rangoDeFecha(s.fecha), fechas.desde, fechas.hasta));
  const lista = ordenarLista(filtradas, orden, { fecha: (s) => rangoDeFecha(s.fecha)?.inicio })
    .map((s) => ({
      id: s.id,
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

async function buscarEstudiantes({ texto, formacion, estado, empresa, estado_pago: estadoPago, desde, hasta, orden }, leer, contexto) {
  const { visible } = await cargarAlcance(leer, contexto);
  const fechas = limitesDeFecha(desde, hasta);
  // El estado de pago lo ve solo quien administra el área: un trainer no puede filtrar por él (no se devuelve ninguna cifra).
  if (contexto.restringido && estadoPago) throw new Error(MENSAJE_SOLO_ADMIN_PAGO);
  const estudiantes = (await leer('ia_academy_estudiantes')).filter((e) => visible(e.formacionId));
  // Solo campos académicos y el estado de pago: cédula, teléfono, correo, valor y método de pago se descartan aquí, antes de que nada llegue al modelo.
  const filtrados = estudiantes
    .filter((e) => (!texto || contiene(e.nombre, texto))
      && (!formacion || contiene(e.formacionNombre, formacion))
      && (!estado || contiene(e.estado, estado))
      && (!empresa || contiene(e.empresa, empresa) || contiene(e.subCompania, empresa))
      && (!estadoPago || contiene(e.estadoPago, estadoPago))
      && enRangoFechas(rangoDeFecha(e.inscritoDesde), fechas.desde, fechas.hasta));
  const lista = ordenarLista(filtrados, orden, { fecha: (e) => rangoDeFecha(e.inscritoDesde)?.inicio })
    .map((e) => ({
      id: e.id,
      nombre: e.nombre,
      empresa: e.empresa || null,
      subCompania: e.subCompania || null,
      estado: e.estado,
      plan: e.plan,
      formacion: e.formacionNombre || null,
      inscritoDesde: e.inscritoDesde || null,
      fechaFinalizacion: e.fechaFinalizacion || null,
      cargo: e.cargo || null,
      // Solo el estado de pago, y solo a quien administra el área: nunca el valor pagado ni el método.
      ...(contexto.restringido ? {} : { estado_pago: e.estadoPago || null }),
    }));
  const criterios = { estado: (e) => e.estado, formacion: (e) => e.formacion };
  if (!contexto.restringido) criterios.estado_pago = (e) => e.estado_pago;
  return limitar(lista, criterios, avisoAlcance(contexto));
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

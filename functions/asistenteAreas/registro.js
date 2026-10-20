// Registro de las áreas que tienen asistente. Cada área declara SU lista cerrada de colecciones, SUS herramientas y su alcance;
// el núcleo (nucleo.js) es el mismo para todas y nunca mezcla datos entre ellas.

const fullservice = require('./areas/fullservice');
const iaAcademy = require('./areas/iaAcademy');
const hubux = require('./areas/hubux');

/** Quien supervisa todas las áreas (mismo criterio que hasFullAccess() en firestore.rules y permissions.ts). */
const ROLES_ACCESO_TOTAL = ['dev', 'ceo', 'coordinador-operaciones'];

const AREAS = {
  [fullservice.id]: fullservice,
  [iaAcademy.id]: iaAcademy,
  [hubux.id]: hubux,
};

/**
 * Las cuatro áreas que alimentan a Orbit: las tres de arriba (con herramientas propias en este módulo) y Tech Leap, cuyo asistente vive en
 * techLeapAssistant.js. Orbit es UN solo asistente general (ver orbit.js): según los roles de quien escribe, consulta una o varias de estas
 * áreas. Solo las tres primeras pasan por el motor de nucleo.js.
 */
const AREAS_ORBIT = {
  [fullservice.id]: fullservice,
  [iaAcademy.id]: iaAcademy,
  'tech-leap': { id: 'tech-leap', nombre: 'Tech Leap', alcance: 'empresas, oportunidades, vacantes, candidatos, postulaciones, vinculaciones y tareas', rolesPropios: ['tech-leap'] },
  [hubux.id]: hubux,
};

/**
 * Orbit, el asistente general: el número de WhatsApp y las preferencias (nombre del agente, apodo y tono) son de la persona, no de un área.
 * Entra quien tenga acceso a CUALQUIERA de las cuatro áreas.
 */
const ORBIT = {
  id: 'orbit',
  nombre: 'Orbit',
  rolesPropios: Object.values(AREAS_ORBIT).flatMap((a) => a.rolesPropios),
};

/** `orbit` es el único id válido para ajustes y preferencias; el id llega del cliente: nunca se usa sin validar. */
function areaOrbitPorId(id) {
  return id === ORBIT.id ? ORBIT : null;
}

/** El área con ese id, o null si no existe (el id llega del cliente: nunca se usa sin validar). */
function areaPorId(id) {
  return typeof id === 'string' && Object.prototype.hasOwnProperty.call(AREAS, id) ? AREAS[id] : null;
}

/** ¿Estos roles pueden usar el asistente de esta área? El rol propio del área o el acceso total. */
function tieneAcceso(area, roles) {
  const lista = Array.isArray(roles) ? roles : [];
  return lista.some((r) => area.rolesPropios.includes(r) || ROLES_ACCESO_TOTAL.includes(r));
}

module.exports = { AREAS, AREAS_ORBIT, ORBIT, areaPorId, areaOrbitPorId, tieneAcceso, ROLES_ACCESO_TOTAL };

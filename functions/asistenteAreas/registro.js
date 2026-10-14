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
 * Las cuatro áreas que tienen Orbit: las tres de arriba (con herramientas propias en este módulo) y Tech Leap, cuyo asistente vive en
 * techLeapAssistant.js. Para el número de WhatsApp y las preferencias (nombre del agente, apodo y tono) las cuatro son iguales; solo
 * las tres primeras pasan por el núcleo de nucleo.js.
 */
const AREAS_ORBIT = {
  'tech-leap': { id: 'tech-leap', nombre: 'Tech Leap', rolesPropios: ['tech-leap'] },
  ...AREAS,
};

/** El área con ese id, o null si no existe (el id llega del cliente: nunca se usa sin validar). */
function areaOrbitPorId(id) {
  return typeof id === 'string' && Object.prototype.hasOwnProperty.call(AREAS_ORBIT, id) ? AREAS_ORBIT[id] : null;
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

module.exports = { AREAS, AREAS_ORBIT, areaPorId, areaOrbitPorId, tieneAcceso, ROLES_ACCESO_TOTAL };

// Punto de entrada de las escrituras del asistente (crear, editar, eliminar) para las cuatro áreas. Las áreas (nucleo.js y
// techLeapAssistant.js) usan solo esto: las herramientas que ve el modelo, la ejecución de cada herramienta y la confirmación.

const { entidadesDe } = require('./motor');
const motor = require('./motor');
const { herramientasDeEscritura } = require('./herramientas');
require('./entidades');

/** Contexto de quien escribe dentro del área (en IA Academy, si es trainer o administrador). Igual que en las consultas. */
async function contextoDe(areaId, permisos) {
  // Diferido: registro.js carga las áreas, y las áreas cargan este archivo.
  const { areaPorId } = require('../registro');
  const { crearLector } = require('../comun');
  const { getFirestore } = require('firebase-admin/firestore');
  const area = areaPorId(areaId);
  if (!area || !area.resolverContexto) return {};
  return area.resolverContexto(permisos.usuario, crearLector(area.id, area.colecciones, () => getFirestore()));
}

const tieneEscrituras = (areaId) => entidadesDe(areaId, 'crear').length + entidadesDe(areaId, 'editar').length + entidadesDe(areaId, 'eliminar').length > 0;

module.exports = {
  ...motor,
  herramientasDeEscritura,
  contextoDe,
  tieneEscrituras,
};

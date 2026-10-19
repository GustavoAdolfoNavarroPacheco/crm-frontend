// Las cuatro áreas con su propio apartado «Usuarios»: el rol que define quién es del área y la marca de líder que se guarda en
// `allowed_users`. La misma tabla vive en el CRM (AREAS_USUARIOS en src/lib/permissions.ts); una prueba del CRM
// (src/lib/lideresArea.consistencia.test.ts) falla si divergen.

/** Máximo de líderes por área. */
const MAX_LIDERES_POR_AREA = 3;

/** Quienes pueden nombrar líderes: los mismos que gestionan usuarios (USER_MANAGER_ROLES en permissions.ts). */
const ROLES_QUE_ASIGNAN_LIDERES = ['dev', 'ceo', 'coordinador-operaciones'];

const AREAS_USUARIOS = {
  'ia-academy': { id: 'ia-academy', nombre: 'IA Academy', rol: 'ia-academy', marca: 'adminUsuariosIaAcademy' },
  'tech-leap': { id: 'tech-leap', nombre: 'Tech Leap', rol: 'tech-leap', marca: 'adminUsuariosTechLeap' },
  fullservice: { id: 'fullservice', nombre: 'FullService', rol: 'fullservice', marca: 'adminUsuariosFullService' },
  hubux: { id: 'hubux', nombre: 'Hubux', rol: 'hubux', marca: 'adminUsuariosHubux' },
};

/** El área con ese id, o null (el id llega del cliente: nunca se usa sin validar). */
function areaUsuariosPorId(id) {
  return typeof id === 'string' && Object.prototype.hasOwnProperty.call(AREAS_USUARIOS, id) ? AREAS_USUARIOS[id] : null;
}

module.exports = { MAX_LIDERES_POR_AREA, ROLES_QUE_ASIGNAN_LIDERES, AREAS_USUARIOS, areaUsuariosPorId };

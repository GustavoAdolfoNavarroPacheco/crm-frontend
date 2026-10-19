// Planificación de la migración G-28: el celular y la función Tech Leap pasan de allowed_users a allowed_users_privado.
// Es una función pura: recibe los documentos de allowed_users y dice qué copiar y qué quitar. No toca Firestore; la usa
// g28-separar-celular-y-funcion.js y la prueba pruebas-functions/migracion-g28.test.js.

'use strict';

/** Campos que dejan allowed_users. Cualquier otro campo de la cuenta se queda donde está. */
const CAMPOS_PRIVADOS = Object.freeze(['celular', 'funcionTechLeap']);

/**
 * Qué mover de cada documento de allowed_users.
 * @param {{ id: string, data: Record<string, unknown> }[]} documentos  allowed_users tal como están hoy.
 * @returns {{ copiar: { id: string, campos: Record<string, unknown> }[], quitar: { id: string, campos: string[] }[] }}
 *   `copiar`: los valores que van a allowed_users_privado (un campo ausente no se copia; uno con null sí, porque null es «sin función»).
 *   `quitar`: los campos que hay que borrar de allowed_users después de copiarlos.
 */
function planificarMigracion(documentos) {
  const copiar = [];
  const quitar = [];
  for (const { id, data } of documentos) {
    const presentes = CAMPOS_PRIVADOS.filter((campo) => Object.prototype.hasOwnProperty.call(data, campo));
    if (presentes.length === 0) continue;
    const campos = {};
    for (const campo of presentes) campos[campo] = data[campo];
    copiar.push({ id, campos });
    quitar.push({ id, campos: presentes });
  }
  return { copiar, quitar };
}

module.exports = { CAMPOS_PRIVADOS, planificarMigracion };

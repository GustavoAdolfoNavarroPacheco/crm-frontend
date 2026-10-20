// Campos que piden OTRO registro (la empresa de un proyecto, el espacio de un agendamiento, la formación de una sesión…). La persona
// dice el nombre, el NIT o el id que vio en la búsqueda, y aquí se busca el registro y se guarda su id. Si no hay un único registro que
// coincida, no se guarda nada y se explica por qué: nunca se elige uno «a ojo».

const { getFirestore } = require('firebase-admin/firestore');
const { normalizarTexto } = require('../comun');

const soloDigitos = (valor) => String(valor || '').replace(/\D/g, '');

/** Todos los documentos de la colección, con su id. Son catálogos chicos, y la búsqueda debe ver el registro completo. */
async function documentos(coleccion) {
  const snap = await getFirestore().collection(coleccion).get();
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

/**
 * Busca el registro que referencia el campo. Orden: id exacto; después nombre o NIT exacto (sin tildes ni mayúsculas); y si no hay
 * ninguno, un único nombre que lo contenga. Devuelve `{ id }` o `{ error }`.
 */
async function resolverReferencia(def, texto) {
  const docs = await documentos(def.coleccion);
  const buscado = String(texto).trim();
  const porId = docs.find((d) => d.id === buscado);
  if (porId) return { id: porId.id };

  const claveBuscada = normalizarTexto(buscado);
  const digitos = soloDigitos(buscado);
  const exactos = docs.filter((d) => normalizarTexto(def.nombreDe(d)) === claveBuscada
    || (def.nitDe && digitos.length >= 6 && soloDigitos(def.nitDe(d)) === digitos));
  const coincidencias = exactos.length ? exactos : docs.filter((d) => normalizarTexto(def.nombreDe(d)).includes(claveBuscada));

  if (coincidencias.length === 1) return { id: coincidencias[0].id };
  const etiqueta = def.etiqueta.toLowerCase();
  if (!coincidencias.length) return { error: `No encontré ${etiqueta} «${buscado}». Pregúntale a la persona el nombre exacto, o si quiere crearla primero.` };
  const detalle = def.mostrarOpciones === false
    ? 'Pide la búsqueda de nuevo con el nombre completo o con el id.'
    : `Coinciden: ${coincidencias.slice(0, 6).map((d) => `«${def.nombreDe(d)}» (id: ${d.id})`).join(', ')}. Pregúntale a la persona cuál es.`;
  return { error: `Hay varias coincidencias para ${etiqueta} «${buscado}». ${detalle}` };
}

/** Deja cada campo `referencia` de un registro con el id del registro referenciado. Devuelve los errores (vacío si todo resolvió). */
async function resolverReferencias(campos, valores) {
  const errores = [];
  for (const [clave, def] of Object.entries(campos)) {
    if (def.tipo !== 'referencia' || valores[clave] === undefined) continue;
    const resuelto = await resolverReferencia(def, valores[clave]);
    if (resuelto.error) errores.push(resuelto.error);
    else valores[clave] = resuelto.id;
  }
  return errores;
}

module.exports = { resolverReferencia, resolverReferencias };

// Elegir entre varias coincidencias. Cuando una búsqueda o una validación encuentra más de un registro (dos empresas que coinciden, dos
// proyectos con el mismo nombre), el asistente muestra una lista para que la persona ELIJA, en vez de adivinar. En WhatsApp es una lista
// interactiva; en la web, la misma pregunta con las opciones numeradas en el texto. La elección vuelve como un mensaje de la persona con
// el id exacto (ver index.js), así que el asistente sigue sin adivinar. No escribe nada: solo pregunta.

const { herramienta, textoParam } = require('./comun');

const NOMBRE = 'ofrecer_opciones';
const PREFIJO_FILA = 'opc:';
const MAX_OPCIONES = 10; // filas de una lista de WhatsApp
const LIMITE_ID = 190; // el id de la fila lleva el prefijo y WhatsApp admite 200 caracteres
const LIMITE_TITULO = 24;
const LIMITE_DESCRIPCION = 72;
const LIMITE_PREGUNTA = 1024;

const HERRAMIENTA = herramienta(
  NOMBRE,
  'Muestra a la persona una lista para que ELIJA una opción cuando una búsqueda encontró varias coincidencias (dos empresas que coinciden, dos proyectos con el mismo nombre). Úsala en vez de adivinar o de preguntar en texto. Cada opción lleva el id EXACTO que devolvió la búsqueda. Entre 2 y 10 opciones. No cambia nada: solo pregunta.',
  {
    pregunta: textoParam('Pregunta corta para la persona, p. ej. «¿Cuál de estas empresas es?».'),
    opciones: {
      type: 'array',
      description: 'Entre 2 y 10 opciones.',
      items: {
        type: 'object',
        properties: {
          id: textoParam('Id exacto, tal como lo devolvió la búsqueda.'),
          titulo: textoParam('Nombre que ve la persona (máximo 24 caracteres).'),
          descripcion: textoParam('Dato para distinguirla, p. ej. NIT o fecha (opcional, máximo 72 caracteres).'),
        },
        required: ['id', 'titulo'],
      },
    },
  },
  ['pregunta', 'opciones'],
);

const limpiarLinea = (valor) => String(valor ?? '').replace(/\s+/g, ' ').trim();
const recortar = (texto, maximo) => (texto.length > maximo ? `${texto.slice(0, maximo - 1)}…` : texto);

/**
 * Valida lo que pidió el modelo. Devuelve `{ lista }` (la pregunta y las opciones, listas para mostrar) o `{ error }`, que vuelve al modelo
 * para que corrija la llamada.
 */
function preparar(args) {
  const pregunta = recortar(limpiarLinea(args && args.pregunta), LIMITE_PREGUNTA);
  if (!pregunta) return { error: 'Falta la pregunta de la lista.' };
  const crudas = Array.isArray(args && args.opciones) ? args.opciones : [];
  if (crudas.length < 2 || crudas.length > MAX_OPCIONES) return { error: `Una lista de opciones necesita entre 2 y ${MAX_OPCIONES} opciones.` };
  const ids = new Set();
  const opciones = [];
  for (const cruda of crudas) {
    const id = limpiarLinea(cruda && cruda.id);
    const titulo = recortar(limpiarLinea(cruda && cruda.titulo), LIMITE_TITULO);
    if (!id || !titulo) return { error: 'Cada opción necesita un id y un título.' };
    if (id.length > LIMITE_ID) return { error: 'Un id de opción es demasiado largo.' };
    if (ids.has(id)) return { error: 'Hay opciones repetidas: cada una debe tener un id distinto.' };
    ids.add(id);
    const descripcion = recortar(limpiarLinea(cruda.descripcion), LIMITE_DESCRIPCION);
    opciones.push(descripcion ? { id, titulo, descripcion } : { id, titulo });
  }
  return { lista: { pregunta, opciones } };
}

/** Texto de la lista para la web, o de respaldo si WhatsApp no la admite: la pregunta y las opciones numeradas. */
function textoDeLista({ pregunta, opciones }) {
  const filas = opciones.map((o, i) => `${i + 1}. ${o.titulo}${o.descripcion ? ` (${o.descripcion})` : ''}`);
  return `${pregunta}\n${filas.join('\n')}`;
}

/** Lista interactiva de WhatsApp: una fila por opción. La fila lleva `opc:<id>`; al elegirla, index.js la convierte en un mensaje de la persona. */
function listaWhatsApp({ pregunta, opciones }) {
  return {
    type: 'list',
    body: { text: pregunta },
    action: {
      button: 'Elegir una opción',
      sections: [{
        title: 'Opciones',
        rows: opciones.map((o) => ({ id: `${PREFIJO_FILA}${o.id}`, title: o.titulo, ...(o.descripcion ? { description: o.descripcion } : {}) })),
      }],
    },
  };
}

/** Si el id de una fila de lista es una opción de este módulo, devuelve el id de la opción; si no, null. */
function idDeFila(idFila) {
  const texto = String(idFila || '');
  return texto.startsWith(PREFIJO_FILA) && texto.length > PREFIJO_FILA.length ? texto.slice(PREFIJO_FILA.length) : null;
}

/** Mensaje de la persona cuando elige una opción: lleva el id exacto para que el asistente lo use tal cual. */
const textoDeEleccion = (titulo, id) => `Elijo la opción «${titulo}» (id: ${id}).`;

module.exports = { NOMBRE, HERRAMIENTA, preparar, textoDeLista, listaWhatsApp, idDeFila, textoDeEleccion };

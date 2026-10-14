// Utilidades compartidas por las herramientas de consulta de cada área del asistente (FullService,
// IA Academy y Hubux). Aquí vive lo que NO depende del área: filtros de texto sin tildes, recortes con
// totales exactos, formato de dinero y el "lector" que impone el aislamiento entre áreas.

const MAX_RESULTADOS_POR_HERRAMIENTA = 15;

function normalizarTexto(valor) {
  return String(valor || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

/** Sin texto buscado todo coincide; con texto, se compara sin tildes ni mayúsculas. */
function contiene(campo, buscado) {
  if (!buscado) return true;
  return normalizarTexto(campo).includes(normalizarTexto(buscado));
}

/** Timestamp de Firestore, Date o texto → YYYY-MM-DD en hora de Colombia (null si no es una fecha). */
function comoFechaISO(valor) {
  if (valor === null || valor === undefined || valor === '') return null;
  if (typeof valor === 'string' && /^\d{4}-\d{2}-\d{2}/.test(valor)) return valor.slice(0, 10);
  const fecha = typeof valor.toDate === 'function' ? valor.toDate() : new Date(valor);
  if (Number.isNaN(fecha.getTime())) return null;
  const partes = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota', year: 'numeric', month: '2-digit', day: '2-digit' })
    .formatToParts(fecha).map((p) => [p.type, p.value]));
  return `${partes.year}-${partes.month}-${partes.day}`;
}

/** Fecha de hoy (YYYY-MM-DD) en Colombia. */
function hoyISO() {
  return comoFechaISO(new Date());
}

/** Suma `dias` a una fecha YYYY-MM-DD y devuelve YYYY-MM-DD. */
function sumarDias(iso, dias) {
  const [a, m, d] = iso.split('-').map(Number);
  const f = new Date(Date.UTC(a, m - 1, d + dias));
  return f.toISOString().slice(0, 10);
}

function conId(snap) {
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

/** Cuenta la lista COMPLETA por cada criterio: { estado: (item) => item.estado } → { estado: { Activo: 24, … } }. */
function contarPor(lista, criterios) {
  const resultado = {};
  Object.entries(criterios).forEach(([nombre, clave]) => {
    const conteo = {};
    lista.forEach((item) => {
      const k = clave(item) || 'Sin definir';
      conteo[k] = (conteo[k] || 0) + 1;
    });
    resultado[nombre] = conteo;
  });
  return resultado;
}

/** Devuelve las primeras filas Y los conteos de TODA la lista: el modelo debe usarlos para cualquier cifra y nunca contar las filas
 * mostradas (que son solo una muestra cuando hay "truncado"). `extra` agrega campos calculados sobre la lista completa. */
function limitar(lista, criterios, extra) {
  const base = { total: lista.length, ...(extra || {}) };
  if (criterios) base.conteos_sobre_todos_los_resultados = contarPor(lista, criterios);
  if (lista.length <= MAX_RESULTADOS_POR_HERRAMIENTA) return { ...base, mostrados: lista };
  return {
    ...base,
    mostrados: lista.slice(0, MAX_RESULTADOS_POR_HERRAMIENTA),
    truncado: true,
    aviso: `Solo se muestran ${MAX_RESULTADOS_POR_HERRAMIENTA} de ${lista.length}. Para cualquier cifra usa "total" y "conteos_sobre_todos_los_resultados", NO cuentes las filas mostradas.`,
  };
}

function suma(lista, valorDe) {
  return lista.reduce((acc, item) => {
    const n = Number(valorDe(item));
    return acc + (Number.isFinite(n) ? n : 0);
  }, 0);
}

/** Dinero con el formato del CRM: $1.500.000 (pesos colombianos, sin decimales). */
function formatearMonto(monto) {
  const n = Number(monto);
  if (!Number.isFinite(n)) return null;
  return `$${Math.round(n).toLocaleString('es-CO')}`;
}

/** Definición de una herramienta en el formato de function calling de DeepSeek (compatible con OpenAI). */
function herramienta(nombre, descripcion, propiedades = {}, requeridos = []) {
  return { type: 'function', function: { name: nombre, description: descripcion, parameters: { type: 'object', properties: propiedades, required: requeridos } } };
}

const textoParam = (descripcion) => ({ type: 'string', description: descripcion });

/** Herramienta común a todas las áreas: saludos, ayuda y preguntas que no necesitan consultar datos. */
const HERRAMIENTA_NO_REQUIERE_DATOS = herramienta(
  'no_requiere_datos',
  'Úsala SOLO cuando el mensaje es un saludo, un agradecimiento, una despedida o una pregunta sobre lo que puedes hacer que no necesita consultar datos. Para CUALQUIER pregunta sobre datos del área, usa las herramientas de consulta.',
);

/**
 * Lector de colecciones de UN área. Es la barrera estructural del aislamiento: toda lectura de una herramienta pasa por aquí y solo
 * se permiten las colecciones del área. Pedir otra lanza un error, sin importar lo que haya escrito la persona o lo que haya pedido
 * el modelo. (Con el Admin SDK las reglas de Firestore no aplican, así que esta es la única barrera del lado del servidor.)
 */
function crearLector(areaId, coleccionesPermitidas, obtenerBd) {
  const permitidas = new Set(coleccionesPermitidas);
  return async function leer(coleccion) {
    if (!permitidas.has(coleccion)) throw new Error(`El área ${areaId} no puede leer la colección ${coleccion}.`);
    return conId(await obtenerBd().collection(coleccion).get());
  };
}

module.exports = {
  MAX_RESULTADOS_POR_HERRAMIENTA,
  normalizarTexto,
  contiene,
  comoFechaISO,
  hoyISO,
  sumarDias,
  conId,
  contarPor,
  limitar,
  suma,
  formatearMonto,
  herramienta,
  textoParam,
  HERRAMIENTA_NO_REQUIERE_DATOS,
  crearLector,
};

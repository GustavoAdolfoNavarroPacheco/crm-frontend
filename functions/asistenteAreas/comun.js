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
  // El id real del documento va al final: si el documento guardó su propio campo «id» (datos viejos o importados), no debe pisarlo.
  return snap.docs.map((d) => ({ ...d.data(), id: d.id }));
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

const VACIO = (valor) => valor === undefined || valor === null || valor === '';
const sinLimite = (limite) => limite === undefined || limite === null || limite === '';

/** Monto que llega como texto ("4500000", "4.500.000", "$4.500.000") → número. Null si no es un monto (p. ej. "4 millones"). */
function numeroDeMonto(valor) {
  if (typeof valor === 'number') return Number.isFinite(valor) ? valor : null;
  if (VACIO(valor)) return null;
  const limpio = String(valor).trim().replace(/^\$\s*/, '');
  if (!/^\d+$/.test(limpio) && !/^\d{1,3}([.,]\d{3})+$/.test(limpio)) return null;
  return Number(limpio.replace(/[.,]/g, ''));
}

/** El número de un campo de la base, o null si está vacío: para ordenar o comparar sin que un vacío cuente como 0. */
function numeroDeCampo(valor) {
  if (VACIO(valor)) return null;
  const n = Number(valor);
  return Number.isFinite(n) ? n : null;
}

/** Límite de valor que pide la persona (valor_min / valor_max). Null si no se pidió; lanza un error si no es un monto. */
function limiteDeMonto(valor) {
  if (VACIO(valor)) return null;
  const n = numeroDeMonto(valor);
  if (n === null) throw new Error('Indica el valor como número, sin texto: p. ej. 4500000 o 4.500.000.');
  return n;
}

/** ¿El valor cae en el rango? Sin límites todo entra; con límites, un valor vacío no entra. */
function enRangoMonto(valor, desde, hasta) {
  if (sinLimite(desde) && sinLimite(hasta)) return true;
  const n = numeroDeCampo(valor);
  if (n === null) return false;
  return (sinLimite(desde) || n >= desde) && (sinLimite(hasta) || n <= hasta);
}

const MESES = {
  enero: 1, febrero: 2, marzo: 3, abril: 4, mayo: 5, junio: 6, julio: 7, agosto: 8, septiembre: 9, setiembre: 9, octubre: 10, noviembre: 11, diciembre: 12,
};

/** "sept" → 9, "agosto" → 8, "ene" → 1. Null si la palabra no empieza como el nombre de un mes (mínimo tres letras). */
function mesDeTexto(palabra) {
  if (palabra.length < 3) return null;
  const nombre = Object.keys(MESES).find((m) => m.startsWith(palabra));
  return nombre ? MESES[nombre] : null;
}

const ultimoDiaDelMes = (anio, mes) => new Date(Date.UTC(anio, mes, 0)).getUTCDate();
const aISO = (anio, mes, dia) => `${anio}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;

/** Un día concreto → rango de ese día; null si la fecha no existe (p. ej. 31 de febrero). */
function rangoDeDia(anio, mes, dia) {
  if (!mes || mes < 1 || mes > 12 || dia < 1 || dia > ultimoDiaDelMes(anio, mes)) return null;
  const iso = aISO(anio, mes, dia);
  return { inicio: iso, fin: iso };
}

/** Fecha guardada como texto → rango { inicio, fin } en YYYY-MM-DD. Entiende lo que escribe el CRM: "2026-08-01", "5/8/2026" (día/mes/año),
 * "1 sept 2026", "15 de septiembre de 2026" y "sept 2026" (el mes entero). Null si no es una fecha. */
function fechaDeTexto(texto) {
  const t = normalizarTexto(texto);
  let m = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return rangoDeDia(Number(m[1]), Number(m[2]), Number(m[3]));
  m = t.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (m) return rangoDeDia(Number(m[3]), Number(m[2]), Number(m[1]));
  m = t.match(/^(\d{1,2})\s*(?:de\s+)?([a-z]+)\.?\s*(?:de\s+)?(\d{4})$/);
  if (m) return rangoDeDia(Number(m[3]), mesDeTexto(m[2]), Number(m[1]));
  m = t.match(/^([a-z]+)\.?\s*(?:de\s+)?(\d{4})$/);
  if (m) {
    const anio = Number(m[2]);
    const mes = mesDeTexto(m[1]);
    return mes ? { inicio: aISO(anio, mes, 1), fin: aISO(anio, mes, ultimoDiaDelMes(anio, mes)) } : null;
  }
  return null;
}

/** Fecha que guarda el CRM en cualquier forma (Timestamp, Date o texto) → rango, o null si no hay fecha. */
function rangoDeFecha(valor) {
  if (VACIO(valor)) return null;
  if (typeof valor === 'string') return fechaDeTexto(valor);
  const iso = comoFechaISO(valor);
  return iso ? { inicio: iso, fin: iso } : null;
}

/** Límites de fecha que pide la persona (desde / hasta, en cualquiera de los formatos de fechaDeTexto). Lanza un error si no se entienden. */
function limitesDeFecha(desde, hasta) {
  const d = VACIO(desde) ? null : fechaDeTexto(desde);
  const h = VACIO(hasta) ? null : fechaDeTexto(hasta);
  if ((!VACIO(desde) && !d) || (!VACIO(hasta) && !h)) throw new Error('Indica las fechas como AAAA-MM-DD, p. ej. 2026-09-01.');
  return { desde: d ? d.inicio : null, hasta: h ? h.fin : null };
}

/** ¿El rango de la fecha se cruza con [desde, hasta]? Un rango de mes («sept 2026») entra si cualquiera de sus días cae dentro.
 * Sin límites todo entra; con límites, una fecha vacía no entra. */
function enRangoFechas(rango, desde, hasta) {
  if (sinLimite(desde) && sinLimite(hasta)) return true;
  if (!rango) return false;
  return (sinLimite(hasta) || rango.inicio <= hasta) && (sinLimite(desde) || rango.fin >= desde);
}

const ORDENES = ['mas_reciente', 'mas_antiguo', 'mayor_valor', 'menor_valor'];
const ordenaPorValor = (orden) => orden === 'mayor_valor' || orden === 'menor_valor';

/** Esquema del parámetro orden: el modelo solo puede escribir una de las opciones. */
function parametroOrden(descripcion, opciones = ORDENES) {
  return { type: 'string', enum: opciones, description: descripcion };
}

/** Ordena una COPIA de la lista por fecha o por valor. Sin orden queda como vino. Lo que no tiene el dato va al final.
 * `criterios` trae `fecha: (item) => ISO|null` y/o `valor: (item) => número|null`, según lo que tenga el área. */
function ordenarLista(lista, orden, criterios = {}) {
  if (VACIO(orden)) return lista;
  if (!ORDENES.includes(orden)) throw new Error(`Orden no válido: ${orden}. Usa mas_reciente, mas_antiguo, mayor_valor o menor_valor.`);
  const porValor = ordenaPorValor(orden);
  const clave = porValor ? criterios.valor : criterios.fecha;
  if (!clave) throw new Error(`Esta consulta no se puede ordenar por ${porValor ? 'valor' : 'fecha'}.`);
  const sentido = orden === 'mas_antiguo' || orden === 'menor_valor' ? 1 : -1;
  return lista
    .map((item) => ({ item, k: clave(item) }))
    .sort((a, b) => {
      if (sinLimite(a.k)) return sinLimite(b.k) ? 0 : 1;
      if (sinLimite(b.k)) return -1;
      if (a.k === b.k) return 0;
      return (a.k < b.k ? -1 : 1) * sentido;
    })
    .map((x) => x.item);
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
  numeroDeMonto,
  numeroDeCampo,
  limiteDeMonto,
  enRangoMonto,
  fechaDeTexto,
  rangoDeFecha,
  limitesDeFecha,
  enRangoFechas,
  ORDENES,
  ordenaPorValor,
  parametroOrden,
  ordenarLista,
};

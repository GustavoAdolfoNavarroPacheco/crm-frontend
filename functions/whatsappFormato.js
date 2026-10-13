// Formato y mensajes interactivos de WhatsApp para el asistente de Tech Leap. Todo lo que se decide aquí es
// determinista (sin modelo): la lista y la ficha salen al instante, con formato fijo y dentro de los límites de Meta.

/**
 * Límites de la WhatsApp Cloud API (verificados contra la documentación oficial de Meta). Si Meta cambia alguno,
 * se ajusta solo aquí. Los campos de la lista (título, descripción, botón) se cuentan en caracteres como los cuenta Meta.
 */
const LIMITES = Object.freeze({
  TEXTO: 4096,
  CUERPO_INTERACTIVO: 1024, // Botones de respuesta: el texto de la propuesta a confirmar.
  LISTA_CUERPO: 4096, // Mensajes de lista: el texto que acompaña a las filas.
  LISTA_BOTON: 20,
  BOTON_RESPUESTA: 20,
  LISTA_SECCION: 24,
  LISTA_FILA_TITULO: 24,
  LISTA_FILA_DESCRIPCION: 72,
  LISTA_FILAS: 10,
  PIE: 60,
  ID_FILA: 200,
  OBSERVACIONES_FICHA: 400,
});

/**
 * Recorta a `max` unidades de código, en el último espacio o salto de línea si cae cerca del final, y añade «…».
 * No deja un par sustituto (un emoji) partido por la mitad: eso llegaría a WhatsApp como un carácter roto.
 */
function recortar(texto, max) {
  const s = String(texto ?? '');
  if (s.length <= max) return s;
  let corte = s.slice(0, max - 1);
  if (/[\uD800-\uDBFF]$/.test(corte)) corte = corte.slice(0, -1);
  const ultimo = Math.max(corte.lastIndexOf(' '), corte.lastIndexOf('\n'));
  return `${(ultimo > max * 0.6 ? corte.slice(0, ultimo) : corte).trimEnd()}…`;
}

/** Texto libre de la ficha: sin saltos de línea ni caracteres de formato de WhatsApp, para que no imite otras secciones. */
function limpiarTexto(valor) {
  return String(valor ?? '').replace(/[\r\n]+/g, ' ').replace(/[*_~`]/g, '').replace(/\s+/g, ' ').trim();
}

/** Parte una fila de tabla en celdas. Un «\|» es un | dentro de la celda y no separa. */
function partirCeldas(fila) {
  return fila
    .replace(/^\|/, '')
    .replace(/(^|[^\\])\|$/, '$1')
    .split(/(?<!\\)\|/)
    .map((celda) => celda.replace(/\\\|/g, '|').trim())
    .filter(Boolean);
}

/** Convierte una línea (fuera de un bloque de código). Devuelve null si la línea desaparece. */
function convertirLinea(linea) {
  // Fila separadora de tablas (|---|:--:|): no aporta nada en WhatsApp.
  if (/^[\s|:-]+$/.test(linea) && linea.includes('|') && /-{2,}/.test(linea)) return null;
  // Regla horizontal (---, ***, ___): una línea en blanco.
  if (/^\s*([-*_])\1{2,}\s*$/.test(linea)) return '';
  // Fila de tabla: sus celdas van en una línea separadas por «·». Una fila sin celdas se descarta.
  const t = linea.trim();
  if (t.includes('|') && (t.startsWith('|') || t.endsWith('|'))) {
    const celdas = partirCeldas(t);
    return celdas.length ? `• ${celdas.join(' · ')}` : null;
  }
  // Encabezado → negrita. Los «#» de cierre solo se quitan si van separados por espacio («C#» conserva su «#»).
  const encabezado = linea.match(/^\s*#{1,6}\s+(.*?)(\s+#+)?\s*$/);
  if (encabezado) return `*${encabezado[1].replace(/\*\*/g, '').trim()}*`;
  // Viñeta Markdown → «•»; negrita Markdown → negrita de WhatsApp.
  return linea.replace(/^(\s*)[-*+]\s+/, '$1• ').replace(/\*\*(.+?)\*\*/g, '*$1*');
}

/**
 * Convierte la sintaxis Markdown que devuelve el modelo a la de WhatsApp: *negrita*, viñetas «•», sin tablas ni «#».
 * Lo que va dentro de un bloque de código (```) se deja tal cual. Puede devolver cadena vacía si no queda nada.
 */
function aFormatoWhatsApp(texto) {
  const salida = [];
  let enCodigo = false;
  for (const linea of String(texto ?? '').split('\n')) {
    if (/^\s*```/.test(linea)) {
      enCodigo = !enCodigo;
      salida.push(linea);
    } else if (enCodigo) {
      salida.push(linea);
    } else {
      const convertida = convertirLinea(linea);
      if (convertida !== null) salida.push(convertida);
    }
  }
  return salida.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

/** Líneas de la ficha con dato en una sola línea: icono, etiqueta y campo. Los campos vacíos no se muestran. */
const LINEAS_FICHA = [
  ['🪪', 'Documento', 'documento'],
  ['✉️', 'Correo', 'correo'],
  ['📱', 'Teléfono', 'telefono'],
  ['🧠', 'Experiencia', 'experiencia'],
  ['🛠️', 'Habilidades', 'habilidadesTecnicas'],
  ['🗓️', 'Disponibilidad', 'disponibilidad'],
  ['📅', 'Registrado', 'registradoEl'],
];

function textoPostulacion(p) {
  return `${limpiarTexto(p.vacante) || 'Vacante sin nombre'} — ${limpiarTexto(p.empresa) || 'empresa sin nombre'}: ${limpiarTexto(p.estado) || 'sin estado'}`;
}

function textoVinculacion(v) {
  return `${limpiarTexto(v.empresa) || 'empresa sin nombre'} — ${limpiarTexto(v.vacante) || 'vacante sin nombre'}: ${limpiarTexto(v.estado) || 'sin estado'}`;
}

/** Campos de datos personales de la ficha: solo se muestran con `verDatosPersonales`. */
const CAMPOS_PERSONALES_FICHA = ['documento', 'correo', 'telefono'];

/**
 * Ficha de un candidato (la misma forma que devuelve la herramienta buscar_candidatos). Las observaciones van al final y
 * acotadas, para que nunca desplacen las postulaciones ni las vinculaciones. Sin `verDatosPersonales` (por omisión) no se
 * muestran documento, correo, teléfono ni observaciones.
 */
function fichaCandidatoWhatsApp(c, { verDatosPersonales = false } = {}) {
  const lineas = [`👤 *${limpiarTexto(c.nombre) || 'Candidato sin nombre'}*`];
  for (const [icono, etiqueta, campo] of LINEAS_FICHA) {
    if (!verDatosPersonales && CAMPOS_PERSONALES_FICHA.includes(campo)) continue;
    const valor = limpiarTexto(c[campo]);
    if (valor) lineas.push(`${icono} ${etiqueta}: ${valor}`);
  }
  lineas.push('', '📌 *Postulaciones*');
  lineas.push(...(c.postulaciones && c.postulaciones.length
    ? c.postulaciones.map((p) => `• ${textoPostulacion(p)}`)
    : ['Sin postulaciones']));
  lineas.push('', '🤝 *Vinculaciones*');
  lineas.push(...(c.vinculaciones && c.vinculaciones.length
    ? c.vinculaciones.map((v) => `• ${textoVinculacion(v)}`)
    : ['Sin vinculaciones']));
  const observaciones = verDatosPersonales ? recortar(limpiarTexto(c.observaciones), LIMITES.OBSERVACIONES_FICHA) : '';
  if (observaciones) lineas.push('', `📝 Observaciones: ${observaciones}`);
  return recortar(lineas.join('\n'), LIMITES.TEXTO);
}

/**
 * Filas de la lista: una por candidato, con el id que llega de vuelta al elegirla («cand:<id>»). La descripción muestra
 * la vacante, no el documento: la lista se ve sin que la persona pida a nadie en concreto, y la cédula solo va en la ficha.
 */
function filasListaCandidatos(candidatos) {
  return candidatos
    .filter((c) => c.id && `cand:${c.id}`.length <= LIMITES.ID_FILA)
    .slice(0, LIMITES.LISTA_FILAS)
    .map((c) => {
      const ultima = c.postulaciones && c.postulaciones[0];
      return {
        id: `cand:${c.id}`,
        title: recortar(limpiarTexto(c.nombre) || 'Sin nombre', LIMITES.LISTA_FILA_TITULO),
        description: recortar(
          ultima ? `${limpiarTexto(ultima.vacante) || 'Vacante sin nombre'} · ${limpiarTexto(ultima.estado) || 'sin estado'}` : 'Sin postulaciones',
          LIMITES.LISTA_FILA_DESCRIPCION,
        ),
      };
    });
}

/**
 * Texto con los candidatos desde `inicio` (el primero de la página pedida), para cuando Meta no acepta la lista: sin este
 * respaldo la persona recibiría solo un «encontré N» sin poder ver quiénes son. No incluye la cédula, igual que la lista.
 */
function candidatosComoTexto({ candidatos, total, inicio = 0 }, presupuesto = 3000) {
  const lineas = [];
  let usado = 0;
  for (const c of candidatos.slice(inicio)) {
    const ultima = c.postulaciones && c.postulaciones[0];
    const linea = `• ${limpiarTexto(c.nombre) || 'Sin nombre'}${ultima ? ` — ${limpiarTexto(ultima.vacante) || 'vacante sin nombre'}` : ''}`;
    if (usado + linea.length + 1 > presupuesto) break;
    lineas.push(linea);
    usado += linea.length + 1;
  }
  if (!lineas.length) return '';
  const hasta = inicio + lineas.length;
  if (inicio > 0 || total > hasta) lineas.push(`(mostrando ${inicio + 1} a ${hasta} de ${total})`);
  return lineas.join('\n');
}

/**
 * Respaldo en texto de la lista: la respuesta del modelo se acorta si hace falta, pero los candidatos de la página pedida
 * van completos. Antes siempre empezaba por el candidato 1, así que «Ver más» en texto devolvía la página equivocada.
 */
function textoRespaldoLista({ respuesta, candidatos, total, pagina = 1 }) {
  const { inicio } = paginaDeLista(candidatos, pagina);
  const lista = candidatosComoTexto({ candidatos, total, inicio });
  const espacio = LIMITES.TEXTO - lista.length - 2;
  const parte = espacio > 0 ? recortar(String(respuesta || '').trim(), espacio) : '';
  return [parte, lista].filter(Boolean).join('\n\n');
}

/**
 * Página pedida dentro de la lista, acotada a las páginas que existen. `inicio` es el índice del primer candidato de esa
 * página; la lista interactiva y el respaldo en texto usan la misma cuenta.
 */
function paginaDeLista(candidatos, pagina) {
  const paginas = Math.max(1, Math.ceil(candidatos.length / CANDIDATOS_POR_PAGINA));
  const actual = Math.min(Math.max(Number(pagina) || 1, 1), paginas);
  return { actual, paginas, inicio: (actual - 1) * CANDIDATOS_POR_PAGINA };
}

/**
 * Cuerpo de la lista de candidatos. No nombra a nadie: los candidatos van en las filas. El texto del asistente no se usa
 * aquí, porque puede enumerarlos a medias («Luis — Express») y esos nombres quedarían fuera de la lista.
 * @param {number} total candidatos que coinciden en total, no solo los de la página.
 */
function cuerpoListaCandidatos(total) {
  return `Encontré ${total} candidatos. Elige uno para ver su ficha.`;
}

const sinTildes = (t) => String(t ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/**
 * Cuerpo de la lista a partir de lo que respondió el modelo: conserva su interpretación («encontré 25 con Java») en vez de
 * una frase fija. Solo se usa si el texto es seguro: sin correos, teléfonos ni cédulas (se guarda con la lista), sin
 * nombres de los candidatos (los enumeraría afuera de la lista) y corto. Si no, el cuerpo es el fijo.
 * @param {string} respuesta texto ya formateado para WhatsApp
 * @param {{nombre?: string|null}[]} candidatos todos los coincidentes
 */
function cuerpoListaDesdeRespuesta(respuesta, candidatos, total) {
  const fijo = cuerpoListaCandidatos(total);
  const texto = String(respuesta ?? '').trim();
  if (!texto || texto.length > 600 || /@|\d{4,}/.test(texto)) return fijo;
  const normalizado = ` ${sinTildes(texto).replace(/[^a-z0-9ñ]+/g, ' ')} `;
  const nombraAlguien = candidatos.some((c) => sinTildes(c.nombre).split(/\s+/).some((p) => p.length >= 4 && normalizado.includes(` ${p} `)));
  return nombraAlguien ? fijo : `${texto}\n\nElige uno para ver su ficha.`;
}

/** Candidatos por página. Con las dos filas de navegación se llega a 10, el máximo de una lista de WhatsApp. */
const CANDIDATOS_POR_PAGINA = 8;

/**
 * Página de la lista interactiva con los candidatos encontrados. Una lista de WhatsApp admite 10 filas, así que los
 * candidatos se reparten en páginas: «Ver más candidatos» y «Candidatos anteriores» cambian de página dentro de la misma
 * lista. Quien elige un candidato recibe su ficha.
 * @param {{cuerpo: string, candidatos: object[], total: number, pagina: number, token: string}} params
 */
function listaCandidatosPaginada({ cuerpo, candidatos, total, pagina, token }) {
  const { actual, paginas, inicio } = paginaDeLista(candidatos, pagina);
  const filas = filasListaCandidatos(candidatos.slice(inicio, inicio + CANDIDATOS_POR_PAGINA));
  if (actual < paginas) {
    filas.push({ id: `pag:${token}:${actual + 1}`, title: 'Ver más candidatos', description: recortar(`Página ${actual + 1} de ${paginas}`, LIMITES.LISTA_FILA_DESCRIPCION) });
  }
  if (actual > 1) {
    filas.push({ id: `pag:${token}:${actual - 1}`, title: 'Candidatos anteriores', description: recortar(`Página ${actual - 1} de ${paginas}`, LIMITES.LISTA_FILA_DESCRIPCION) });
  }
  const cuantos = total > candidatos.length ? `${candidatos.length} de ${total}` : `${total}`;
  return {
    type: 'list',
    body: { text: recortar(String(cuerpo || '').trim() || 'Elige un candidato para ver su ficha:', LIMITES.LISTA_CUERPO) },
    footer: { text: recortar(`Página ${actual} de ${paginas} · ${cuantos} candidatos`, LIMITES.PIE) },
    action: {
      button: recortar('Ver candidatos', LIMITES.LISTA_BOTON),
      sections: [{ title: recortar('Candidatos', LIMITES.LISTA_SECCION), rows: filas }],
    },
  };
}

/**
 * Lista numerada y COMPLETA de las tareas que se van a eliminar, en uno o más mensajes (cada uno cabe en el límite de
 * texto de WhatsApp). La arma el servidor con los datos de las tareas, no el modelo: la persona decide con lo que ve aquí.
 * @param {{titulo: string, vence: string, responsable: string}[]} tareas con `vence` en YYYY-MM-DD
 * @returns {string[]}
 */
function listaTareasEliminacion(tareas) {
  const MAX_MENSAJE = 3800;
  const fecha = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
  const partes = [];
  let actual = `🗑️ *Tareas vencidas que se eliminarían (${tareas.length})*`;
  tareas.forEach((t, i) => {
    const linea = `${i + 1}. ${recortar(limpiarTexto(t.titulo) || 'Sin título', 90)} — vence ${fecha(t.vence)} — ${limpiarTexto(t.responsable) || 'sin responsable'}`;
    if (actual.length + linea.length + 1 > MAX_MENSAJE) {
      partes.push(actual);
      actual = '(continuación)';
    }
    actual += `\n${linea}`;
  });
  partes.push(actual);
  return partes;
}

module.exports = {
  LIMITES,
  recortar,
  aFormatoWhatsApp,
  fichaCandidatoWhatsApp,
  filasListaCandidatos,
  candidatosComoTexto,
  textoRespaldoLista,
  cuerpoListaCandidatos,
  cuerpoListaDesdeRespuesta,
  listaCandidatosPaginada,
  listaTareasEliminacion,
};

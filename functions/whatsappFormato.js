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

/**
 * Ficha de un candidato (la misma forma que devuelve la herramienta buscar_candidatos). Las observaciones van al final y
 * acotadas, para que nunca desplacen las postulaciones ni las vinculaciones.
 */
function fichaCandidatoWhatsApp(c) {
  const lineas = [`👤 *${limpiarTexto(c.nombre) || 'Candidato sin nombre'}*`];
  for (const [icono, etiqueta, campo] of LINEAS_FICHA) {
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
  const observaciones = recortar(limpiarTexto(c.observaciones), LIMITES.OBSERVACIONES_FICHA);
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
 * Texto con los mismos candidatos, para cuando Meta no acepta la lista: sin este respaldo la persona recibiría solo un
 * «encontré N» sin poder ver quiénes son. No incluye la cédula, igual que la lista.
 */
function candidatosComoTexto({ candidatos, total }, presupuesto = 3000) {
  const lineas = [];
  let usado = 0;
  for (const c of candidatos) {
    const ultima = c.postulaciones && c.postulaciones[0];
    const linea = `• ${limpiarTexto(c.nombre) || 'Sin nombre'}${ultima ? ` — ${limpiarTexto(ultima.vacante) || 'vacante sin nombre'}` : ''}`;
    if (usado + linea.length + 1 > presupuesto) break;
    lineas.push(linea);
    usado += linea.length + 1;
  }
  if (total > lineas.length) lineas.push(`(mostrando ${lineas.length} de ${total})`);
  return lineas.join('\n');
}

/**
 * Respaldo en texto de la lista: la respuesta del modelo se acorta si hace falta, pero los candidatos van completos.
 * Antes el texto se cortaba por el final y se perdían justo los últimos candidatos y el conteo.
 */
function textoRespaldoLista({ respuesta, candidatos, total }) {
  const lista = candidatosComoTexto({ candidatos, total });
  const espacio = LIMITES.TEXTO - lista.length - 2;
  const parte = espacio > 0 ? recortar(String(respuesta || '').trim(), espacio) : '';
  return parte ? `${parte}\n\n${lista}` : lista;
}

/** Minúsculas, sin tildes y con espacios simples: así un nombre se reconoce aunque el modelo lo escriba de otra forma. */
function claveComparacion(valor) {
  return String(valor ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
}

/** Solo dígitos, sin separadores ni código de país: «+57 300 123 4567» y «3001234567» dan la misma clave. */
function digitosClave(valor) {
  const digitos = String(valor ?? '').replace(/\D/g, '');
  return digitos.length > 10 ? digitos.slice(-10) : digitos;
}

/** Palabras que no sirven para reconocer a alguien por su nombre («de», «la», «con»…). */
const PARTICULAS = new Set(['de', 'del', 'la', 'las', 'los', 'el', 'da', 'do', 'das', 'dos', 'y', 'un', 'una', 'con', 'en']);

/** Palabras del nombre de un candidato, sin tildes y en minúsculas. */
function palabrasDeNombre(nombre) {
  return claveComparacion(limpiarTexto(nombre)).split(/[^a-z0-9]+/).filter((p) => p.length >= 2 && !PARTICULAS.has(p));
}

/**
 * Quita del texto del asistente los candidatos que ya muestra la lista: la lista interactiva ya los muestra, y repetirlos
 * encima confunde. Un candidato se reconoce por dos de sus palabras (en cualquier orden, sin tildes ni mayúsculas: «PEREZ
 * GOMEZ, JOSE» es José Pérez Gómez), por su documento, su correo, su teléfono o el dato que se buscó. Las líneas que hablan
 * de «mostrados» también se quitan, y lo demás (resúmenes, cifras, preguntas) se conserva. El texto se guarda en la colección
 * de listas, así que tampoco debe llevar correo, teléfono ni cédula.
 * @param {string} buscado lo que escribió la persona para buscar: un nombre, un documento, un correo o un teléfono.
 */
function textoSinListado(texto, candidatos, buscado = '') {
  const nombres = candidatos.map((c) => palabrasDeNombre(c.nombre)).filter((p) => p.join('').length >= 6);
  const documentos = candidatos.map((c) => String(c.documento || '').replace(/\D/g, '')).filter((d) => d.length >= 4);
  const correos = candidatos.map((c) => claveComparacion(c.correo)).filter((e) => e.length >= 5);
  const telefonos = candidatos.map((c) => digitosClave(c.telefono)).filter((t) => t.length >= 7);
  const datoBuscadoTexto = claveComparacion(buscado);
  const datoBuscadoDigitos = digitosClave(buscado);
  return String(texto ?? '')
    .split('\n')
    .filter((linea) => !/mostrad|muestro|mostré|más resultados|hay más/i.test(linea))
    .filter((linea) => {
      const norma = claveComparacion(linea);
      const palabras = new Set(norma.split(/[^a-z0-9]+/));
      const digitos = linea.replace(/\D/g, '');
      const nombraACandidato = nombres.some((p) => p.filter((w) => palabras.has(w)).length >= Math.min(2, p.length));
      return !nombraACandidato
        && !documentos.some((d) => digitos.includes(d))
        && !correos.some((e) => norma.includes(e))
        && !telefonos.some((t) => digitos.includes(t))
        && !(datoBuscadoTexto.length >= 4 && norma.includes(datoBuscadoTexto))
        && !(datoBuscadoDigitos.length >= 4 && digitos.includes(datoBuscadoDigitos));
    })
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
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
  const paginas = Math.max(1, Math.ceil(candidatos.length / CANDIDATOS_POR_PAGINA));
  const actual = Math.min(Math.max(Number(pagina) || 1, 1), paginas);
  const inicio = (actual - 1) * CANDIDATOS_POR_PAGINA;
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

module.exports = {
  LIMITES,
  recortar,
  aFormatoWhatsApp,
  fichaCandidatoWhatsApp,
  filasListaCandidatos,
  candidatosComoTexto,
  textoRespaldoLista,
  textoSinListado,
  listaCandidatosPaginada,
};

// Asistente de IA del área Tech Leap (Empleabilidad) — responde preguntas de quien trabaja en
// el área usando SOLO datos reales de sus propias colecciones de Firestore, vía "tool calling"
// (function calling) sobre la API de DeepSeek (compatible con el formato de OpenAI). Nunca se le
// da al modelo el catálogo completo de datos: cada pregunta dispara 1+ llamadas a herramientas
// que consultan Firestore con Admin SDK, y el modelo solo puede usar lo que esas herramientas le
// devuelven — así se cumple "que no se invente nada" sin depender de que el modelo se porte bien
// por sí solo.
//
// Usado por los dos canales (ver index.js): el widget web del CRM (techLeapChatbotEnviarMensaje,
// onCall) y el webhook de WhatsApp (techLeapChatbotWebhook, onRequest). Ambos comparten esta
// misma lógica — un solo lugar donde vive el prompt, las herramientas y la restricción de
// valores comerciales, para que las dos vías respondan exactamente igual.

const admin = require('firebase-admin');

const DEEPSEEK_API_URL = 'https://api.deepseek.com/chat/completions';
const DEEPSEEK_MODEL = 'deepseek-chat';
const MAX_TURNOS_HERRAMIENTAS = 6;
const MAX_RESULTADOS_POR_HERRAMIENTA = 15;
const MAX_MENSAJES_HISTORIAL = 20;

// --- Espejo de lib/permissions.ts (FULL_ACCESS_ROLES, puedeVerValoresComercialesTechLeap,
// puedeVerValoresVinculacionTechLeap) — si esas cambian allá, deben cambiar aquí también. Ver la
// misma advertencia ya existente en index.js sobre las alertas de Tech Leap. ---
const FULL_ACCESS_ROLES = ['dev', 'ceo', 'coordinador-operaciones'];

function tieneAccesoTotal(roles) {
  return Array.isArray(roles) && roles.some((r) => FULL_ACCESS_ROLES.includes(r));
}

function puedeVerValoresComerciales(roles, funcion) {
  if (tieneAccesoTotal(roles)) return true;
  return funcion === 'Comercial' || funcion === 'Líderes';
}

function puedeVerValoresVinculacion(roles, funcion) {
  if (tieneAccesoTotal(roles)) return true;
  return funcion === 'Comercial' || funcion === 'Líderes' || funcion === 'Financiera' || funcion === 'Administrativa/Jurídica';
}

// --- Utilidades ---

function db() {
  return admin.firestore();
}

function normalizarTexto(v) {
  return String(v || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

function contiene(campo, buscado) {
  if (!buscado) return true;
  return normalizarTexto(campo).includes(normalizarTexto(buscado));
}

function conId(snap) {
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

function limitar(lista) {
  if (lista.length <= MAX_RESULTADOS_POR_HERRAMIENTA) return { total: lista.length, mostrados: lista };
  return { total: lista.length, mostrados: lista.slice(0, MAX_RESULTADOS_POR_HERRAMIENTA), truncado: true };
}

/** Formatea un monto en COP como el resto del CRM, o lo redacta si el permiso no lo permite. */
function formatearValor(monto, permitido) {
  if (!permitido) return '••• (sin permiso para ver este valor)';
  if (monto === undefined || monto === null) return null;
  return `$${Number(monto).toLocaleString('es-CO')}`;
}

// --- Definición de herramientas (formato function-calling estilo OpenAI/DeepSeek) ---

const HERRAMIENTAS = [
  {
    type: 'function',
    function: {
      name: 'resumen_general',
      description: 'Devuelve un resumen numérico (KPIs) del estado actual del área: empresas contactadas, oportunidades por etapa, vacantes por estado, vinculaciones por estado y tareas pendientes. Úsala primero cuando la pregunta sea general ("¿cómo vamos?", "dame un resumen").',
      parameters: { type: 'object', properties: {}, required: [] },
    },
  },
  {
    type: 'function',
    function: {
      name: 'buscar_empresas',
      description: 'Busca empresas por nombre o sector. Devuelve su estado de relación con Tech Leap si lo tienen.',
      parameters: {
        type: 'object',
        properties: { texto: { type: 'string', description: 'Nombre o parte del nombre/sector de la empresa a buscar.' } },
        required: [],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'buscar_oportunidades',
      description: 'Busca oportunidades comerciales de Tech Leap por empresa, etapa, modalidad o responsable.',
      parameters: {
        type: 'object',
        properties: {
          empresa: { type: 'string', description: 'Nombre o parte del nombre de la empresa.' },
          etapa: { type: 'string', description: 'Etapa exacta: Identificada, Requerimiento levantado, En gestión, Perfiles enviados, En entrevistas, En negociación, Ganada, Perdida o Pausada.' },
          modalidad: { type: 'string', description: 'Aprendiz SENA, Talent Pool o Staffing.' },
          responsable: { type: 'string', description: 'Correo o parte del nombre del responsable.' },
        },
        required: [],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'buscar_vacantes',
      description: 'Busca vacantes por empresa, título del cargo, estado o responsable.',
      parameters: {
        type: 'object',
        properties: {
          empresa: { type: 'string' },
          titulo: { type: 'string', description: 'Título o parte del título del cargo.' },
          estado: { type: 'string', description: 'Abierta, En búsqueda de perfiles, Perfiles presentados, En evaluación por la empresa, Cubierta, Pausada o Cerrada.' },
          responsable: { type: 'string' },
        },
        required: [],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'buscar_candidatos',
      description: 'Busca candidatos por nombre o documento, y opcionalmente sus postulaciones activas.',
      parameters: {
        type: 'object',
        properties: { nombre: { type: 'string', description: 'Nombre completo o parte del nombre, o número de documento.' } },
        required: [],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'buscar_postulaciones',
      description: 'Busca en qué estado va el proceso de selección de un candidato en una vacante (postulado, en entrevista, en prueba técnica, seleccionado, no seleccionado, etc.), y su próxima entrevista o prueba agendada si la tiene.',
      parameters: {
        type: 'object',
        properties: {
          candidato: { type: 'string', description: 'Nombre del candidato.' },
          vacante: { type: 'string', description: 'Título de la vacante.' },
          estado: { type: 'string' },
        },
        required: [],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'buscar_vinculaciones',
      description: 'Busca vinculaciones (candidatos ya formalizados con una empresa) por empresa, candidato o estado.',
      parameters: {
        type: 'object',
        properties: {
          empresa: { type: 'string' },
          candidato: { type: 'string' },
          estado: { type: 'string', description: 'Pendiente de documentos, En validación, Pendiente de acuerdo o contrato, Listo para vinculación, Vinculado, En seguimiento o Finalizado.' },
        },
        required: [],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'buscar_tareas',
      description: 'Busca tareas del equipo por responsable, estado (Pendiente, En progreso, Completada) o fecha de vencimiento. Para "mis tareas" usa el correo de quien pregunta (ver "Quién te escribe" en las instrucciones), sin pedírselo.',
      parameters: {
        type: 'object',
        properties: {
          responsable: { type: 'string', description: 'Correo del responsable.' },
          estado: { type: 'string' },
          fecha_vencimiento: { type: 'string', description: 'Fecha exacta de vencimiento, formato YYYY-MM-DD (p. ej. la de hoy).' },
          vence_hasta: { type: 'string', description: 'Incluye las tareas que vencen en esta fecha o antes (YYYY-MM-DD), útil para "vencidas" o "de esta semana".' },
        },
        required: [],
      },
    },
  },
];

// --- Ejecución de herramientas (Admin SDK — ignora firestore.rules, así que la restricción de
// valores comerciales se aplica aquí explícitamente, no delegada a las reglas). ---

async function herramientaResumenGeneral() {
  const [opSnap, vacSnap, vincSnap, tareaSnap] = await Promise.all([
    db().collection('tech_leap_oportunidades').get(),
    db().collection('tech_leap_vacantes').get(),
    db().collection('tech_leap_vinculaciones').get(),
    db().collection('tech_leap_tareas').where('estado', '!=', 'Completada').get(),
  ]);
  const contarPor = (docs, campo) => {
    const conteo = {};
    docs.forEach((d) => {
      const v = d.data()[campo] || 'Sin definir';
      conteo[v] = (conteo[v] || 0) + 1;
    });
    return conteo;
  };
  return {
    oportunidades_por_etapa: contarPor(opSnap.docs, 'etapa'),
    vacantes_por_estado: contarPor(vacSnap.docs, 'estado'),
    vinculaciones_por_estado: contarPor(vincSnap.docs, 'estado'),
    tareas_pendientes: tareaSnap.size,
  };
}

async function herramientaBuscarEmpresas({ texto }) {
  const snap = await db().collection('empresas').get();
  const lista = conId(snap)
    .filter((e) => !texto || contiene(e.nombre, texto) || contiene(e.sector, texto))
    .map((e) => ({ nombre: e.nombre, sector: e.sector, estado: e.estado, ciudad: e.ciudad, estadoTechLeap: e.estadoTechLeap }));
  return limitar(lista);
}

async function herramientaBuscarOportunidades({ empresa, etapa, modalidad, responsable }, permisos) {
  const snap = await db().collection('tech_leap_oportunidades').get();
  const verValores = puedeVerValoresComerciales(permisos.roles, permisos.funcion);
  const lista = conId(snap)
    .filter((o) => contiene(o.empresaNombre, empresa) && contiene(o.etapa, etapa) && contiene(o.modalidad, modalidad) && contiene(o.responsable, responsable))
    .map((o) => ({
      nombre: o.nombre,
      empresa: o.empresaNombre,
      etapa: o.etapa,
      modalidad: o.modalidad,
      valorEstimado: formatearValor(o.valorEstimado, verValores),
      responsable: o.responsable,
      contacto: o.contactoNombre,
      fechaEstimadaCierre: o.fechaEstimadaCierre,
      motivoPerdida: o.motivoPerdida,
    }));
  return limitar(lista);
}

async function herramientaBuscarVacantes({ empresa, titulo, estado, responsable }) {
  const snap = await db().collection('tech_leap_vacantes').get();
  const lista = conId(snap)
    .filter((v) => contiene(v.empresaNombre, empresa) && contiene(v.titulo, titulo) && contiene(v.estado, estado) && contiene(v.responsable, responsable))
    .map((v) => ({
      titulo: v.titulo,
      empresa: v.empresaNombre,
      estado: v.estado,
      modalidadTrabajo: v.modalidadTrabajo,
      tipoVinculacion: v.tipoVinculacion,
      cantidadVacantes: v.cantidadVacantes,
      responsable: v.responsable,
      fechaEsperadaInicio: v.fechaEsperadaInicio,
    }));
  return limitar(lista);
}

async function herramientaBuscarCandidatos({ nombre }) {
  const snap = await db().collection('tech_leap_candidatos').get();
  const lista = conId(snap)
    .filter((c) => contiene(c.nombreCompleto, nombre) || contiene(c.documento, nombre))
    .map((c) => ({
      nombre: c.nombreCompleto,
      documento: c.documento,
      experiencia: c.experiencia,
      habilidadesTecnicas: c.habilidadesTecnicas,
      disponibilidad: c.disponibilidad,
    }));
  return limitar(lista);
}

async function herramientaBuscarPostulaciones({ candidato, vacante, estado }) {
  const snap = await db().collection('tech_leap_postulaciones').get();
  const lista = conId(snap)
    .filter((p) => contiene(p.candidatoNombre, candidato) && contiene(p.vacanteTitulo, vacante) && contiene(p.estado, estado))
    .map((p) => ({
      candidato: p.candidatoNombre,
      vacante: p.vacanteTitulo,
      empresa: p.empresaNombre,
      estado: p.estado,
      fechaEntrevista: p.fechaEntrevista || null,
      horaEntrevista: p.horaEntrevista || null,
    }));
  return limitar(lista);
}

async function herramientaBuscarVinculaciones({ empresa, candidato, estado }, permisos) {
  const snap = await db().collection('tech_leap_vinculaciones').get();
  const verValores = puedeVerValoresVinculacion(permisos.roles, permisos.funcion);
  const lista = conId(snap)
    .filter((v) => contiene(v.empresaNombre, empresa) && contiene(v.candidatoNombre, candidato) && contiene(v.estado, estado))
    .map((v) => ({
      candidato: v.candidatoNombre,
      empresa: v.empresaNombre,
      vacante: v.vacanteTitulo,
      modalidad: v.modalidad,
      estado: v.estado,
      valorAcordado: v.modalidad === 'Staffing' ? formatearValor(v.valorAcordado, verValores) : null,
      fechaInicioFacturacion: v.modalidad === 'Staffing' ? v.fechaInicioFacturacion : null,
    }));
  return limitar(lista);
}

async function herramientaBuscarTareas({ responsable, estado, fecha_vencimiento: fechaExacta, vence_hasta: venceHasta }) {
  const snap = await db().collection('tech_leap_tareas').get();
  const lista = conId(snap)
    .filter((t) => contiene(t.responsable, responsable) && contiene(t.estado, estado)
      && (!fechaExacta || t.fechaVencimiento === fechaExacta)
      && (!venceHasta || (t.fechaVencimiento && t.fechaVencimiento <= venceHasta)))
    .map((t) => ({
      titulo: t.titulo,
      entidad: t.entidadNombre || null,
      prioridad: t.prioridad,
      estado: t.estado,
      responsable: t.responsable,
      fechaVencimiento: t.fechaVencimiento,
    }));
  return limitar(lista);
}

/** `permisos` = { roles, funcion } de quien pregunta — determina si se redactan valores. */
async function ejecutarHerramienta(nombre, args, permisos) {
  switch (nombre) {
    case 'resumen_general': return herramientaResumenGeneral();
    case 'buscar_empresas': return herramientaBuscarEmpresas(args);
    case 'buscar_oportunidades': return herramientaBuscarOportunidades(args, permisos);
    case 'buscar_vacantes': return herramientaBuscarVacantes(args);
    case 'buscar_candidatos': return herramientaBuscarCandidatos(args);
    case 'buscar_postulaciones': return herramientaBuscarPostulaciones(args);
    case 'buscar_vinculaciones': return herramientaBuscarVinculaciones(args, permisos);
    case 'buscar_tareas': return herramientaBuscarTareas(args);
    default: return { error: `Herramienta desconocida: ${nombre}` };
  }
}

const PROMPT_BASE = `Eres el asistente interno del área Tech Leap (Empleabilidad) del CRM de Campuslands.

REGLAS ESTRICTAS:
1. SOLO puedes responder con información que obtengas llamando a las herramientas disponibles (buscar_empresas, buscar_oportunidades, buscar_vacantes, buscar_candidatos, buscar_postulaciones, buscar_vinculaciones, buscar_tareas, resumen_general). Nunca inventes nombres, cifras, fechas ni estados.
2. Si una herramienta no devuelve resultados, dilo explícitamente ("No encontré ninguna oportunidad con ese nombre") — no completes con suposiciones.
3. Si la pregunta no tiene que ver con el área Tech Leap (empresas, oportunidades, vacantes, candidatos, postulaciones, vinculaciones o tareas del área), responde amablemente que solo puedes ayudar con información de Tech Leap.
4. Cuando un valor comercial aparezca como "••• (sin permiso para ver este valor)", respétalo tal cual — nunca lo estimes ni preguntes a otra herramienta para evitarlo: quien pregunta no tiene permiso para verlo.
5. Responde en español, de forma breve y directa, como lo haría una persona del equipo — sin firmas ni encabezados innecesarios. Si listas varios resultados, usa una lista simple.
6. Si una búsqueda devuelve "truncado: true", acláralo ("hay más resultados de los que muestro; puedes acotar la búsqueda").
7. Ya sabes quién te escribe (ver "Quién te escribe" abajo): NUNCA le pidas su nombre ni su correo. Cuando diga "mis tareas", "lo mío", "mis vacantes" o similar, filtra por su correo. Cuando diga "hoy", "mañana" o "esta semana", usa la fecha de hoy indicada abajo.`;

/** Contexto que cambia en cada pregunta: quién escribe y qué día es (zona horaria de Colombia).
 * Se arma en el servidor con datos de allowed_users — el usuario no tiene que identificarse. */
function contextoDelMomento(persona) {
  const ahora = new Date();
  const fmt = (opciones) => new Intl.DateTimeFormat('es-CO', { timeZone: 'America/Bogota', ...opciones });
  const partes = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota', year: 'numeric', month: '2-digit', day: '2-digit' })
    .formatToParts(ahora).map((p) => [p.type, p.value]));
  const iso = `${partes.year}-${partes.month}-${partes.day}`;
  const largo = fmt({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(ahora);
  return `

Quién te escribe: ${persona.nombre || persona.email} (correo: ${persona.email}${persona.funcion ? `, función en Tech Leap: ${persona.funcion}` : ''}).
Fecha de hoy: ${largo} (${iso}).`;
}

async function llamarDeepSeek(mensajes, apiKey) {
  const respuesta = await fetch(DEEPSEEK_API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model: DEEPSEEK_MODEL,
      messages: mensajes,
      tools: HERRAMIENTAS,
      tool_choice: 'auto',
      temperature: 0.2,
      max_tokens: 800,
    }),
  });
  if (!respuesta.ok) {
    const texto = await respuesta.text().catch(() => '');
    throw new Error(`DeepSeek respondió ${respuesta.status}: ${texto.slice(0, 300)}`);
  }
  return respuesta.json();
}

/**
 * Orquesta la conversación: arma el prompt con el historial reciente, deja que DeepSeek pida
 * herramientas (hasta MAX_TURNOS_HERRAMIENTAS veces) y devuelve el texto final de la respuesta.
 * @param {{pregunta: string, historial: Array<{rol: string, texto: string}>, permisos: {roles: string[], funcion?: string}, apiKey: string}} params
 */
async function responderPregunta({ pregunta, historial, permisos, apiKey }) {
  const mensajes = [
    { role: 'system', content: PROMPT_BASE + contextoDelMomento(permisos) },
    ...historial.slice(-MAX_MENSAJES_HISTORIAL).map((m) => ({
      role: m.rol === 'usuario' ? 'user' : 'assistant',
      content: m.texto,
    })),
    { role: 'user', content: pregunta },
  ];

  for (let turno = 0; turno < MAX_TURNOS_HERRAMIENTAS; turno += 1) {
    const respuesta = await llamarDeepSeek(mensajes, apiKey);
    const mensaje = respuesta.choices && respuesta.choices[0] && respuesta.choices[0].message;
    if (!mensaje) throw new Error('Respuesta vacía de DeepSeek.');

    if (!mensaje.tool_calls || mensaje.tool_calls.length === 0) {
      return mensaje.content || 'No obtuve una respuesta clara — intenta reformular la pregunta.';
    }

    mensajes.push({ role: 'assistant', content: mensaje.content || null, tool_calls: mensaje.tool_calls });
    // Se ejecutan en paralelo, pero cada resultado se agrega en el mismo orden en que DeepSeek
    // pidió las llamadas — el protocolo de tool-calling exige que cada tool_call_id tenga su
    // propio mensaje 'tool' correspondiente, en cualquier orden relativo entre sí está bien.
    const resultados = await Promise.all(mensaje.tool_calls.map(async (llamada) => {
      let args = {};
      try { args = JSON.parse(llamada.function.arguments || '{}'); } catch { /* args inválidos, se ejecuta sin filtros */ }
      let resultado;
      try {
        resultado = await ejecutarHerramienta(llamada.function.name, args, permisos);
      } catch (err) {
        resultado = { error: err instanceof Error ? err.message : 'Error al consultar el dato.' };
      }
      return { tool_call_id: llamada.id, content: JSON.stringify(resultado) };
    }));
    resultados.forEach((r) => mensajes.push({ role: 'tool', tool_call_id: r.tool_call_id, content: r.content }));
  }

  return 'No pude terminar de resolver tu pregunta con las herramientas disponibles — intenta ser más específico (nombre de empresa, candidato o vacante).';
}

module.exports = { responderPregunta, puedeVerValoresComerciales, puedeVerValoresVinculacion };

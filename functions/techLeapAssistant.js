// Asistente de IA del área Tech Leap (Empleabilidad) — responde preguntas de quien trabaja en
// el área usando SOLO datos reales de sus propias colecciones de Firestore, vía "tool calling"
// (function calling) sobre la API de DeepSeek (compatible con el formato de OpenAI). Nunca se le
// da al modelo el catálogo completo de datos: cada pregunta dispara 1+ llamadas a herramientas
// que consultan Firestore con Admin SDK, y el modelo solo puede usar lo que esas herramientas le
// devuelven — así se cumple "que no se invente nada" sin depender de que el modelo se porte bien
// por sí solo.
//
// Es el motor de Tech Leap dentro de Orbit, el asistente general (ver asistenteAreas/orbit.js). Lo usan los dos canales (ver index.js): el
// widget web del CRM (orbitEnviarMensaje, onCall) y el webhook de WhatsApp (techLeapChatbotWebhook, onRequest). Ambos comparten esta
// misma lógica — un solo lugar donde vive el prompt, las herramientas y la restricción de
// valores comerciales, para que las dos vías respondan exactamente igual.

const { getFirestore } = require('firebase-admin/firestore');
const { prepararAccion, textoMasivoWeb } = require('./techLeapAcciones');
const { aFormatoWhatsApp, cuerpoListaDesdeRespuesta } = require('./whatsappFormato');
const { bloquePersonalidad, nombreDelAgente, nombreParaDirigirse } = require('./asistenteAreas/personalidad');
const escrituras = require('./asistenteAreas/escrituras');
const opcionesElegir = require('./asistenteAreas/opciones');
const { lineasManual } = require('./asistenteAreas/escrituras/manual');
const {
  numeroDeCampo, limiteDeMonto, enRangoMonto, rangoDeFecha, limitesDeFecha, enRangoFechas, ordenarLista, parametroOrden, ordenaPorValor,
} = require('./asistenteAreas/comun');

const DEEPSEEK_API_URL = 'https://api.deepseek.com/chat/completions';
const DEEPSEEK_MODEL = 'deepseek-chat';
// Tope de llamadas a DeepSeek por pregunta. Una consulta normal usa 2 (herramienta y respuesta); el tope solo corta bucles.
// Bajarlo a 4 hizo que cadenas de búsquedas más largas terminaran sin respuesta, así que se mantiene el valor original.
const MAX_TURNOS_HERRAMIENTAS = 6;
const MAX_RESULTADOS_POR_HERRAMIENTA = 15;
const MAX_MENSAJES_HISTORIAL = 20;

// --- Permisos de valores: fuente única compartida con la web (src/features/tech-leap/reglas). ---
const reglas = require('./reglasTechLeap.generado');
const puedeVerValoresComerciales = (roles, funcion) => reglas.puedeVerValoresComercialesTechLeap(roles, funcion);
const puedeVerValoresVinculacion = (roles, funcion) => reglas.puedeVerValoresVinculacionTechLeap(roles, funcion);
// Documento, correo, teléfono, observaciones y resultados de un candidato viven en tech_leap_candidatos_datos.
const puedeVerDatosPersonales = (permisos) => reglas.puedeVerDatosPersonalesCandidatoTechLeap(permisos.roles, permisos.funcion);

// --- Utilidades ---

function db() {
  return getFirestore();
}

function normalizarTexto(v) {
  return String(v || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

function contiene(campo, buscado) {
  if (!buscado) return true;
  return normalizarTexto(campo).includes(normalizarTexto(buscado));
}

/** Timestamp de Firestore, Date o string → YYYY-MM-DD (para mostrar cuándo se registró algo). */
function comoFechaISO(valor) {
  const d = valor && typeof valor.toDate === 'function' ? valor.toDate() : new Date(valor);
  return Number.isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10);
}

function conId(snap) {
  return snap.docs.map((d) => ({ ...d.data(), id: d.id }));
}

/** Cuenta la lista COMPLETA por cada criterio: { etapa: (item) => item.etapa } → { etapa: { Ganada: 24, … } }. */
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

/** Devuelve las primeras filas Y los conteos de TODA la lista. Los conteos se calculan sobre la
 * lista completa (antes de recortar): el modelo debe usarlos para cualquier cifra, nunca contar las
 * filas mostradas (que son solo una muestra cuando hay "truncado"). */
function limitar(lista, criterios) {
  const base = { total: lista.length };
  if (criterios) base.conteos_sobre_todos_los_resultados = contarPor(lista, criterios);
  if (lista.length <= MAX_RESULTADOS_POR_HERRAMIENTA) return { ...base, mostrados: lista };
  return {
    ...base,
    mostrados: lista.slice(0, MAX_RESULTADOS_POR_HERRAMIENTA),
    truncado: true,
    aviso: `Solo se muestran ${MAX_RESULTADOS_POR_HERRAMIENTA} de ${lista.length}. Para cualquier cifra usa "total" y "conteos_sobre_todos_los_resultados", NO cuentes las filas mostradas.`,
  };
}

/** Fecha de hoy (YYYY-MM-DD) en Colombia. */
function hoyISO() {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota', year: 'numeric', month: '2-digit', day: '2-digit' })
    .formatToParts(new Date()).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}`;
}

// Mismos criterios de "activo" que el CRM (oportunidadesData.ts / vacantesData.ts).
const ETAPAS_ACTIVAS = ['Identificada', 'Requerimiento levantado', 'En gestión', 'Perfiles enviados', 'En entrevistas', 'En negociación'];
const ESTADOS_VACANTE_ACTIVOS = ['Abierta', 'En búsqueda de perfiles', 'Perfiles presentados', 'En evaluación por la empresa'];

const REDACTADO = '••• (sin permiso para ver este valor)';

/** Formatea un monto en COP como el resto del CRM, o lo redacta si el permiso no lo permite. */
function formatearValor(monto, permitido) {
  if (!permitido) return REDACTADO;
  if (monto === undefined || monto === null) return null;
  return `$${Number(monto).toLocaleString('es-CO')}`;
}

/** Un dato sensible sin permiso se redacta sin leer su valor; con permiso se devuelve tal cual (o null). */
function redactar(valor, permitido) {
  if (!permitido) return REDACTADO;
  return valor ?? null;
}

/** Valor de un campo que vive en el documento hermano de valores; si ese documento no existe (datos anteriores a la separación),
 * el que quede en el principal. */
function valorDe(item, valores, campo) {
  const hermano = valores.get(item.id);
  return hermano && hermano[campo] !== undefined ? hermano[campo] : item[campo];
}

/** Documentos de valores de una colección por id. Solo se leen si quien pregunta puede verlos. */
async function valoresPorId(coleccion) {
  const snap = await db().collection(coleccion).get();
  return new Map(snap.docs.map((d) => [d.id, d.data()]));
}

// --- Definición de herramientas (formato function-calling estilo OpenAI/DeepSeek) ---

/** Única herramienta que "pide hacer algo" — NUNCA ejecuta: solo valida y devuelve una propuesta
 * (ver techLeapAcciones.js). La ejecución ocurre únicamente cuando la persona pulsa Confirmar, en
 * la Cloud Function de confirmación, que vuelve a comprobar permisos y estado. */
const HERRAMIENTA_PROPONER_ACCION = {
  type: 'function',
  function: {
    name: 'proponer_accion',
    description: 'Úsala cuando el usuario PIDE HACER un cambio (mover de etapa/estado, crear o completar una tarea, o eliminar tareas vencidas), no cuando solo pregunta. Para crear, editar o eliminar fichas usa crear_registro, editar_registro o eliminar_registro. Antes debes haber buscado la entidad para conocer su id (excepto crear_tarea). NO ejecuta nada: prepara la propuesta y la pantalla mostrará los botones Confirmar/Cancelar. Después de llamarla, explica en una frase qué vas a hacer y pregunta si confirma.',
    parameters: {
      type: 'object',
      properties: {
        tipo: {
          type: 'string',
          enum: [
            'cambiar_etapa_oportunidad', 'cambiar_estado_vacante', 'cambiar_estado_postulacion', 'cambiar_estado_vinculacion',
            'cambiar_estado_tarea', 'crear_tarea',
          ],
        },
        id: { type: 'string', description: 'Id de la entidad, tal como lo devolvió la búsqueda. No aplica a crear_tarea.' },
        estado_nuevo: { type: 'string', description: 'Nueva etapa (oportunidad) o nuevo estado (vacante, postulación, vinculación, tarea).' },
        motivo: { type: 'string', description: 'Motivo del cambio. OBLIGATORIO al cambiar etapa/estado de oportunidad, vacante, postulación o vinculación. Si el usuario no lo dio, pídeselo antes de llamar esta herramienta.' },
        fecha: { type: 'string', description: 'Solo postulación a "En entrevista" o "En prueba técnica": fecha YYYY-MM-DD.' },
        hora: { type: 'string', description: 'Solo esos mismos estados, opcional: hora HH:mm en 24 horas.' },
        titulo: { type: 'string', description: 'Solo crear_tarea: título de la tarea.' },
        descripcion: { type: 'string', description: 'Solo crear_tarea, opcional.' },
        prioridad: { type: 'string', enum: ['Baja', 'Media', 'Alta', 'Urgente'], description: 'Solo crear_tarea, por defecto Media.' },
        responsable: { type: 'string', description: 'Solo crear_tarea: correo del responsable; por defecto, quien pide la tarea.' },
        fecha_vencimiento: { type: 'string', description: 'Solo crear_tarea: fecha YYYY-MM-DD.' },
      },
      required: ['tipo'],
    },
  },
};

/** Herramientas que devuelven una propuesta con botones (la persona confirma; nunca se ejecutan desde el modelo). */
const ESCRITURAS_TECH_LEAP = ['crear_registro', 'editar_registro', 'eliminar_registro'];
const ACCIONES_PROPUESTAS = ['proponer_accion', ...ESCRITURAS_TECH_LEAP];

const HERRAMIENTAS_CONSULTA = [
  {
    type: 'function',
    function: {
      name: 'no_requiere_datos',
      description: 'Úsala SOLO cuando el mensaje es un saludo, un agradecimiento, una despedida o una pregunta que no necesita consultar datos del área (p. ej. "¿qué puedes hacer?"). Para CUALQUIER pregunta sobre personas, empresas, oportunidades, vacantes, candidatos, postulaciones, vinculaciones o tareas, usa las herramientas de búsqueda: nunca respondas de memoria ni afirmes que algo "no existe" sin haberlo buscado.',
      parameters: { type: 'object', properties: {}, required: [] },
    },
  },
  {
    type: 'function',
    function: {
      name: 'resumen_general',
      description: 'Devuelve las cifras EXACTAS de toda el área (no una muestra): oportunidades (total, activas, por etapa y modalidad), vacantes (total, activas, por estado), candidatos, postulaciones por estado, vinculaciones por estado y modalidad, y tareas (por estado, pendientes y vencidas). Úsala SIEMPRE para preguntas de cantidad o generales ("¿cuántas…?", "¿cómo vamos?", "dame un resumen", "por etapa").',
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
      description: 'Busca oportunidades comerciales de Tech Leap por empresa, etapa, modalidad, responsable, fecha estimada de cierre o rango de valor. Sin permiso de valores comerciales no se puede filtrar ni ordenar por valor.',
      parameters: {
        type: 'object',
        properties: {
          empresa: { type: 'string', description: 'Nombre o parte del nombre de la empresa.' },
          etapa: { type: 'string', description: 'Etapa exacta: Identificada, Requerimiento levantado, En gestión, Perfiles enviados, En entrevistas, En negociación, Ganada, Perdida o Pausada.' },
          modalidad: { type: 'string', description: 'Aprendiz SENA, Talent Pool o Staffing.' },
          responsable: { type: 'string', description: 'Correo o parte del nombre del responsable.' },
          contacto: { type: 'string', description: 'Nombre, correo o teléfono de la persona de contacto en la empresa.' },
          cierre_desde: { type: 'string', description: 'Fecha estimada de cierre desde esta fecha, formato YYYY-MM-DD.' },
          cierre_hasta: { type: 'string', description: 'Fecha estimada de cierre hasta esta fecha, formato YYYY-MM-DD.' },
          valor_min: { type: 'string', description: 'Valor estimado mínimo en pesos, solo el número (p. ej. 4500000). Solo con permiso de valores comerciales.' },
          valor_max: { type: 'string', description: 'Valor estimado máximo en pesos, solo el número. Solo con permiso de valores comerciales.' },
          orden: parametroOrden('Cómo ordenar: mas_reciente o mas_antiguo (por fecha estimada de cierre); mayor_valor o menor_valor (solo con permiso de valores comerciales). Sin orden, el de los datos.'),
        },
        required: [],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'empresas_potenciales',
      description: 'Ordena las empresas con más potencial comercial para Tech Leap en un mes: las que tienen oportunidades activas más avanzadas y con cierre estimado en ese mes. Úsala para "¿cuáles son las empresas más potenciales / los mejores prospectos / dónde debo enfocarme este mes?". Devuelve el ranking ya calculado con el criterio usado, el motivo de cada empresa y sus oportunidades: NO lo recalcules con buscar_oportunidades. Con permiso de valores comerciales también usa el valor estimado para desempatar y lo muestra.',
      parameters: {
        type: 'object',
        properties: {
          mes: { type: 'string', description: 'Mes a evaluar en formato AAAA-MM (p. ej. 2026-11). Sin indicarlo, el mes actual.' },
          limite: { type: 'string', description: 'Cuántas empresas devolver (de 1 a 10). Sin indicarlo, 5.' },
          modalidad: { type: 'string', description: 'Aprendiz SENA, Talent Pool o Staffing: solo cuenta oportunidades de esa modalidad.' },
          responsable: { type: 'string', description: 'Correo o parte del nombre del responsable: solo cuenta sus oportunidades ("mis empresas potenciales" → el correo de quien pregunta).' },
        },
        required: [],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'buscar_vacantes',
      description: 'Busca vacantes por empresa, título del cargo, estado, responsable o fecha esperada de inicio.',
      parameters: {
        type: 'object',
        properties: {
          empresa: { type: 'string' },
          titulo: { type: 'string', description: 'Título o parte del título del cargo.' },
          inicio_desde: { type: 'string', description: 'Fecha esperada de inicio desde esta fecha, formato YYYY-MM-DD.' },
          inicio_hasta: { type: 'string', description: 'Fecha esperada de inicio hasta esta fecha, formato YYYY-MM-DD.' },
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
      description: 'Busca candidatos por nombre, habilidades, experiencia o disponibilidad, o por fecha de registro (registrado_desde y registrado_hasta, YYYY-MM-DD). La búsqueda por número de documento, correo o teléfono solo está disponible para quien tiene permiso de datos personales; sin ese permiso no se buscan esos datos. Devuelve su id, su perfil, en qué vacantes está postulado y sus vinculaciones, para poder explicar quién es y por qué está registrado. Nunca devuelve documento, correo, teléfono, observaciones ni resultados, aunque la búsqueda haya sido por ellos. Para preguntas del tipo "¿existe alguien con este correo/teléfono?" solo sirve con ese permiso: sin él, dilo y no afirmes que nadie existe con ese dato.',
      parameters: {
        type: 'object',
        properties: { registrado_desde: { type: 'string', description: 'Candidatos registrados desde esta fecha, formato YYYY-MM-DD.' }, registrado_hasta: { type: 'string', description: 'Candidatos registrados hasta esta fecha, formato YYYY-MM-DD.' }, texto: { type: 'string', description: 'Lo que se sepa de la persona: nombre, una habilidad o, solo con permiso de datos personales, documento, correo o teléfono. Búsqueda parcial, sin importar mayúsculas ni tildes.' } },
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
          entrevista_desde: { type: 'string', description: 'Entrevista o prueba desde esta fecha, formato YYYY-MM-DD.' },
          entrevista_hasta: { type: 'string', description: 'Entrevista o prueba hasta esta fecha, formato YYYY-MM-DD.' },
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
      description: 'Busca vinculaciones (candidatos ya formalizados con una empresa) por empresa, candidato, estado o rango de valor acordado (solo Staffing tiene valor). Sin permiso de valores de vinculaciones no se puede filtrar ni ordenar por valor.',
      parameters: {
        type: 'object',
        properties: {
          empresa: { type: 'string' },
          candidato: { type: 'string' },
          valor_min: { type: 'string', description: 'Valor acordado mínimo en pesos, solo el número. Solo con permiso de valores de vinculaciones.' },
          valor_max: { type: 'string', description: 'Valor acordado máximo en pesos, solo el número. Solo con permiso de valores de vinculaciones.' },
          orden: parametroOrden('Cómo ordenar por valor acordado: mayor_valor o menor_valor (solo con permiso de valores de vinculaciones). Sin orden, el de los datos.', ['mayor_valor', 'menor_valor']),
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
      description: 'Busca tareas del equipo por responsable, estado (Pendiente, En progreso, Pausada, Completada) o fecha de vencimiento. Para "mis tareas" usa el correo de quien pregunta (ver "Quién te escribe" en las instrucciones), sin pedírselo.',
      parameters: {
        type: 'object',
        properties: {
          responsable: { type: 'string', description: 'Correo del responsable.' },
          estado: { type: 'string' },
          fecha_vencimiento: { type: 'string', description: 'Fecha exacta de vencimiento, formato YYYY-MM-DD (p. ej. la de hoy).' },
          orden: parametroOrden('Por fecha de vencimiento: mas_antiguo (la que vence antes primero) o mas_reciente (la que vence después primero). Sin orden, el de los datos.', ['mas_antiguo', 'mas_reciente']),
          vence_hasta: { type: 'string', description: 'Incluye las tareas que vencen en esta fecha o antes (YYYY-MM-DD), útil para "vencidas" o "de esta semana".' },
        },
        required: [],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'buscar_historial',
      description: 'Historial de cambios de oportunidades, vacantes y candidatos: quién cambió una etapa o un estado, cuándo y de qué valor a qué valor. Sirve para preguntas de trazabilidad ("quién movió esta oportunidad", "cuándo cambió la etapa", "qué se cambió esta semana"). Limitaciones que debes decir si preguntan por ellas: NO registra quién reasignó un responsable (ese cambio no queda en el historial) y una actualización de datos solo aparece como "Actualización de datos", sin decir qué campo cambió.',
      parameters: {
        type: 'object',
        properties: {
          entidad_tipo: { type: 'string', enum: ['Oportunidad', 'Vacante', 'Candidato'], description: 'Tipo de registro del cambio.' },
          texto: { type: 'string', description: 'Nombre de la oportunidad, título de la vacante o nombre del candidato (parte del nombre).' },
          campo: { type: 'string', description: 'Campo que cambió, p. ej. etapa, estado, estadoTechLeap o soporte.' },
          responsable: { type: 'string', description: 'Correo o parte del nombre de quien hizo el cambio.' },
          desde: { type: 'string', description: 'Cambios hechos desde esta fecha, formato YYYY-MM-DD.' },
          hasta: { type: 'string', description: 'Cambios hechos hasta esta fecha, formato YYYY-MM-DD.' },
          orden: parametroOrden('mas_reciente (por defecto) o mas_antiguo.', ['mas_reciente', 'mas_antiguo']),
        },
        required: [],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'buscar_documentos_formalizacion',
      description: 'Estado de los documentos de formalización de las oportunidades (cotizaciones, propuestas, acuerdos, contratos) y de las vinculaciones (formatos de vinculación): en qué estado está cada uno, cuántas versiones tiene y quién lo actualizó por última vez. No entrega los archivos.',
      parameters: {
        type: 'object',
        properties: {
          entidad_tipo: { type: 'string', enum: ['Oportunidad', 'Vinculacion'], description: 'De qué es el documento.' },
          texto: { type: 'string', description: 'Nombre de la oportunidad o de la vinculación (parte del nombre).' },
          tipo_documento: {
            type: 'string',
            enum: ['Cotización', 'Propuesta comercial', 'Acuerdo comercial', 'Contrato', 'Contrato de aprendizaje', 'Formato de vinculación', 'Otro'],
            description: 'Tipo de documento.',
          },
          estado: {
            type: 'string',
            enum: ['Borrador', 'En revisión', 'Aprobado', 'Rechazado', 'Pendiente de firma', 'Firmado'],
            description: 'Estado del documento. Los pendientes de cerrar son Borrador, En revisión y Pendiente de firma.',
          },
        },
        required: [],
      },
    },
  },
];

// Consultas, propuestas de cambio y escrituras por entidad (crear, editar, eliminar): las escrituras solo PROPONEN.
const HERRAMIENTAS = [...HERRAMIENTAS_CONSULTA, ...escrituras.herramientasDeEscritura('tech-leap'), opcionesElegir.HERRAMIENTA];

// --- Ejecución de herramientas (Admin SDK — ignora firestore.rules, así que la restricción de
// valores comerciales se aplica aquí explícitamente, no delegada a las reglas). ---

async function herramientaResumenGeneral() {
  const [opSnap, vacSnap, vincSnap, tareaSnap, postSnap, candSnap] = await Promise.all([
    db().collection('tech_leap_oportunidades').get(),
    db().collection('tech_leap_vacantes').get(),
    db().collection('tech_leap_vinculaciones').get(),
    db().collection('tech_leap_tareas').get(),
    db().collection('tech_leap_postulaciones').get(),
    db().collection('tech_leap_candidatos').count().get(),
  ]);
  const contar = (docs, campo) => contarPor(docs.map((d) => d.data()), { x: (i) => i[campo] }).x;
  const ops = opSnap.docs.map((d) => d.data());
  const vacs = vacSnap.docs.map((d) => d.data());
  const tareas = tareaSnap.docs.map((d) => d.data());
  const hoy = hoyISO();
  // Una tarea pausada no está pendiente ni vencida: se detuvo a propósito.
  const abiertas = tareas.filter((t) => !reglas.esTareaSinVencimiento(t.estado));
  return {
    nota: 'Estas cifras cubren TODOS los registros (no son una muestra). Úsalas tal cual para responder conteos.',
    oportunidades_total: ops.length,
    oportunidades_activas: ops.filter((o) => ETAPAS_ACTIVAS.includes(o.etapa)).length,
    oportunidades_por_etapa: contar(opSnap.docs, 'etapa'),
    oportunidades_por_modalidad: contar(opSnap.docs, 'modalidad'),
    vacantes_total: vacs.length,
    vacantes_activas: vacs.filter((v) => ESTADOS_VACANTE_ACTIVOS.includes(v.estado)).length,
    vacantes_por_estado: contar(vacSnap.docs, 'estado'),
    candidatos_total: candSnap.data().count,
    postulaciones_total: postSnap.size,
    postulaciones_por_estado: contar(postSnap.docs, 'estado'),
    vinculaciones_total: vincSnap.size,
    vinculaciones_por_estado: contar(vincSnap.docs, 'estado'),
    vinculaciones_por_modalidad: contar(vincSnap.docs, 'modalidad'),
    tareas_por_estado: contarPor(tareas, { x: (t) => t.estado }).x,
    tareas_pendientes: abiertas.length,
    tareas_vencidas: abiertas.filter((t) => t.fechaVencimiento && t.fechaVencimiento < hoy).length,
  };
}

async function herramientaBuscarEmpresas({ texto }) {
  const snap = await db().collection('empresas').get();
  const lista = conId(snap)
    .filter((e) => !texto || contiene(e.nombre, texto) || contiene(e.sector, texto))
    .map((e) => ({ nombre: e.nombre, sector: e.sector, estado: e.estado, ciudad: e.ciudad, estadoTechLeap: e.estadoTechLeap }));
  return limitar(lista);
}

/** Quien no ve valores comerciales no puede filtrar ni ordenar por ellos: filtrar revelaría cifras que no le tocan. */
const MENSAJE_SIN_VALORES_COMERCIALES = 'No tienes permiso para ver valores comerciales, así que no puedo filtrar ni ordenar por valor.';

async function herramientaBuscarOportunidades({
  empresa, etapa, modalidad, responsable, contacto, cierre_desde: cierreDesde, cierre_hasta: cierreHasta, valor_min: min, valor_max: max, orden,
}, permisos) {
  const verValores = puedeVerValoresComerciales(permisos.roles, permisos.funcion);
  const fechas = limitesDeFecha(cierreDesde, cierreHasta);
  const valorMin = limiteDeMonto(min);
  const valorMax = limiteDeMonto(max);
  if (!verValores && (valorMin !== null || valorMax !== null || ordenaPorValor(orden))) throw new Error(MENSAJE_SIN_VALORES_COMERCIALES);
  const snap = await db().collection('tech_leap_oportunidades').get();
  const valores = verValores ? await valoresPorId('tech_leap_oportunidades_valores') : new Map();
  const valorEstimadoDe = (o) => numeroDeCampo(valorDe(o, valores, 'valorEstimado'));
  const filtradas = conId(snap)
    .filter((o) => contiene(o.empresaNombre, empresa) && contiene(o.etapa, etapa) && contiene(o.modalidad, modalidad) && contiene(o.responsable, responsable)
      && (!contacto || [o.contactoNombre, o.contactoEmail, o.contactoTelefono].some((c) => contiene(c, contacto)))
      && enRangoFechas(rangoDeFecha(o.fechaEstimadaCierre), fechas.desde, fechas.hasta)
      && enRangoMonto(valorEstimadoDe(o), valorMin, valorMax));
  const lista = ordenarLista(filtradas, orden, { fecha: (o) => rangoDeFecha(o.fechaEstimadaCierre)?.inicio, valor: valorEstimadoDe })
    .map((o) => ({
      id: o.id,
      nombre: o.nombre,
      empresa: o.empresaNombre,
      etapa: o.etapa,
      modalidad: o.modalidad,
      valorEstimado: formatearValor(valorDe(o, valores, 'valorEstimado'), verValores),
      responsable: o.responsable,
      contacto: o.contactoNombre,
      contactoCorreo: o.contactoEmail || null,
      contactoTelefono: o.contactoTelefono || null,
      fechaEstimadaCierre: o.fechaEstimadaCierre,
      motivoPerdida: o.motivoPerdida,
    }));
  return limitar(lista, { por_etapa: (o) => o.etapa, por_modalidad: (o) => o.modalidad, por_responsable: (o) => o.responsable });
}

// --- Empresas con más potencial en un mes ---

/** Cuánto pesa cada etapa activa: cuanto más cerca del cierre, más potencial (Identificada = 1 … En negociación = 6). */
const PESO_ETAPA = Object.fromEntries(ETAPAS_ACTIVAS.map((etapa, i) => [etapa, i + 1]));
/** Puntos extra de una oportunidad cuyo cierre estimado cae en el mes evaluado: es lo que pide «para este mes». Igual al mayor peso de etapa, así toda
 * empresa con un cierre estimado en el mes va antes que cualquiera sin él; dentro de cada grupo manda la etapa. */
const BONO_CIERRE_EN_MES = 6;
/** Cada oportunidad activa adicional de una misma empresa suma poco: pesa más una oportunidad avanzada que varias iniciales. */
const BONO_POR_OPORTUNIDAD_ADICIONAL = 0.5;
const LIMITE_EMPRESAS_POTENCIALES = 10;
const EMPRESAS_POTENCIALES_POR_DEFECTO = 5;

/** `AAAA-MM` → { mes, inicio, fin } del mes, o null si no es un mes válido. */
function limitesDeMes(mes) {
  const m = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(String(mes || '').trim());
  if (!m) return null;
  const ultimo = new Date(Date.UTC(Number(m[1]), Number(m[2]), 0)).getUTCDate();
  return { mes: `${m[1]}-${m[2]}`, inicio: `${m[1]}-${m[2]}-01`, fin: `${m[1]}-${m[2]}-${String(ultimo).padStart(2, '0')}` };
}

/**
 * Ordena las empresas por potencial comercial en el mes. Función pura: recibe las oportunidades ya leídas.
 * Potencial de una oportunidad ACTIVA = peso de su etapa (1 a 6) + 6 si su cierre estimado cae en el mes (las del mes van antes que las demás). El de la empresa = el de su mejor
 * oportunidad + 0,5 por cada otra oportunidad activa. Desempata el valor estimado total (solo si se puede ver) y, al final, el nombre.
 */
function calcularEmpresasPotenciales(oportunidades, { inicioMes, finMes, hoy, valorEstimadoDe = null }) {
  const porEmpresa = new Map();
  oportunidades.filter((o) => ETAPAS_ACTIVAS.includes(o.etapa)).forEach((o) => {
    const cierre = rangoDeFecha(o.fechaEstimadaCierre);
    const cierraEnElMes = enRangoFechas(cierre, inicioMes, finMes);
    const atrasada = !!cierre && cierre.fin < hoy && !cierraEnElMes;
    const puntos = PESO_ETAPA[o.etapa] + (cierraEnElMes ? BONO_CIERRE_EN_MES : 0);
    const clave = o.empresaId || normalizarTexto(o.empresaNombre);
    const grupo = porEmpresa.get(clave) || { empresa: o.empresaNombre, oportunidades: [] };
    grupo.oportunidades.push({ nombre: o.nombre, etapa: o.etapa, modalidad: o.modalidad, responsable: o.responsable, fechaEstimadaCierre: o.fechaEstimadaCierre || null, cierraEnElMes, atrasada, puntos, valor: valorEstimadoDe ? valorEstimadoDe(o) : null });
    porEmpresa.set(clave, grupo);
  });

  return [...porEmpresa.values()].map((g) => {
    const mejor = g.oportunidades.reduce((a, b) => (b.puntos > a.puntos ? b : a));
    const valorTotal = valorEstimadoDe ? g.oportunidades.reduce((suma, o) => suma + (o.valor || 0), 0) : null;
    const motivo = [
      `${mejor.nombre}: ${mejor.etapa}`,
      mejor.cierraEnElMes ? `cierre estimado en el mes (${mejor.fechaEstimadaCierre})` : (mejor.fechaEstimadaCierre ? `cierre estimado ${mejor.fechaEstimadaCierre}` : 'sin fecha de cierre estimada'),
    ].join(', ');
    return {
      empresa: g.empresa,
      puntaje: mejor.puntos + BONO_POR_OPORTUNIDAD_ADICIONAL * (g.oportunidades.length - 1),
      oportunidades_activas: g.oportunidades.length,
      cierran_en_el_mes: g.oportunidades.filter((o) => o.cierraEnElMes).length,
      motivo,
      valorTotal,
      oportunidades: g.oportunidades.sort((a, b) => b.puntos - a.puntos),
    };
  }).sort((a, b) => b.puntaje - a.puntaje || (b.valorTotal || 0) - (a.valorTotal || 0) || normalizarTexto(a.empresa).localeCompare(normalizarTexto(b.empresa)));
}

async function herramientaEmpresasPotenciales({ mes, limite, modalidad, responsable }, permisos) {
  const periodo = limitesDeMes(mes || hoyISO().slice(0, 7));
  if (!periodo) return { error: 'Indica el mes como AAAA-MM, p. ej. 2026-11.' };
  const cuantas = Math.min(Math.max(Math.trunc(Number(limite)) || EMPRESAS_POTENCIALES_POR_DEFECTO, 1), LIMITE_EMPRESAS_POTENCIALES);
  const verValores = puedeVerValoresComerciales(permisos.roles, permisos.funcion);
  const snap = await db().collection('tech_leap_oportunidades').get();
  const valores = verValores ? await valoresPorId('tech_leap_oportunidades_valores') : new Map();
  const oportunidades = conId(snap).filter((o) => contiene(o.modalidad, modalidad) && contiene(o.responsable, responsable));
  const ranking = calcularEmpresasPotenciales(oportunidades, {
    inicioMes: periodo.inicio,
    finMes: periodo.fin,
    hoy: hoyISO(),
    valorEstimadoDe: verValores ? (o) => numeroDeCampo(valorDe(o, valores, 'valorEstimado')) : null,
  });

  const mostradas = ranking.slice(0, cuantas).map((e, i) => ({
    posicion: i + 1,
    empresa: e.empresa,
    puntaje: e.puntaje,
    motivo: e.motivo,
    oportunidades_activas: e.oportunidades_activas,
    cierran_en_el_mes: e.cierran_en_el_mes,
    ...(verValores ? { valorEstimadoTotal: formatearValor(e.valorTotal, true) } : {}),
    oportunidades: e.oportunidades.map((o) => ({
      nombre: o.nombre,
      etapa: o.etapa,
      modalidad: o.modalidad,
      responsable: o.responsable,
      fechaEstimadaCierre: o.fechaEstimadaCierre,
      cierraEnElMes: o.cierraEnElMes,
      ...(o.atrasada ? { atrasada: true } : {}),
      ...(verValores ? { valorEstimado: formatearValor(o.valor, true) } : {}),
    })),
  }));

  return {
    mes: periodo.mes,
    criterio: `Cada oportunidad ACTIVA puntúa por su etapa (Identificada 1, Requerimiento levantado 2, En gestión 3, Perfiles enviados 4, En entrevistas 5, En negociación 6) y suma ${BONO_CIERRE_EN_MES} si su cierre estimado cae en ${periodo.mes}. La empresa toma el puntaje de su mejor oportunidad más ${BONO_POR_OPORTUNIDAD_ADICIONAL} por cada otra activa.${verValores ? ' Empata el valor estimado total.' : ' Quien pregunta no ve valores comerciales: el orden no usa ni muestra valores.'} Es un orden por avance y cercanía de cierre, no una predicción de que vayan a cerrar.`,
    total_empresas_con_oportunidades_activas: ranking.length,
    total_que_cierran_en_el_mes: ranking.filter((e) => e.cierran_en_el_mes > 0).length,
    mostradas,
    ...(ranking.length === 0 ? { aviso: 'No hay oportunidades activas con esos filtros.' } : {}),
    ...(ranking.length > 0 && ranking.every((e) => e.cierran_en_el_mes === 0) ? { aviso: `Ninguna empresa tiene una oportunidad activa con cierre estimado en ${periodo.mes}: el orden se basa solo en la etapa.` } : {}),
  };
}

async function herramientaBuscarVacantes({ empresa, titulo, estado, responsable, inicio_desde: inicioDesde, inicio_hasta: inicioHasta }) {
  const fechas = limitesDeFecha(inicioDesde, inicioHasta);
  const snap = await db().collection('tech_leap_vacantes').get();
  const lista = conId(snap)
    .filter((v) => contiene(v.empresaNombre, empresa) && contiene(v.titulo, titulo) && contiene(v.estado, estado) && contiene(v.responsable, responsable)
      && enRangoFechas(rangoDeFecha(v.fechaEsperadaInicio), fechas.desde, fechas.hasta))
    .map((v) => ({
      id: v.id,
      titulo: v.titulo,
      empresa: v.empresaNombre,
      estado: v.estado,
      modalidadTrabajo: v.modalidadTrabajo,
      tipoVinculacion: v.tipoVinculacion,
      cantidadVacantes: v.cantidadVacantes,
      responsable: v.responsable,
      fechaEsperadaInicio: v.fechaEsperadaInicio,
    }));
  return limitar(lista, { por_estado: (v) => v.estado, por_tipo_vinculacion: (v) => v.tipoVinculacion, por_responsable: (v) => v.responsable });
}

/** Ficha de un candidato con sus postulaciones y vinculaciones. `datos` es su documento de datos personales: solo se incluyen
 * sus campos si `verDatos`. La usan la búsqueda y la ficha de WhatsApp. */
function fichaDeCandidato(c, postulaciones, vinculaciones, datos, verDatos) {
  return {
    id: c.id,
    nombre: c.nombreCompleto,
    experiencia: c.experiencia,
    habilidadesTecnicas: c.habilidadesTecnicas,
    disponibilidad: c.disponibilidad,
    ...(verDatos ? {
      documento: datos.documento ?? null,
      correo: datos.email || null,
      telefono: datos.telefono || null,
      observaciones: datos.observaciones || null,
      resultados: datos.resultadosEvaluacion ?? null,
    } : {}),
    registradoEl: c.createdAt ? comoFechaISO(c.createdAt) : null,
    postulaciones: postulaciones
      .filter((p) => p.candidatoId === c.id)
      .map((p) => ({ vacante: p.vacanteTitulo, empresa: p.empresaNombre, estado: p.estado })),
    vinculaciones: vinculaciones
      .filter((v) => v.candidatoId === c.id)
      .map((v) => ({ empresa: v.empresaNombre, vacante: v.vacanteTitulo, estado: v.estado })),
  };
}

/** Todos los candidatos que coinciden con la búsqueda, sin el tope de la herramienta. La lista de WhatsApp los usa.
 * Documento, correo y teléfono solo se leen y se buscan si quien pregunta puede verlos. */
async function buscarCandidatosCoincidentes({ texto, nombre } = {}, permisos) {
  const buscado = texto || nombre;
  const verDatos = puedeVerDatosPersonales(permisos);
  const [snap, postSnap, vincSnap, datosSnap] = await Promise.all([
    db().collection('tech_leap_candidatos').get(),
    db().collection('tech_leap_postulaciones').get(),
    db().collection('tech_leap_vinculaciones').get(),
    verDatos ? db().collection('tech_leap_candidatos_datos').get() : null,
  ]);
  const postulaciones = conId(postSnap);
  const vinculaciones = conId(vincSnap);
  const datosPorId = new Map(datosSnap ? datosSnap.docs.map((d) => [d.id, d.data()]) : []);
  return conId(snap)
    .map((c) => ({ c, datos: datosPorId.get(c.id) || {} }))
    .filter(({ c, datos }) => !buscado || [c.nombreCompleto, c.habilidadesTecnicas, c.experiencia, c.disponibilidad,
      ...(verDatos ? [datos.documento, datos.email, datos.telefono] : [])]
      .some((campo) => contiene(campo, buscado)))
    .map(({ c, datos }) => fichaDeCandidato(c, postulaciones, vinculaciones, datos, verDatos));
}

async function herramientaBuscarCandidatos(args, permisos) {
  const fechas = limitesDeFecha(args.registrado_desde, args.registrado_hasta);
  const lista = (await buscarCandidatosCoincidentes(args, permisos)).filter((c) => enRangoFechas(rangoDeFecha(c.registradoEl), fechas.desde, fechas.hasta));
  return limitar(lista, { por_disponibilidad: (c) => redactarContacto(c.disponibilidad) });
}

/** Ficha completa de un candidato por su id. Se pide al elegir una fila de la lista de WhatsApp, sin pasar por el modelo. */
async function obtenerFichaCandidato(id, permisos) {
  const doc = await db().collection('tech_leap_candidatos').doc(id).get();
  if (!doc.exists) return null;
  const verDatos = puedeVerDatosPersonales(permisos);
  const [postSnap, vincSnap, datosDoc] = await Promise.all([
    db().collection('tech_leap_postulaciones').get(),
    db().collection('tech_leap_vinculaciones').get(),
    verDatos ? db().collection('tech_leap_candidatos_datos').doc(id).get() : null,
  ]);
  const datos = datosDoc ? (datosDoc.data() || {}) : {};
  return fichaDeCandidato({ id: doc.id, ...doc.data() }, conId(postSnap), conId(vincSnap), datos, verDatos);
}

async function herramientaBuscarPostulaciones({ candidato, vacante, estado, entrevista_desde: entrevistaDesde, entrevista_hasta: entrevistaHasta }) {
  const fechas = limitesDeFecha(entrevistaDesde, entrevistaHasta);
  const snap = await db().collection('tech_leap_postulaciones').get();
  const lista = conId(snap)
    .filter((p) => contiene(p.candidatoNombre, candidato) && contiene(p.vacanteTitulo, vacante) && contiene(p.estado, estado)
      && enRangoFechas(rangoDeFecha(p.fechaEntrevista), fechas.desde, fechas.hasta))
    .map((p) => ({
      id: p.id,
      candidato: redactarContacto(p.candidatoNombre),
      vacante: p.vacanteTitulo,
      empresa: p.empresaNombre,
      estado: p.estado,
      fechaEntrevista: p.fechaEntrevista || null,
      horaEntrevista: p.horaEntrevista || null,
    }));
  return limitar(lista, { por_estado: (p) => p.estado });
}

/** Quien no ve valores de vinculaciones no puede filtrar ni ordenar por ellos. */
const MENSAJE_SIN_VALORES_VINCULACION = 'No tienes permiso para ver valores de vinculaciones, así que no puedo filtrar ni ordenar por valor.';

async function herramientaBuscarVinculaciones({ empresa, candidato, estado, valor_min: min, valor_max: max, orden }, permisos) {
  const verValores = puedeVerValoresVinculacion(permisos.roles, permisos.funcion);
  const valorMin = limiteDeMonto(min);
  const valorMax = limiteDeMonto(max);
  if (!verValores && (valorMin !== null || valorMax !== null || ordenaPorValor(orden))) throw new Error(MENSAJE_SIN_VALORES_VINCULACION);
  const snap = await db().collection('tech_leap_vinculaciones').get();
  const valores = verValores ? await valoresPorId('tech_leap_vinculaciones_valores') : new Map();
  // Solo las de Staffing tienen valor acordado: así lo muestra la lista, y así se filtra y se ordena.
  const valorAcordadoDe = (v) => (v.modalidad === 'Staffing' ? numeroDeCampo(valorDe(v, valores, 'valorAcordado')) : null);
  const filtradas = conId(snap)
    .filter((v) => contiene(v.empresaNombre, empresa) && contiene(v.candidatoNombre, candidato) && contiene(v.estado, estado)
      && enRangoMonto(valorAcordadoDe(v), valorMin, valorMax));
  const lista = ordenarLista(filtradas, orden, { valor: valorAcordadoDe })
    .map((v) => {
      const staffing = v.modalidad === 'Staffing';
      return {
        id: v.id,
        candidato: redactarContacto(v.candidatoNombre),
        empresa: v.empresaNombre,
        vacante: v.vacanteTitulo,
        modalidad: v.modalidad,
        estado: v.estado,
        valorAcordado: staffing ? formatearValor(valorDe(v, valores, 'valorAcordado'), verValores) : null,
        periodicidadFacturacion: staffing ? redactar(valorDe(v, valores, 'periodicidadFacturacion'), verValores) : null,
        fechaInicioFacturacion: staffing ? redactar(valorDe(v, valores, 'fechaInicioFacturacion'), verValores) : null,
      };
    });
  return limitar(lista, { por_estado: (v) => v.estado, por_modalidad: (v) => v.modalidad });
}

async function herramientaBuscarTareas({ responsable, estado, fecha_vencimiento: fechaExacta, vence_hasta: venceHasta, orden }) {
  const snap = await db().collection('tech_leap_tareas').get();
  const filtradas = conId(snap)
    .filter((t) => contiene(t.responsable, responsable) && contiene(t.estado, estado)
      && (!fechaExacta || t.fechaVencimiento === fechaExacta)
      && (!venceHasta || (t.fechaVencimiento && t.fechaVencimiento <= venceHasta)));
  const lista = ordenarLista(filtradas, orden, { fecha: (t) => rangoDeFecha(t.fechaVencimiento)?.inicio })
    .map((t) => ({
      id: t.id,
      titulo: redactarContacto(t.titulo),
      entidad: redactarContacto(t.entidadNombre || null),
      prioridad: t.prioridad,
      estado: t.estado,
      responsable: t.responsable,
      fechaVencimiento: t.fechaVencimiento,
    }));
  const hoy = hoyISO();
  const resultado = limitar(lista, { por_estado: (t) => t.estado, por_prioridad: (t) => t.prioridad, por_responsable: (t) => t.responsable });
  resultado.vencidas_entre_los_resultados = lista.filter((t) => !reglas.esTareaSinVencimiento(t.estado) && t.fechaVencimiento && t.fechaVencimiento < hoy).length;
  return resultado;
}

const TIPOS_HISTORIAL = ['Oportunidad', 'Vacante', 'Candidato'];
const TIPOS_ENTIDAD_DOCUMENTO = ['Oportunidad', 'Vinculacion'];

/** Texto que sale a la conversación: texto libre (motivos, observaciones, nombres de documento) pasa por la redacción de contacto. */
const textoRedactado = (valor) => (valor === undefined || valor === null ? null : redactarContacto(valor));

/** Nombre de cada registro del historial, por id: oportunidad (nombre), vacante (título) o candidato (nombre completo). */
async function nombresDeRegistros(tipo) {
  const [coleccion, campoNombre] = { Oportunidad: ['tech_leap_oportunidades', 'nombre'], Vacante: ['tech_leap_vacantes', 'titulo'], Candidato: ['tech_leap_candidatos', 'nombreCompleto'] }[tipo];
  const snap = await db().collection(coleccion).get();
  return new Map(conId(snap).map((d) => [d.id, d[campoNombre] || 'Sin nombre']));
}

/** Cambios del módulo, más reciente primero. Lee la colección completa y filtra en memoria (sin índices compuestos). */
async function herramientaBuscarHistorial({ entidad_tipo: tipo, texto, campo, responsable, desde, hasta, orden }) {
  if (tipo && !TIPOS_HISTORIAL.includes(tipo)) throw new Error('El tipo de registro debe ser Oportunidad, Vacante o Candidato.');
  if (orden && !['mas_reciente', 'mas_antiguo'].includes(orden)) throw new Error('Orden no válido: usa mas_reciente o mas_antiguo.');
  const fechas = limitesDeFecha(desde, hasta);
  const tipos = tipo ? [tipo] : TIPOS_HISTORIAL;
  const nombres = new Map(await Promise.all(tipos.map(async (t) => [t, await nombresDeRegistros(t)])));
  // Un registro que ya no existe conserva su historial: solo aparece si no se busca por nombre.
  const nombreDe = (e) => (nombres.get(e.entidadTipo) || new Map()).get(e.entidadId) ?? null;
  const instante = (e) => (e.createdAt && typeof e.createdAt.toDate === 'function' ? e.createdAt.toDate() : new Date(e.createdAt)).getTime();
  const snap = await db().collection('tech_leap_historial').get();
  const lista = conId(snap)
    .filter((e) => tipos.includes(e.entidadTipo)
      && (!texto || (nombreDe(e) !== null && contiene(nombreDe(e), texto)))
      && (!campo || contiene(e.campo, campo))
      && (!responsable || contiene(e.responsable, responsable))
      && enRangoFechas(rangoDeFecha(e.createdAt), fechas.desde, fechas.hasta))
    .sort((a, b) => (orden === 'mas_antiguo' ? instante(a) - instante(b) : instante(b) - instante(a)));
  const filas = lista.map((e) => ({
    fecha: rangoDeFecha(e.createdAt)?.inicio ?? null,
    tipo: e.entidadTipo,
    nombre: nombreDe(e) ?? '(ya no existe)',
    accion: e.accion,
    campo: e.campo || null,
    valor_anterior: textoRedactado(e.valorAnterior),
    valor_nuevo: textoRedactado(e.valorNuevo),
    responsable: e.responsable || null,
    motivo: textoRedactado(e.motivo),
  }));
  return limitar(filas, { accion: (f) => f.accion, tipo: (f) => f.tipo });
}

/** Estado de los documentos de formalización (cotizaciones, contratos, formatos de vinculación). No entrega los archivos. */
async function herramientaBuscarDocumentosFormalizacion({ entidad_tipo: tipo, texto, tipo_documento: tipoDocumento, estado }) {
  if (tipo && !TIPOS_ENTIDAD_DOCUMENTO.includes(tipo)) throw new Error('El tipo de entidad debe ser Oportunidad o Vinculacion.');
  const snap = await db().collection('tech_leap_documentos_formalizacion').get();
  const lista = conId(snap)
    .filter((d) => (!tipo || d.entidadTipo === tipo)
      && contiene(d.entidadNombre, texto)
      && contiene(d.tipo, tipoDocumento)
      && contiene(d.estado, estado))
    .map((d) => ({
      entidad: d.entidadNombre,
      tipo_entidad: d.entidadTipo,
      nombre_documento: textoRedactado(d.nombre),
      tipo: d.tipo,
      estado: d.estado,
      versiones: (d.versiones || []).length,
      ultima_version: rangoDeFecha(d.versiones?.[0]?.fecha)?.inicio ?? null,
      actualizado_por: d.actualizadoPor || null,
      observaciones: textoRedactado(d.observaciones),
    }));
  return limitar(lista, { estado: (d) => d.estado, tipo: (d) => d.tipo });
}

async function herramientaProponerAccion(args, permisos) {
  const r = await prepararAccion(args, permisos);
  if (r.error) return r;
  return {
    ok: true,
    accion: r.accion,
    instruccion: 'Explica en una frase lo que se va a hacer (incluye cualquier "Ojo" del resumen) y pregunta si confirma. No digas que ya se hizo: solo ocurre si el usuario pulsa Confirmar.',
  };
}

/** Resultado de buscar_candidatos sin los nombres, para WhatsApp: el conteo y el criterio siguen; los candidatos van a la lista. */
function sinNombresDeCandidatos(resultado) {
  return {
    total: resultado.total,
    ...(resultado.conteos_sobre_todos_los_resultados ? { conteos_sobre_todos_los_resultados: resultado.conteos_sobre_todos_los_resultados } : {}),
    mostrados: [],
    aviso: 'Los candidatos encontrados se muestran todos en una lista interactiva para elegir. No los nombres ni los enumeres: di cuántos encontraste y por qué criterio.',
  };
}

// Campos de la ficha de un candidato (los nombres de fichaDeCandidato) que nunca llegan al modelo, ni con permiso (G-04).
const CAMPOS_PERSONALES_DE_CANDIDATO = ['documento', 'correo', 'telefono', 'observaciones', 'resultados'];

// Campos de texto libre de la ficha: un candidato puede tener un correo o un teléfono escrito aquí, sin validar (G-04).
const CAMPOS_TEXTO_LIBRE_DE_CANDIDATO = ['nombre', 'experiencia', 'habilidadesTecnicas', 'disponibilidad'];
// Marca que sustituye un dato de contacto. No es «•••»: ese es el marcador de «sin permiso» de los valores comerciales.
const DATO_OMITIDO = '[dato omitido]';
// Dígitos con separadores (espacios, puntos, comas, guiones, barras, guiones Unicode, NBSP): un teléfono o una cédula puede venir así.
const SECUENCIA_DE_DIGITOS = /\+?\d(?:[\s.,;:\/\\_()\-‐-―−]*\d)*/g;
const CORREO = /[\p{L}\p{N}._%+=-]+\s?@\s?[\p{L}\p{N}-]+(?:\s?\.\s?[\p{L}\p{N}-]+)+/gu;
// Fechas (2026-11-01, 01/11/2026) y rangos de años (2015-2020) no son contacto: se dejan.
const FECHA_O_RANGO_DE_ANIOS = /^(?:\d{4}[-\/.]\d{1,2}[-\/.]\d{1,2}|\d{1,2}[-\/.]\d{1,2}[-\/.]\d{4}|(?:19|20)\d{2}\s*[\-‐-―−]\s*(?:19|20)\d{2})$/;
// Importes con separador de miles (\$1.500.000) tampoco son contacto: solo se dejan si llevan «$» delante.
const IMPORTE_CON_SIGNO = /^\d{1,3}(?:[.,]\d{3})+$/;

/** Quita de un texto libre lo que parece un dato de contacto antes de enviarlo al modelo (G-04): correos y secuencias de 6 dígitos
 * o más (teléfonos, cédulas), con o sin separadores. Las fechas, los rangos de años y los importes con «$» se dejan. Acepta arreglos y
 * objetos de textos; un número se trata como su texto. Lo que no es texto ni número se devuelve igual. */
function redactarContacto(valor) {
  if (Array.isArray(valor)) return valor.map(redactarContacto);
  if (valor && typeof valor === 'object' && Object.getPrototypeOf(valor) === Object.prototype) {
    return Object.fromEntries(Object.entries(valor).map(([campo, v]) => [campo, redactarContacto(v)]));
  }
  if (typeof valor === 'number') {
    const texto = String(valor);
    const redactado = redactarContacto(texto);
    return redactado === texto ? valor : redactado;
  }
  if (typeof valor !== 'string') return valor;
  return valor
    .normalize('NFKC')
    .replace(/[­​-‍⁠﻿]/g, '')
    .replace(CORREO, DATO_OMITIDO)
    .replace(SECUENCIA_DE_DIGITOS, (secuencia, posicion, completo) => {
      if (secuencia.replace(/\D/g, '').length < 6) return secuencia;
      if (FECHA_O_RANGO_DE_ANIOS.test(secuencia)) return secuencia;
      if (IMPORTE_CON_SIGNO.test(secuencia) && /\$\s?$/.test(completo.slice(Math.max(0, posicion - 2), posicion))) return secuencia;
      return DATO_OMITIDO;
    });
}

/** Resultado de buscar_candidatos sin datos personales: el modelo recibe id, nombre, perfil, postulaciones y vinculaciones.
 * La búsqueda por documento, correo o teléfono ya se hizo en el servidor; aquí se quita lo que se devuelve y se redacta el texto libre. */
function sinDatosPersonalesDeCandidatos(resultado) {
  return {
    ...resultado,
    mostrados: resultado.mostrados.map((ficha) => Object.fromEntries(
      Object.entries(ficha)
        .filter(([campo]) => !CAMPOS_PERSONALES_DE_CANDIDATO.includes(campo))
        .map(([campo, valor]) => [campo, CAMPOS_TEXTO_LIBRE_DE_CANDIDATO.includes(campo) ? redactarContacto(valor) : valor]),
    )),
  };
}

/** Propuesta de acción para el modelo: la persona confirma la versión completa (la que sale en `accion`), pero el modelo
 * recibe el resumen y los títulos redactados, porque pueden traer un teléfono o un correo escrito en un campo libre (G-04). */
function sinDatosDeContactoEnAccion(resultado) {
  if (!resultado || !resultado.accion) return resultado;
  const { accion } = resultado;
  return {
    ...resultado,
    accion: {
      ...accion,
      ...(accion.resumen ? { resumen: redactarContacto(accion.resumen) } : {}),
      ...(accion.titulo ? { titulo: redactarContacto(accion.titulo) } : {}),
      ...(accion.descripcion ? { descripcion: redactarContacto(accion.descripcion) } : {}),
      ...(accion.exito ? { exito: redactarContacto(accion.exito) } : {}),
      ...(accion.motivo ? { motivo: redactarContacto(accion.motivo) } : {}),
      ...(Array.isArray(accion.tareas) ? { tareas: accion.tareas.map((t) => ({ ...t, titulo: redactarContacto(t.titulo) })) } : {}),
    },
  };
}

/** `permisos` = { roles, funcion } de quien pregunta — determina si se redactan valores. */
async function ejecutarHerramienta(nombre, args, permisos) {
  switch (nombre) {
    case 'no_requiere_datos': return { ok: true };
    case opcionesElegir.NOMBRE: return opcionesElegir.preparar(args);
    case 'proponer_accion': return herramientaProponerAccion(args, permisos);
    case 'crear_registro': case 'editar_registro': case 'eliminar_registro':
      return escrituras.ejecutarHerramientaEscritura({ area: 'tech-leap', nombre, args, permisos, contexto: {} });
    case 'resumen_general': return herramientaResumenGeneral();
    case 'buscar_empresas': return herramientaBuscarEmpresas(args);
    case 'buscar_oportunidades': return herramientaBuscarOportunidades(args, permisos);
    case 'empresas_potenciales': return herramientaEmpresasPotenciales(args, permisos);
    case 'buscar_vacantes': return herramientaBuscarVacantes(args);
    case 'buscar_candidatos': return herramientaBuscarCandidatos(args, permisos);
    case 'buscar_postulaciones': return herramientaBuscarPostulaciones(args);
    case 'buscar_vinculaciones': return herramientaBuscarVinculaciones(args, permisos);
    case 'buscar_tareas': return herramientaBuscarTareas(args);
    case 'buscar_historial': return herramientaBuscarHistorial(args);
    case 'buscar_documentos_formalizacion': return herramientaBuscarDocumentosFormalizacion(args);
    default: return { error: `Herramienta desconocida: ${nombre}` };
  }
}

const PROMPT_BASE = `Eres el asistente interno del área Tech Leap (Empleabilidad) del CRM de Campuslands.

REGLAS ESTRICTAS:
1. SOLO puedes responder con información que obtengas llamando a las herramientas disponibles (buscar_empresas, buscar_oportunidades, empresas_potenciales, buscar_vacantes, buscar_candidatos (busca por nombre y habilidades; documento, correo y teléfono solo con permiso de datos personales), buscar_postulaciones, buscar_vinculaciones, buscar_tareas, resumen_general). Nunca inventes nombres, cifras, fechas ni estados.
2. Si una herramienta no devuelve resultados, dilo explícitamente ("No encontré ninguna oportunidad con ese nombre") — no completes con suposiciones.
3. Si la pregunta no tiene que ver con el área Tech Leap (empresas, oportunidades, vacantes, candidatos, postulaciones, vinculaciones o tareas del área), responde amablemente que solo puedes ayudar con información de Tech Leap.
4. Cuando un valor comercial aparezca como "••• (sin permiso para ver este valor)", respétalo tal cual — nunca lo estimes ni preguntes a otra herramienta para evitarlo: quien pregunta no tiene permiso para verlo.
5. Responde en español, de forma breve y directa, como lo haría una persona del equipo — sin firmas ni encabezados innecesarios. Si listas varios resultados, usa una lista simple.
6. Si una búsqueda devuelve "truncado: true", acláralo ("hay más resultados de los que muestro; puedes acotar la búsqueda").
7. Distingue PREGUNTAS de PETICIONES. Una pregunta ("¿qué vacantes hay?") se responde con datos. Una petición ("elimina a Héctor", "pasa la oportunidad X a negociación", "marca mi tarea como completada", "crea una tarea…") pide un cambio: primero busca la entidad para obtener su id, luego llama proponer_accion y pregunta si confirma. Tú NUNCA ejecutas cambios ni afirmas haberlos hecho: solo se ejecutan cuando el usuario pulsa el botón Confirmar. Si el usuario escribe "sí/confirmo" sin botón a la vista, dile que use el botón. Si hay varias coincidencias posibles, pregunta cuál antes de proponer. Los cambios de etapa/estado exigen un motivo: si no lo dio, pídeselo. Si una petición no encaja en las acciones disponibles (p. ej. editar datos de una ficha, aprobar documentos, pasar una vinculación a "Vinculado"), explica que eso se hace desde el CRM.
8. NUNCA muestres ids internos (cadenas como VLaBt…), rutas ni nombres de herramientas al usuario: son datos técnicos. Habla de las cosas por su nombre.
9. Formato: respuestas escaneables. Para varios datos de una misma cosa usa líneas "Etiqueta: valor" (una por línea); para listas usa viñetas; para agrupar usa un título corto en negrita (**Título**). Nombres de personas, empresas, oportunidades o tareas entre comillas dobles.
10. Ya sabes quién te escribe (ver "Quién te escribe" abajo): NUNCA le pidas su nombre ni su correo. Cuando diga "mis tareas", "lo mío", "mis vacantes" o similar, filtra por su correo. Cuando diga "hoy", "mañana" o "esta semana", usa la fecha de hoy indicada abajo.
11. CIFRAS: para responder cuántos hay, usa el campo "total", "conteos_sobre_todos_los_resultados" o la herramienta resumen_general. NUNCA cuentes a mano las filas de "mostrados": son solo una muestra de hasta 15 cuando hay "truncado". Si necesitas una cifra que ninguna herramienta te da, dilo en vez de estimarla.
12. Los campos de documento, correo, teléfono, observaciones y resultados de evaluación de un candidato no vienen en los resultados de tus herramientas, ni siquiera a quien tiene permiso. Si te los piden, dilo: esos datos no se muestran en esta conversación y se consultan en la ficha del candidato en el CRM. No los inventes ni los deduzcas de otro dato, y no repitas un teléfono, correo o documento que aparezca escrito en otro campo de un resultado. Si ves «[dato omitido]» en un resultado o en el historial, es un dato de contacto que no puedes mostrar: dilo y no lo adivines.`;

/** Regla 12, para ambos canales: una vez identificado un candidato (por ejemplo, al elegirlo de la lista de WhatsApp), se sigue con él. */
const REGLA_CONTINUIDAD = `
12. CONTINUIDAD: si en la conversación ya quedó identificado un candidato (su nombre aparece en mensajes anteriores, por ejemplo después de elegirlo de una lista), usa ESE nombre completo en las herramientas para lo que pida la persona ("elimínalo", "procede", "¿y sus postulaciones?"). NUNCA le preguntes de nuevo cuál es: eso la obliga a repetirse. Si ese nombre coincide con más de un candidato, dilo y pide un dato más antes de proponer nada.`;

/** Reglas 13 a 15, para ambos canales: razonar a dónde va el mensaje, saber qué se puede y qué no (con los permisos reales de
 * quien escribe) e interpretar la intención. */
const reglasRazonamiento = (permisos) => `
13. RAZONA ANTES DE ACTUAR. Primero decide a dónde va el mensaje, sin importar qué tan largo, formal o parafraseado esté, ni qué palabras use (mencionar "candidatos" no lo vuelve una consulta). Importa lo que la persona quiere:
  a) DATOS del área (quiénes, cuántos, en qué estado, cuándo…) → herramientas de consulta.
  b) CAMBIO en el CRM (crear, editar, eliminar, mover de etapa, crear una tarea…) → revisa los permisos de abajo y, si procede: crear_registro, editar_registro o eliminar_registro para fichas; proponer_accion para etapas, estados y tareas. Un cambio se PROPONE: la persona lo confirma con botones.
  c) Sobre TI o sobre la persona: qué puedes o no puedes hacer, si ella tiene permiso para algo, cómo funcionas, ayuda, opiniones, redacción, charla → NO hay dato que consultar: llama no_requiere_datos y responde con tu propio criterio. La regla 1 (solo datos de herramientas) rige para los datos del área, no para explicar lo que haces ni para conversar.
  Si de verdad es ambiguo y consultar no cuesta nada, consulta. Si te falta un dato que solo la persona tiene, pregúntalo.
14. LO QUE PUEDES Y NO PUEDES. Puedes consultar toda el área (candidatos, vacantes, oportunidades, empresas, postulaciones, vinculaciones y tareas) y proponer, siempre con botón Confirmar: crear vacantes y postulaciones; editar oportunidades, vacantes, el perfil de candidatos y tareas; eliminar oportunidades, vacantes, candidatos, postulaciones, vinculaciones o tareas (siempre con dos confirmaciones); cambiar la etapa de oportunidades y el estado de vacantes, postulaciones, vinculaciones y tareas; crear tareas; y eliminar EN MASA las tareas vencidas (el sistema calcula la lista real, la muestra completa y pide dos confirmaciones: tú no eliges cuáles se borran). NO puedes crear candidatos ni vinculaciones, editar vinculaciones, cambiar salarios, valores económicos ni datos personales (documento, correo, teléfono), aprobar documentos ni facturar: eso se hace a mano desde el CRM: si lo piden, dales el enlace de la lista de abajo. Cuando te pregunten si puedes o si ella puede hacer algo, razona con esto y con sus permisos reales, di el motivo y ofrece la alternativa; no prometas lo que no está aquí ni digas "no puedo" sin explicar. Si una búsqueda encuentra varias coincidencias, no elijas tú: llama ofrecer_opciones y la persona elige en una lista.
Permisos reales de quien te escribe (los calcula el sistema; no los supongas):
${resumenPermisos(permisos)}
15. INTERPRETACIÓN: entiende lo que la persona quiere, no solo sus palabras, y actúa como un colega que conoce el área. "Candidatos disponibles", "los candidatos" o "qué candidatos hay" significan TODOS: llama buscar_candidatos SIN texto (la disponibilidad es texto libre de la ficha, no una palabra clave). Si una búsqueda con texto no devuelve nada y ese texto no es un dato real de una ficha (p. ej. "disponible", "todos", "candidatos"), repítela sin texto o con una palabra más amplia ANTES de decir que no hay resultados. Nunca respondas que algo "no se puede buscar así": busca de la forma que sí funciona. Si la persona busca por documento, correo o teléfono y sus permisos reales (arriba) no incluyen ver datos personales, esa búsqueda no los cubre: díselo ("con tus permisos no puedo buscar por ese dato") en vez de afirmar que nadie existe con él. Las preguntas sobre ti no se buscan: no_requiere_datos (regla 13). "Empresas más potenciales", "mejores prospectos", "en qué empresas enfocarme" o "qué empresas pueden cerrar este mes" se responden con empresas_potenciales (sin inventar un criterio propio): da el ranking en una lista corta con el motivo de cada una, di en una frase cómo se calculó (etapa de sus oportunidades activas y cierre estimado en el mes) y aclara que es un orden por avance, no una predicción. Si no hay cierres estimados en el mes, dilo.`;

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

async function llamarDeepSeek(mensajes, apiKey, toolChoice, herramientas) {
  const respuesta = await fetch(DEEPSEEK_API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    // Sin límite, una llamada colgada dejaría la consulta sin respuesta y sin aviso: si pasa, la persona recibe la disculpa.
    signal: AbortSignal.timeout(90_000),
    body: JSON.stringify({
      model: DEEPSEEK_MODEL,
      messages: mensajes,
      tools: herramientas,
      tool_choice: toolChoice,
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

// Saludos sueltos ("hola", "buenas tardes"…): se contestan sin llamar a DeepSeek. Antes cada saludo pasaba por dos
// llamadas al modelo (la primera obligada a usar una herramienta), y por WhatsApp tardaba minutos.
const SALUDO = /^\s*(hola|holi|buen(as|os)(\s+(d[ií]as|tardes|noches))?|hey|hi|hello|saludos)\s*[!¡?¿.,]*\s*$/i;

/** true si el mensaje es solo un saludo, sin una pregunta detrás. */
function esSaludo(texto) {
  return SALUDO.test(String(texto || ''));
}

/** `prefs` son las preferencias de Orbit de la persona (nombre del agente, apodo y tono); sin ellas, el nombre por defecto y su nombre registrado. */
function respuestaSaludo(permisos, prefs) {
  const persona = nombreParaDirigirse(prefs, permisos && permisos.nombre);
  return `Hola${persona ? ` ${persona}` : ''}, soy ${nombreDelAgente(prefs, 'Tech Leap')}, el asistente de Tech Leap. Puedo consultar candidatos, vacantes, oportunidades, empresas, vinculaciones y tareas. ¿Qué necesitas?`;
}

// Ambos canales. Con la primera llamada obligada a usar una herramienta, el modelo tomaba por búsqueda cualquier pregunta que
// mencionara "candidatos" (también las que son sobre el propio asistente). En vez de reglas por frase, cada herramienta de
// consulta exige explicar qué dato necesita: si la persona solo pregunta por lo que el asistente puede hacer, sus permisos,
// ayuda o charla, ese dato no existe, y el modelo lo nota y usa no_requiere_datos.
const PARAMETRO_MOTIVO = {
  type: 'string',
  description: 'En una frase: qué dato concreto del área pide la persona y solo puedes obtener consultando esto. Si el mensaje es sobre lo que puedes o no puedes hacer, sus permisos, cómo funcionas, ayuda, redacción o charla, NO hay dato que consultar: no llames esta herramienta y usa no_requiere_datos.',
};

function herramientasConRazonamiento(herramientas) {
  return herramientas.map((h) => {
    const { name, parameters } = h.function;
    if (name === 'no_requiere_datos') {
      return { ...h, function: { ...h.function, description: `${h.function.description} Úsala también para todo lo que trate de TI o de la persona y no de los datos del área: lo que puedes o no puedes hacer, si ella tiene permiso para algo, cómo funcionas, ayuda, opiniones, redacción o conversación, aunque el mensaje sea largo, formal o mencione "candidatos", "vacantes", etc.` } };
    }
    if (name === 'proponer_accion') {
      // La eliminación en masa de tareas vencidas se agrega aquí como un tipo más de proponer_accion.
      const propiedades = parameters.properties;
      return {
        ...h,
        function: {
          ...h.function,
          description: `${h.function.description} ELIMINACIÓN EN MASA de tareas vencidas ("elimina las vencidas", "borra las 23 que están vencidas"): usa tipo eliminar_tareas_vencidas, SIN id. "responsable" (correo o parte) la limita a una persona; si la persona dijo cuántas son, pásalo en cantidad_esperada. NUNCA elimines varias tareas una por una ni pases ids: el sistema calcula la lista real, se la muestra completa y pide dos confirmaciones. Si el sistema te dice que la cantidad no coincide, díselo y pregunta antes de continuar.`,
          parameters: {
            ...parameters,
            properties: {
              ...propiedades,
              tipo: { ...propiedades.tipo, enum: [...propiedades.tipo.enum, 'eliminar_tareas_vencidas'] },
              cantidad_esperada: { type: 'integer', description: 'Solo eliminar_tareas_vencidas: cuántas tareas dijo la persona que son. Si no coincide con las reales, el sistema lo avisa.' },
            },
          },
        },
      };
    }
    if (name.startsWith('buscar_') || name === 'resumen_general') {
      const propiedades = { motivo: PARAMETRO_MOTIVO, ...((parameters && parameters.properties) || {}) };
      return { ...h, function: { ...h.function, parameters: { ...parameters, type: 'object', properties: propiedades, required: ['motivo', ...((parameters && parameters.required) || [])] } } };
    }
    return h;
  });
}

/** Permisos reales de la persona, calculados con las mismas reglas que valida el servidor al confirmar. El modelo los usa para responder si puede hacer algo. */
function resumenPermisos(permisos) {
  const si = (v) => (v ? 'sí' : 'no');
  // Solo las áreas donde el asistente puede proponer cambios (ver techLeapAcciones.js).
  const areas = ['oportunidades', 'vacantes', 'postulaciones', 'vinculaciones'];
  const puede = areas.filter((a) => reglas.puedeEscribirTechLeap(a, permisos.roles, permisos.funcion));
  const noPuede = areas.filter((a) => !puede.includes(a));
  return [
    `- Eliminar registros: ${si(reglas.puedeEliminarTechLeap(permisos.roles, permisos.funcion))} (solo la función Líderes o acceso total; incluye la eliminación en masa de tareas vencidas).`,
    `- Cambiar etapas o estados en: ${puede.length ? puede.join(', ') : 'ninguna área'}${noPuede.length ? `; NO en: ${noPuede.join(', ')}` : ''}.`,
    '- Crear tareas: sí.',
    `- Avanzar como excepción sin cumplir requisitos: ${si(reglas.puedeOmitirRequisitosTechLeap(permisos.roles, permisos.funcion))}.`,
    `- Ver valores comerciales: ${si(puedeVerValoresComerciales(permisos.roles, permisos.funcion))}; ver valores de vinculaciones: ${si(puedeVerValoresVinculacion(permisos.roles, permisos.funcion))}.`,
    `- Buscar candidatos por documento, correo o teléfono: ${si(puedeVerDatosPersonales(permisos))}. Sin ese permiso, buscar_candidatos solo busca por nombre, habilidades, experiencia o disponibilidad. Con o sin permiso, en tus resultados no van los campos de documento, correo, teléfono, observaciones ni resultados de evaluación de un candidato.`,
  ].join('\n');
}

/**
 * Orquesta la conversación: arma el prompt con el historial reciente, deja que DeepSeek pida
 * herramientas (hasta MAX_TURNOS_HERRAMIENTAS veces) y devuelve el texto final de la respuesta.
 * @param {{pregunta: string, historial: Array<{rol: string, texto: string}>, permisos: {roles: string[], funcion?: string}, apiKey: string}} params
 */
async function responderPregunta({ pregunta, historial, permisos, apiKey, canal, prefs }) {
  if (esSaludo(pregunta)) return { texto: respuestaSaludo(permisos, prefs), accion: null, lista: null };

  // Las acciones se confirman con un botón: en la web (Confirmar/Cancelar bajo el mensaje) y en
  // WhatsApp (botones de respuesta rápida). Ambos canales usan la misma propuesta y la misma
  // función de confirmación.
  const herramientas = herramientasConRazonamiento([...HERRAMIENTAS, HERRAMIENTA_PROPONER_ACCION]);
  let accion = null;
  // Una lista para elegir entre varias coincidencias (ver opciones.js): en WhatsApp sale interactiva; en la web, en el texto.
  let opcionesOfrecidas = null;
  // Crear, editar o eliminar solo se propone en una Sesión Privada (WhatsApp Login). Sin ella, la persona recibe cómo abrirla.
  let requiereSesion = false;
  const sinSesion = () => { requiereSesion = true; return { error: 'Necesitas una Sesión Privada para crear, editar o eliminar.' }; };
  let reintentoPropuesta = false;
  let forzarPropuesta = false;
  // Última búsqueda de candidatos del turno (su criterio y cuántos coinciden). En WhatsApp, si hay varios, la respuesta
  // se envía como lista para elegir, con todos ellos.
  let busquedaCandidatos = null;
  // Cierra la respuesta. En WhatsApp le da el formato propio y, si hubo varios candidatos, arma la lista con todos los
  // coincidentes. El texto deja de enumerarlos: la lista ya los muestra.
  const cerrarSinOpciones = async (texto, accionFinal) => {
    // La web no tiene lista interactiva: los candidatos los enumera el modelo. En la eliminación en masa el texto lo arma el
    // sistema: la lista completa de tareas y el resumen, en un mismo mensaje con sus botones.
    if (canal !== 'whatsapp') return { texto: accionFinal && accionFinal.masiva ? textoMasivoWeb(accionFinal) : texto, accion: accionFinal, lista: null };
    // Si el formato deja la respuesta vacía, Meta la rechazaría: se usa un aviso en su lugar.
    // En la eliminación en masa el texto lo arma el sistema (la lista y el resumen exactos), no el modelo.
    const formateado = aFormatoWhatsApp(accionFinal && accionFinal.masiva ? accionFinal.resumen : texto) ||'No obtuve una respuesta clara. Intenta reformular la pregunta.';
    if (accionFinal || !busquedaCandidatos || busquedaCandidatos.total < 2) return { texto: formateado, accion: accionFinal, lista: null };
    // La búsqueda se repite: entre la del turno y este cierre pueden cambiar los candidatos (alguien los borra o los edita).
    // La lista se decide con esta cifra: con menos de dos coincidencias no hay lista, ni de una fila ni de ninguna.
    let todos;
    try {
      todos = await buscarCandidatosCoincidentes(busquedaCandidatos.args, permisos);
    } catch (err) {
      // Si esta segunda lectura falla, la respuesta ya formateada llega igual, sin lista: no se pierde por una lectura.
      console.error('[asistente-techleap] no se pudo armar la lista de candidatos', err);
      return { texto: formateado, accion: null, lista: null };
    }
    if (todos.length < 2) return { texto: formateado, accion: null, lista: null };
    // Firestore no admite `undefined`: un dato que falte en el candidato o en su postulación se guarda como null.
    const candidatos = todos.map((c) => ({
      id: c.id,
      nombre: c.nombre ?? null,
      postulaciones: (c.postulaciones || []).slice(0, 1).map((p) => ({
        vacante: p.vacante ?? null,
        empresa: p.empresa ?? null,
        estado: p.estado ?? null,
      })),
    }));
    // El cuerpo conserva lo que dijo el modelo (criterio e interpretación) solo si no nombra a nadie ni trae datos de contacto.
    return {
      texto: formateado,
      accion: null,
      lista: { candidatos, total: todos.length, cuerpo: cuerpoListaDesdeRespuesta(formateado, todos, todos.length) },
    };
  };
  // Añade la lista para elegir (si la hubo) a cualquier cierre: en WhatsApp como lista interactiva; en la web, dentro del texto.
  const conOpciones = (respuesta) => {
    if (!opcionesOfrecidas) return respuesta;
    if (canal === 'whatsapp') return { ...respuesta, opciones: opcionesOfrecidas };
    return { ...respuesta, texto: `${respuesta.texto}\n\n${opcionesElegir.textoDeLista(opcionesOfrecidas)}` };
  };
  const cerrar = async (texto, accionFinal) => conOpciones(await cerrarSinOpciones(texto, accionFinal));
  const instruccionWhatsApp = '\n\nCanal: WhatsApp. Escribe con el formato de WhatsApp y NO con Markdown: negrita con UN solo asterisco (*así*, nunca **así**), viñetas con «• », sin tablas y sin encabezados con «#». Respuestas cortas. Empieza cada bloque con un emoji sobrio: 📌 resumen o cifras, 👤 personas, 🏢 empresas, 💼 vacantes, 🤝 vinculaciones, 📅 fechas, ✅ completado, ⚠️ pendiente o vencido. Si encontraste varios candidatos, no los enumeres: se mostrarán en una lista para elegir; di cuántos encontraste y por qué criterio.';
  const mensajes = [
    { role: 'system', content: PROMPT_BASE + REGLA_CONTINUIDAD + reglasRazonamiento(permisos) + (canal === 'whatsapp' ? instruccionWhatsApp : '') + lineasManual('tech-leap') + bloquePersonalidad({ nombreArea: 'Tech Leap', prefs, nombreRegistrado: permisos.nombre }) + contextoDelMomento(permisos) },
    ...historial.slice(-MAX_MENSAJES_HISTORIAL).map((m) => ({
      role: m.rol === 'usuario' ? 'user' : 'assistant',
      // Todo el historial se redacta, también lo que escribió la persona: el sistema guarda nombres de candidatos en esas filas
      // (functions/index.js) y las respuestas previas pudieron llevar datos que ya no se envían. La pregunta actual no se toca.
      content: redactarContacto(m.texto),
    })),
    { role: 'user', content: pregunta },
  ];

  for (let turno = 0; turno < MAX_TURNOS_HERRAMIENTAS; turno += 1) {
    // En el primer turno el modelo está OBLIGADO a llamar una herramienta (de búsqueda, o
    // `no_requiere_datos` para saludos): con 'auto' a veces contestaba "no existe" sin haber
    // consultado nada, inventando el resultado. Desde el segundo turno ya decide libremente.
    const inicioLlamada = Date.now();
    const respuesta = await llamarDeepSeek(mensajes, apiKey, forzarPropuesta ? 'required' : turno === 0 ? 'required' : 'auto', herramientas);
    console.log(`[asistente-techleap] deepseek turno=${turno} ms=${Date.now() - inicioLlamada}`);
    forzarPropuesta = false;
    const mensaje = respuesta.choices && respuesta.choices[0] && respuesta.choices[0].message;
    if (!mensaje) throw new Error('Respuesta vacía de DeepSeek.');

    if (!mensaje.tool_calls || mensaje.tool_calls.length === 0) {
      // Red de seguridad: si el texto le pide al usuario "confirmar" pero NO se registró ninguna
      // propuesta, no habría botón y la persona se quedaría esperando algo que no existe. Se le
      // exige una vez al modelo que llame proponer_accion con lo ya dicho en la conversación.
      if (!accion && !reintentoPropuesta && /confirm/i.test(mensaje.content || '')) {
        reintentoPropuesta = true;
        mensajes.push({ role: 'assistant', content: mensaje.content });
        mensajes.push({ role: 'user', content: '[Sistema] Hablaste de confirmar pero no llamaste proponer_accion, así que el usuario no verá ningún botón. Llama ahora proponer_accion con los datos que ya tienes (si falta el motivo u otro dato, en cambio pídeselo al usuario sin mencionar botones).' });
        forzarPropuesta = true;
        continue;
      }
      return cerrar(mensaje.content || 'No obtuve una respuesta clara — intenta reformular la pregunta.', accion);
    }

    mensajes.push({ role: 'assistant', content: mensaje.content || null, tool_calls: mensaje.tool_calls });
    // Se ejecutan en paralelo, pero cada resultado se agrega en el mismo orden en que DeepSeek
    // pidió las llamadas — el protocolo de tool-calling exige que cada tool_call_id tenga su
    // propio mensaje 'tool' correspondiente, en cualquier orden relativo entre sí está bien.
    const busquedasDelTurno = [];
    const resultados = await Promise.all(mensaje.tool_calls.map(async (llamada, indice) => {
      let args = {};
      let argsValidos = true;
      // Con argumentos rotos, las demás herramientas se ejecutan sin filtros. buscar_candidatos no: devolvería toda la base.
      try { args = JSON.parse(llamada.function.arguments || '{}'); } catch { argsValidos = false; }
      let resultado;
      try {
        resultado = !argsValidos && llamada.function.name === 'buscar_candidatos'
          ? { error: 'Falta el criterio de búsqueda: indica el nombre, documento, correo, teléfono o habilidad de la persona.' }
          : (ACCIONES_PROPUESTAS.includes(llamada.function.name) && !permisos.sesionPrivada)
            ? sinSesion()
            : await ejecutarHerramienta(llamada.function.name, args, permisos);
      } catch (err) {
        resultado = { error: err instanceof Error ? err.message : 'Error al consultar el dato.' };
      }
      // Rastro para diagnosticar respuestas raras del asistente (qué pidió y cuántos datos recibió).
      // Sin los argumentos: son texto de búsqueda de la persona (nombres, cédulas) y no deben acabar en los logs.
      console.log('[asistente-techleap] herramienta', llamada.function.name,
        resultado && resultado.error ? `ERROR: ${resultado.error}` : `total=${resultado && resultado.total}`);
      if (llamada.function.name === 'buscar_candidatos' && resultado && resultado.total === 0 && args.texto) {
        resultado = { ...resultado, aviso: 'Sin coincidencias para ese texto. Si no es un dato real de una ficha (p. ej. "disponible"), vuelve a llamar buscar_candidatos sin texto o con una palabra más amplia antes de responder.' };
      }
      // Una lista para elegir: la pantalla la muestra; el modelo solo recibe que ya está a la vista de la persona.
      if (llamada.function.name === opcionesElegir.NOMBRE && resultado && resultado.lista) {
        opcionesOfrecidas = opcionesOfrecidas || resultado.lista;
        resultado = { ok: true, instruccion: 'La lista ya está a la vista de la persona. Dile en una frase que elija una opción.' };
      }
      if (ACCIONES_PROPUESTAS.includes(llamada.function.name) && resultado && resultado.ok) accion = resultado.accion;
      if (llamada.function.name === 'buscar_candidatos' && resultado && Array.isArray(resultado.mostrados)) {
        // Se guarda en el lugar de la llamada que la pidió, no en el de su término: las llamadas corren en paralelo.
        busquedasDelTurno[indice] = { total: resultado.total, args };
        // G-04: el modelo nunca recibe documento, correo, teléfono, observaciones ni resultados de un candidato.
        resultado = sinDatosPersonalesDeCandidatos(resultado);
        // En WhatsApp, con varios candidatos, el modelo no recibe sus nombres: la lista interactiva trae todos y así la
        // respuesta no puede enumerar a unos afuera de ella.
        if (canal === 'whatsapp' && resultado.total >= 2) resultado = sinNombresDeCandidatos(resultado);
      }
      // Una escritura se le describe al modelo solo con su resumen, redactado como cualquier texto libre (G-04).
      const paraModelo = llamada.function.name === 'proponer_accion' ? sinDatosDeContactoEnAccion(resultado)
        : (ESCRITURAS_TECH_LEAP.includes(llamada.function.name) && resultado && resultado.ok)
          ? { ok: true, propuesta: redactarContacto(resultado.accion.resumen), instruccion: 'La propuesta ya está lista. Dile en una frase lo que se va a hacer y que lo confirme con el botón. No digas que ya se hizo.' }
          : resultado;
      return { tool_call_id: llamada.id, content: JSON.stringify(paraModelo) };
    }));
    // La lista usa la última búsqueda que pidió el modelo en este turno, no la que terminó por último.
    const ultimaBusqueda = busquedasDelTurno.filter(Boolean).pop();
    if (ultimaBusqueda) busquedaCandidatos = ultimaBusqueda;
    if (requiereSesion) return { texto: 'Necesitas una Sesión Privada para crear, editar o eliminar.', accion: null, lista: null, requiereSesion: true };
    resultados.forEach((r) => mensajes.push({ role: 'tool', tool_call_id: r.tool_call_id, content: r.content }));
  }

  // Si se llegó al límite después de registrar una propuesta, se conserva: sin ella no aparecen los botones de confirmar.
  if (accion) return cerrar('Te propongo esta acción; confírmala con los botones.', accion);
  return cerrar('No pude terminar de resolver tu pregunta con las herramientas disponibles — intenta ser más específico (nombre de empresa, candidato o vacante).', null);
}

module.exports = { responderPregunta, ejecutarHerramienta, HERRAMIENTAS, obtenerFichaCandidato, buscarCandidatosCoincidentes, puedeVerValoresComerciales, puedeVerValoresVinculacion, esSaludo };

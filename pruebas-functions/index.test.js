// Funciones expuestas (functions/index.js): alertas programadas, chat web (onCall) y webhook de
// WhatsApp (onRequest). Los SDK están simulados (ver _entorno.js): se prueban de verdad la
// autenticación, la autorización, el bloqueo transaccional de las propuestas y la firma del webhook.
const { test, describe, beforeEach, afterEach, mock } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const env = require('./_entorno');

const fn = env.cargar('index.js');

const CORREO = 'ana@campuslands.test';
const solicitud = (email, data) => ({ auth: email ? { token: { email } } : undefined, data });
const hace = (minutos) => Date.now() - minutos * 60_000;

const sembrarUsuario = (email = CORREO, extra = {}) =>
  env.poner('allowed_users', email.toLowerCase(), { email, nombre: 'Ana Pérez', roles: ['tech-leap'], funcionTechLeap: 'Comercial', ...extra });

/** Último código HTTP que devolvió el webhook a Meta (lo rellena `llamar`). Sirve para comprobar que el 200 sale ANTES de consultar a DeepSeek. */
const estadoHttp = { codigo: null };

/** DeepSeek y WhatsApp simulados: una sola función `fetch` que enruta por URL. */
function simularRed() {
  const red = { deepseek: [], whatsapp: [], respuestasIA: [], codigosHttpAlConsultar: [], rechazarInteractivos: false, fallarInteractivos: false };
  const original = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    const body = JSON.parse(init.body);
    if (String(url).startsWith('https://api.deepseek.com')) {
      red.deepseek.push(body);
      red.codigosHttpAlConsultar.push(estadoHttp.codigo);
      const siguiente = red.respuestasIA.shift();
      if (!siguiente) throw new Error('DeepSeek simulado sin más respuestas');
      // Un turno puede preparar un fallo de Firestore para la lectura que venga después de la respuesta del modelo.
      if (typeof siguiente.__antes === 'function') siguiente.__antes();
      if (siguiente.__http) return { ok: false, status: siguiente.__http, text: async () => 'fallo', json: async () => ({}) };
      return { ok: true, status: 200, json: async () => siguiente };
    }
    if (String(url).startsWith('https://graph.facebook.com')) {
      red.whatsapp.push({ url: String(url), headers: init.headers, body });
      // Meta rechaza un mensaje interactivo mal formado: el bot debe caer al texto de respaldo.
      if (red.rechazarInteractivos && body.type === 'interactive') return { ok: false, status: 400, text: async () => '{"error":"interactivo rechazado"}' };
      // La conexión con Meta se corta a mitad del envío: también debe haber respaldo.
      if (red.fallarInteractivos && body.type === 'interactive') throw new Error('red caída');
      return { ok: true, status: 200, text: async () => '' };
    }
    throw new Error(`URL inesperada en la prueba: ${url}`);
  };
  red.restaurar = () => { globalThis.fetch = original; };
  return red;
}
const texto = (content) => ({ choices: [{ message: { content } }] });
const herramienta = (nombre, args) => ({
  choices: [{ message: { content: null, tool_calls: [{ id: `call_${nombre}`, type: 'function', function: { name: nombre, arguments: JSON.stringify(args) } }] } }],
});

let red;
beforeEach(() => {
  env.limpiarTodo();
  mock.method(console, 'log', () => {});
  estadoHttp.codigo = null;
  red = simularRed();
});
afterEach(() => {
  red.restaurar();
  mock.restoreAll();
});

describe('alertasTechLeap (programada)', () => {
  test('crea la notificación de una tarea vencida, a nombre del sistema y sin leer', async () => {
    sembrarUsuario();
    env.poner('tech_leap_tareas', 't1', { titulo: 'Llamar a Acme', estado: 'Pendiente', fechaVencimiento: '2000-01-01', responsable: 'Ana@Campuslands.test' });
    await fn.alertasTechLeap();
    const n = env.leer('notificaciones', 'tl_tarea_vencida_t1');
    assert.ok(n, 'se creó con el id determinístico');
    assert.equal(n.creadoPor, 'sistema');
    assert.deepEqual(n.leidoPor, []);
    assert.equal(n.visibilidad, 'ana@campuslands.test');
    assert.match(n.mensaje, /Tarea vencida: Llamar a Acme/);
  });

  test('es idempotente: una segunda corrida no «resucita» como no leída una alerta ya leída', async () => {
    env.poner('tech_leap_tareas', 't1', { titulo: 'Llamar', estado: 'Pendiente', fechaVencimiento: '2000-01-01', responsable: 'ana@campuslands.test' });
    await fn.alertasTechLeap();
    const antes = env.leer('notificaciones', 'tl_tarea_vencida_t1');
    env.poner('notificaciones', 'tl_tarea_vencida_t1', { ...antes, leidoPor: ['ana@campuslands.test'] });
    await fn.alertasTechLeap();
    assert.deepEqual(env.leer('notificaciones', 'tl_tarea_vencida_t1').leidoPor, ['ana@campuslands.test']);
    assert.equal(env.todos('notificaciones').length, 1);
  });

  test('una tarea completada no genera alerta', async () => {
    env.poner('tech_leap_tareas', 't1', { titulo: 'Hecha', estado: 'Completada', fechaVencimiento: '2000-01-01', responsable: 'ana@campuslands.test' });
    await fn.alertasTechLeap();
    assert.equal(env.todos('notificaciones').length, 0);
  });
});

describe('techLeapChatbotEnviarMensaje (web)', () => {
  const enviar = (email, pregunta) => fn.techLeapChatbotEnviarMensaje(solicitud(email, { pregunta }));
  const codigo = async (promesa) => { try { await promesa; } catch (e) { return e.code; } return null; };

  test('exige sesión, mensaje no vacío y no más de 1000 caracteres', async () => {
    assert.equal(await codigo(enviar(undefined, 'hola')), 'unauthenticated');
    sembrarUsuario();
    assert.equal(await codigo(enviar(CORREO, '   ')), 'invalid-argument');
    assert.equal(await codigo(enviar(CORREO, 'x'.repeat(1001))), 'invalid-argument');
  });

  test('solo entra quien tiene el rol de Tech Leap o acceso total', async () => {
    assert.equal(await codigo(enviar('forastero@x.co', 'hola')), 'permission-denied'); // sin documento
    sembrarUsuario('ia@x.co', { roles: ['ia-academy'] });
    assert.equal(await codigo(enviar('ia@x.co', 'hola')), 'permission-denied');
    sembrarUsuario('jefe@x.co', { roles: ['ceo'] });
    red.respuestasIA.push(herramienta('no_requiere_datos', {}), texto('Hola jefe'));
    assert.deepEqual(await enviar('jefe@x.co', 'hola'), { respuesta: 'Hola jefe' });
  });

  test('guarda la pregunta y la respuesta en la conversación de esa persona (sesión = su correo en minúsculas)', async () => {
    sembrarUsuario();
    red.respuestasIA.push(herramienta('no_requiere_datos', {}), texto('Hola, Ana'));
    const r = await enviar('ANA@Campuslands.test', 'hola');
    assert.deepEqual(r, { respuesta: 'Hola, Ana' });
    const mensajes = env.todos('tech_leap_chatbot_mensajes');
    assert.deepEqual(mensajes.map((m) => [m.rol, m.texto, m.canal, m.sesionId, m.usuarioEmail]).sort(), [
      ['asistente', 'Hola, Ana', 'web', CORREO, CORREO],
      ['usuario', 'hola', 'web', CORREO, CORREO],
    ]);
  });

  test('si DeepSeek falla, la persona recibe una disculpa (no un error) y queda registrada', async () => {
    sembrarUsuario();
    red.respuestasIA.push({ __http: 500 });
    const r = await enviar(CORREO, 'hola');
    assert.match(r.respuesta, /Tuve un problema para consultar la información/);
    assert.ok(env.logs.some((l) => l.nivel === 'error'));
  });

  test('un mensaje nuevo cierra («expirada») las propuestas que quedaron sin responder', async () => {
    sembrarUsuario();
    env.poner('tech_leap_chatbot_mensajes', 'm1', { sesionId: CORREO, canal: 'web', usuarioEmail: CORREO, rol: 'asistente', texto: 'x', createdAt: env.Timestamp.now(), accion: { estado: 'pendiente', tipo: 'eliminar_tarea' } });
    red.respuestasIA.push(herramienta('no_requiere_datos', {}), texto('ok'));
    await enviar(CORREO, 'otra cosa');
    assert.equal(env.leer('tech_leap_chatbot_mensajes', 'm1').accion.estado, 'expirada');
  });
});

describe('techLeapChatbotBorrarConversacion', () => {
  test('borra solo la conversación WEB de quien llama (no la de WhatsApp ni la de otra persona)', async () => {
    sembrarUsuario();
    const m = (id, email, canal) => env.poner('tech_leap_chatbot_mensajes', id, { usuarioEmail: email, canal, sesionId: email, rol: 'usuario', texto: id });
    m('web1', CORREO, 'web');
    m('web2', CORREO, 'web');
    m('wa1', CORREO, 'whatsapp');
    m('ajena', 'otra@x.co', 'web');
    const r = await fn.techLeapChatbotBorrarConversacion(solicitud(CORREO, {}));
    assert.deepEqual(r, { eliminados: 2 });
    assert.deepEqual(env.todos('tech_leap_chatbot_mensajes').map((x) => x.id).sort(), ['ajena', 'wa1']);
  });

  test('borra en lotes cuando hay más de 400 mensajes', async () => {
    sembrarUsuario();
    for (let i = 0; i < 450; i += 1) env.poner('tech_leap_chatbot_mensajes', `m${i}`, { usuarioEmail: CORREO, canal: 'web' });
    const r = await fn.techLeapChatbotBorrarConversacion(solicitud(CORREO, {}));
    assert.equal(r.eliminados, 450);
    assert.equal(env.todos('tech_leap_chatbot_mensajes').length, 0);
  });

  test('exige sesión y acceso al área', async () => {
    await assert.rejects(() => fn.techLeapChatbotBorrarConversacion(solicitud(undefined, {})), { code: 'unauthenticated' });
    await assert.rejects(() => fn.techLeapChatbotBorrarConversacion(solicitud('nadie@x.co', {})), { code: 'permission-denied' });
  });
});

describe('techLeapChatbotResolverAccion (confirmar / cancelar)', () => {
  const resolver = (email, mensajeId, decision) => fn.techLeapChatbotResolverAccion(solicitud(email, { mensajeId, decision }));
  const propuesta = (extra = {}) => ({
    sesionId: CORREO, canal: 'web', usuarioEmail: CORREO, rol: 'asistente', texto: 'Voy a crear la tarea',
    accion: { estado: 'pendiente', creadaEn: Date.now(), tipo: 'crear_tarea', titulo: 'Llamar', prioridad: 'Alta', responsable: CORREO, fecha: '2026-10-12', exito: 'Listo, creé la tarea "Llamar".', ...extra },
  });

  beforeEach(() => sembrarUsuario());

  test('valida sesión, acceso y decisión', async () => {
    await assert.rejects(() => resolver(undefined, 'm1', 'confirmar'), { code: 'unauthenticated' });
    await assert.rejects(() => resolver('nadie@x.co', 'm1', 'confirmar'), { code: 'permission-denied' });
    await assert.rejects(() => resolver(CORREO, 'm1', 'quizas'), { code: 'invalid-argument' });
  });

  test('confirmar ejecuta la acción, marca «confirmada» y responde con el texto de éxito', async () => {
    env.poner('tech_leap_chatbot_mensajes', 'm1', propuesta());
    const r = await resolver(CORREO, 'm1', 'confirmar');
    assert.deepEqual(r, { estado: 'confirmada', texto: 'Listo, creé la tarea "Llamar".' });
    assert.equal(env.leer('tech_leap_chatbot_mensajes', 'm1').accion.estado, 'confirmada');
    assert.equal(env.todos('tech_leap_tareas').length, 1);
    assert.ok(env.todos('tech_leap_chatbot_mensajes').some((m) => m.rol === 'asistente' && m.texto === 'Listo, creé la tarea "Llamar".'));
  });

  test('cancelar no ejecuta nada', async () => {
    env.poner('tech_leap_chatbot_mensajes', 'm1', propuesta());
    const r = await resolver(CORREO, 'm1', 'cancelar');
    assert.deepEqual(r, { estado: 'cancelada', texto: 'Listo, no hice ningún cambio.' });
    assert.equal(env.todos('tech_leap_tareas').length, 0);
  });

  test('una propuesta ajena, inexistente o ya resuelta se rechaza', async () => {
    env.poner('tech_leap_chatbot_mensajes', 'ajena', { ...propuesta(), usuarioEmail: 'otra@x.co' });
    assert.equal((await resolver(CORREO, 'ajena', 'confirmar')).texto, 'Esa propuesta no es tuya.');
    assert.equal((await resolver(CORREO, 'no-existe', 'confirmar')).texto, 'No encontré esa propuesta.');
    env.poner('tech_leap_chatbot_mensajes', 'hecha', propuesta({ estado: 'confirmada' }));
    assert.equal((await resolver(CORREO, 'hecha', 'confirmar')).texto, 'Esa propuesta ya fue resuelta.');
    env.poner('tech_leap_chatbot_mensajes', 'vieja', propuesta({ estado: 'expirada' }));
    assert.match((await resolver(CORREO, 'vieja', 'confirmar')).texto, /ya expiró/);
    assert.equal(env.todos('tech_leap_tareas').length, 0);
  });

  test('una propuesta de más de 30 minutos expira y no se ejecuta', async () => {
    env.poner('tech_leap_chatbot_mensajes', 'm1', propuesta({ creadaEn: hace(31) }));
    const r = await resolver(CORREO, 'm1', 'confirmar');
    assert.match(r.texto, /ya expiró/);
    assert.equal(env.leer('tech_leap_chatbot_mensajes', 'm1').accion.estado, 'expirada');
    assert.equal(env.todos('tech_leap_tareas').length, 0);
  });

  test('un doble clic en «Confirmar» ejecuta la acción UNA sola vez', async () => {
    env.poner('tech_leap_chatbot_mensajes', 'm1', propuesta());
    const [a, b] = await Promise.all([resolver(CORREO, 'm1', 'confirmar'), resolver(CORREO, 'm1', 'confirmar')]);
    assert.equal(env.todos('tech_leap_tareas').length, 1);
    assert.deepEqual([a.estado, b.estado].sort(), ['confirmada', 'rechazada']);
  });

  test('si la ejecución falla (p. ej. ya sin permiso), queda «error» con el motivo y no se pierde el registro', async () => {
    env.poner('tech_leap_candidatos', 'c1', { nombreCompleto: 'Ana' });
    env.poner('tech_leap_chatbot_mensajes', 'm1', propuesta({ tipo: 'eliminar_candidato', id: 'c1', peligrosa: true }));
    const r = await resolver(CORREO, 'm1', 'confirmar'); // Comercial no puede eliminar
    assert.equal(r.estado, 'error');
    assert.match(r.texto, /No pude completar la acción: .*solo la función Líderes/);
    assert.equal(env.leer('tech_leap_chatbot_mensajes', 'm1').accion.estado, 'error');
    assert.ok(env.leer('tech_leap_candidatos', 'c1'), 'el candidato sigue ahí');
  });
});

describe('techLeapChatbotWebhook (WhatsApp)', () => {
  const firmar = (raw, secreto = env.secretos.WHATSAPP_APP_SECRET) => `sha256=${crypto.createHmac('sha256', secreto).update(raw).digest('hex')}`;

  /** Procesa las tareas encoladas, como haría Cloud Tasks al despachar cada una al worker. */
  async function procesarCola() {
    while (env.colaTareas.encoladas.length) {
      const tarea = env.colaTareas.encoladas.shift();
      await fn.techLeapChatbotProcesarWhatsApp({ data: tarea.datos });
    }
  }

  /** Llama al webhook y, después, procesa lo que haya encolado (Meta solo ve el 200; el trabajo corre en el worker). */
  async function llamar(opciones) {
    const resultado = await enviarAlWebhook(opciones);
    await procesarCola();
    return resultado;
  }

  /** Llama al webhook sin procesar la cola, como lo ve Meta: solo importa el código HTTP que devuelve. */
  async function enviarAlWebhook({ method = 'POST', query = {}, cuerpo, firma = 'auto' }) {
    const raw = Buffer.from(cuerpo === undefined ? '' : JSON.stringify(cuerpo));
    const cabeceras = { 'x-hub-signature-256': firma === 'auto' ? firmar(raw) : firma };
    const resultado = { codigo: null, enviado: null };
    const req = { method, query, rawBody: raw, body: cuerpo, get: (n) => (firma === null ? undefined : cabeceras[n.toLowerCase()]) };
    const res = {
      sendStatus: (c) => { resultado.codigo = c; estadoHttp.codigo = c; },
      status: (c) => ({ send: (x) => { resultado.codigo = c; resultado.enviado = x; } }),
    };
    await fn.techLeapChatbotWebhook(req, res);
    return resultado;
  }

  const mensajeTexto = (cuerpo, desde = '573001234567') => ({ entry: [{ changes: [{ value: { messages: [{ from: desde, type: 'text', text: { body: cuerpo } }] } }] }] });
  const mensajeBoton = (id, desde = '573001234567') => ({ entry: [{ changes: [{ value: { messages: [{ from: desde, type: 'interactive', interactive: { button_reply: { id } } }] } }] }] });
  const registrarCelular = (extra = {}) => sembrarUsuario(CORREO, { celular: '+57 300 123 4567', ...extra });
  /** Mensaje de WhatsApp en el que la persona elige una fila de una lista (un candidato o una página). */
  const filaElegida = (id, desde = '573001234567') => ({ entry: [{ changes: [{ value: { messages: [{ from: desde, type: 'interactive', interactive: { list_reply: { id, title: 'x' } } }] } }] }] });

  test('GET: verificación de Meta con el token correcto devuelve el desafío; con otro, 403', async () => {
    const bueno = await llamar({ method: 'GET', query: { 'hub.mode': 'subscribe', 'hub.verify_token': env.secretos.WHATSAPP_VERIFY_TOKEN, 'hub.challenge': '12345' } });
    assert.deepEqual([bueno.codigo, bueno.enviado], [200, '12345']);
    const malo = await llamar({ method: 'GET', query: { 'hub.mode': 'subscribe', 'hub.verify_token': 'otro', 'hub.challenge': '12345' } });
    assert.equal(malo.codigo, 403);
  });

  test('otros métodos HTTP: 405', async () => {
    assert.equal((await llamar({ method: 'PUT', cuerpo: {} })).codigo, 405);
  });

  test('POST sin firma o con firma falsa: 401 y no se procesa nada', async () => {
    registrarCelular();
    const cuerpo = mensajeTexto('hola');
    assert.equal((await llamar({ cuerpo, firma: null })).codigo, 401);
    assert.equal((await llamar({ cuerpo, firma: firmar(Buffer.from(JSON.stringify(cuerpo)), 'secreto-equivocado') })).codigo, 401);
    assert.equal(red.deepseek.length + red.whatsapp.length, 0);
  });

  test('una firma de longitud distinta se rechaza con 401 (no revienta con un error del servidor)', async () => {
    const r = await llamar({ cuerpo: mensajeTexto('hola'), firma: 'sha256=corta' });
    assert.equal(r.codigo, 401);
  });

  test('un número no registrado recibe el aviso de que no está autorizado', async () => {
    const r = await llamar({ cuerpo: mensajeTexto('hola') });
    assert.equal(r.codigo, 200);
    assert.equal(red.deepseek.length, 0);
    assert.equal(red.whatsapp.length, 1);
    assert.match(red.whatsapp[0].body.text.body, /no está autorizado para consultar al asistente/);
    assert.equal(red.whatsapp[0].body.to, '573001234567');
    assert.equal(red.whatsapp[0].headers.Authorization, `Bearer ${env.secretos.WHATSAPP_ACCESS_TOKEN}`);
    assert.match(red.whatsapp[0].url, /\/555000111\/messages$/);
  });

  test('un número registrado (aunque el formato del celular difiera) recibe el acuse y después la respuesta del asistente', async () => {
    registrarCelular();
    red.respuestasIA.push(herramienta('resumen_general', {}), texto('Hay 2 candidatos'));
    const r = await llamar({ cuerpo: mensajeTexto('¿cuántos candidatos hay?') });
    assert.equal(r.codigo, 200);
    assert.equal(red.whatsapp.length, 2);
    assert.equal(red.whatsapp[0].body.text.body, 'Consultando la información, un momento…');
    assert.equal(red.whatsapp[1].body.type, 'text');
    assert.equal(red.whatsapp[1].body.text.body, 'Hay 2 candidatos');
    const mensajes = env.todos('tech_leap_chatbot_mensajes');
    assert.ok(mensajes.every((m) => m.canal === 'whatsapp' && m.sesionId === 'wa_573001234567'));
  });

  test('un saludo suelto no lleva acuse: se contesta al instante y no se consulta a DeepSeek', async () => {
    registrarCelular();
    const r = await llamar({ cuerpo: mensajeTexto('hola ?') });
    assert.equal(r.codigo, 200);
    assert.equal(red.deepseek.length, 0);
    assert.equal(red.whatsapp.length, 1);
    assert.match(red.whatsapp[0].body.text.body, /soy el asistente de Tech Leap/);
  });

  test('el 200 a Meta sale ANTES de consultar a DeepSeek (si no, Meta reintenta y el trabajo puede cortarse)', async () => {
    registrarCelular();
    red.respuestasIA.push(herramienta('resumen_general', {}), texto('ok'));
    await llamar({ cuerpo: mensajeTexto('¿cuántos candidatos hay?') });
    assert.equal(red.codigosHttpAlConsultar.length, 2);
    assert.deepEqual(red.codigosHttpAlConsultar, [200, 200]);
  });

  test('varios candidatos: la respuesta llega como lista interactiva para elegir, con un id «cand:» por candidato', async () => {
    registrarCelular();
    env.poner('tech_leap_candidatos', 'c1', { nombreCompleto: 'Ana Ruiz', documento: '111' });
    env.poner('tech_leap_candidatos', 'c2', { nombreCompleto: 'Luis Paz', documento: '222' });
    red.respuestasIA.push(herramienta('buscar_candidatos', {}), texto('Encontré 2 candidatos. Elige uno:'));
    await llamar({ cuerpo: mensajeTexto('muéstrame los candidatos') });
    const envio = red.whatsapp.at(-1).body;
    assert.equal(envio.type, 'interactive');
    assert.equal(envio.interactive.type, 'list');
    // Sin nombres ni datos de contacto, el cuerpo conserva lo que dijo el modelo.
    assert.equal(envio.interactive.body.text, 'Encontré 2 candidatos. Elige uno:\n\nElige uno para ver su ficha.');
    assert.deepEqual(envio.interactive.action.sections[0].rows.map((f) => f.id), ['cand:c1', 'cand:c2']);
  });

  test('si Meta rechaza la lista, la persona recibe la misma respuesta en texto (nunca se queda sin respuesta)', async () => {
    registrarCelular();
    env.poner('tech_leap_candidatos', 'c1', { nombreCompleto: 'Ana Ruiz', documento: '111' });
    env.poner('tech_leap_candidatos', 'c2', { nombreCompleto: 'Luis Paz', documento: '222' });
    red.rechazarInteractivos = true;
    red.respuestasIA.push(herramienta('buscar_candidatos', {}), texto('Encontré 2 candidatos.'));
    await llamar({ cuerpo: mensajeTexto('muéstrame los candidatos') });
    const envio = red.whatsapp.at(-1).body;
    assert.equal(envio.type, 'text');
    // El respaldo trae también a los candidatos, para que la persona pueda decidir a quién pedir la ficha.
    assert.match(envio.text.body, /^Encontré 2 candidatos\./);
    assert.match(envio.text.body, /• Ana Ruiz/);
    assert.match(envio.text.body, /• Luis Paz/);
    assert.doesNotMatch(envio.text.body, /111|222/, 'el respaldo no muestra cédulas');
    assert.ok(env.logs.some((l) => l.nivel === 'error' && /mensaje interactivo de WhatsApp/.test(String(l.args[0]))));
  });

  test('con más candidatos que filas: la primera página muestra 8 y «Ver más» trae el resto, dentro de la misma lista', async () => {
    registrarCelular();
    for (let i = 1; i <= 14; i += 1) env.poner('tech_leap_candidatos', `c${i}`, { nombreCompleto: `Candidato ${String(i).padStart(2, '0')} Prueba`, documento: `8100${i}` });
    red.respuestasIA.push(herramienta('buscar_candidatos', { texto: 'Candidato' }), texto('Encontré 14 candidatos.'));
    await llamar({ cuerpo: mensajeTexto('muéstrame los candidatos') });
    const primera = red.whatsapp.at(-1).body.interactive;
    assert.equal(primera.action.sections[0].rows.filter((f) => f.id.startsWith('cand:')).length, 8);
    assert.equal(primera.footer.text, 'Página 1 de 2 · 14 candidatos');
    const verMas = primera.action.sections[0].rows.find((f) => f.title === 'Ver más candidatos');
    assert.match(verMas.id, /^pag:[a-f0-9]{16}:2$/);
    // Se pulsa «Ver más candidatos»: llega la página 2 con los 6 que faltan.
    await llamar({ cuerpo: filaElegida(verMas.id) });
    const segunda = red.whatsapp.at(-1).body.interactive;
    assert.equal(segunda.action.sections[0].rows.filter((f) => f.id.startsWith('cand:')).length, 6);
    assert.equal(segunda.footer.text, 'Página 2 de 2 · 14 candidatos');
    assert.ok(segunda.action.sections[0].rows.some((f) => f.title === 'Candidatos anteriores'));
  });

  test('una página de una lista que no existe avisa, en vez de mostrar nada', async () => {
    registrarCelular();
    await llamar({ cuerpo: filaElegida('pag:0123456789abcdef:2') });
    assert.equal(red.whatsapp.at(-1).body.text.body, 'Esa lista ya no está disponible. Vuelve a pedir la búsqueda.');
  });

  test('una lista solo la puede pedir la conversación que la recibió: otra persona con su token recibe el aviso', async () => {
    registrarCelular();
    for (let i = 1; i <= 10; i += 1) env.poner('tech_leap_candidatos', `c${i}`, { nombreCompleto: `Candidato ${String(i).padStart(2, '0')} Prueba`, documento: `8200${i}` });
    sembrarUsuario('otra@campuslands.test', { celular: '573009999999', roles: ['tech-leap'] });
    red.respuestasIA.push(herramienta('buscar_candidatos', { texto: 'Candidato' }), texto('Encontré 10.'));
    await llamar({ cuerpo: mensajeTexto('muéstrame los candidatos') });
    const token = red.whatsapp.at(-1).body.interactive.action.sections[0].rows.find((f) => f.title === 'Ver más candidatos').id.split(':')[1];
    await llamar({ cuerpo: filaElegida(`pag:${token}:2`, '573009999999') });
    assert.equal(red.whatsapp.at(-1).body.text.body, 'Esa lista ya no está disponible. Vuelve a pedir la búsqueda.');
  });

  test('si la conexión con Meta se corta al enviar la lista, también se manda el respaldo en texto', async () => {
    registrarCelular();
    env.poner('tech_leap_candidatos', 'c1', { nombreCompleto: 'Ana Ruiz', documento: '111' });
    env.poner('tech_leap_candidatos', 'c2', { nombreCompleto: 'Luis Paz', documento: '222' });
    red.fallarInteractivos = true;
    red.respuestasIA.push(herramienta('buscar_candidatos', {}), texto('Encontré 2 candidatos.'));
    const r = await llamar({ cuerpo: mensajeTexto('muéstrame los candidatos') });
    assert.equal(r.codigo, 200);
    const envio = red.whatsapp.at(-1).body;
    assert.equal(envio.type, 'text');
    assert.match(envio.text.body, /• Ana Ruiz/);
  });

  test('si Meta rechaza los botones de una propuesta, la persona recibe la propuesta en texto y se le dice que vuelva a pedirla', async () => {
    registrarCelular({ funcionTechLeap: 'Líderes' });
    env.poner('tech_leap_tareas', 't1', { titulo: 'Llamar', estado: 'Pendiente', responsable: CORREO });
    red.rechazarInteractivos = true;
    red.respuestasIA.push(herramienta('proponer_accion', { tipo: 'eliminar_tarea', id: 't1' }), texto('Voy a eliminar la tarea. ¿Confirmas?'));
    await llamar({ cuerpo: mensajeTexto('elimina la tarea Llamar') });
    const envio = red.whatsapp.at(-1).body;
    assert.equal(envio.type, 'text');
    assert.match(envio.text.body, /Voy a eliminar la tarea\. ¿Confirmas\?/);
    assert.match(envio.text.body, /No pude mostrar los botones para confirmar/);
  });

  test('elegir una fila de la lista responde con la ficha del candidato, sin consultar a DeepSeek, y la guarda en la conversación', async () => {
    registrarCelular();
    env.poner('tech_leap_candidatos', 'c1', { nombreCompleto: 'Ana Ruiz', documento: '111', email: 'ana@x.co' });
    env.poner('tech_leap_postulaciones', 'p1', { candidatoId: 'c1', vacanteTitulo: 'Soporte TI', empresaNombre: 'Acme', estado: 'Entrevista' });
    const cuerpo = { entry: [{ changes: [{ value: { messages: [{ from: '573001234567', type: 'interactive', interactive: { list_reply: { id: 'cand:c1', title: 'Ana Ruiz' } } }] } }] }] };
    const r = await llamar({ cuerpo });
    assert.equal(r.codigo, 200);
    assert.equal(red.deepseek.length, 0);
    const envio = red.whatsapp.at(-1).body;
    assert.equal(envio.type, 'text');
    assert.match(envio.text.body, /👤 \*Ana Ruiz\*/);
    assert.match(envio.text.body, /• Soporte TI — Acme: Entrevista/);
    const mensajes = env.todos('tech_leap_chatbot_mensajes');
    // Queda el nombre y el documento (sin ellos el modelo vuelve a buscar por nombre), pero no el correo ni el teléfono.
    assert.ok(mensajes.some((m) => m.rol === 'usuario' && m.texto === 'Me refiero a Ana Ruiz (documento 111).'));
    assert.ok(mensajes.some((m) => m.rol === 'asistente' && m.texto === 'Mostré la ficha de Ana Ruiz (documento 111).'));
    assert.ok(mensajes.every((m) => !/ana@x\.co/.test(m.texto)), 'el correo no se guarda en la conversación');
  });

  test('tras elegir un candidato, la siguiente petición llega al modelo con su documento (así no vuelve a buscar por nombre)', async () => {
    registrarCelular();
    env.poner('tech_leap_candidatos', 'c1', { nombreCompleto: 'Ana Ruiz', documento: '111', email: 'ana@x.co' });
    const seleccion = { entry: [{ changes: [{ value: { messages: [{ from: '573001234567', type: 'interactive', interactive: { list_reply: { id: 'cand:c1', title: 'Ana Ruiz' } } }] } }] }] };
    await llamar({ cuerpo: seleccion });
    red.respuestasIA.push(herramienta('no_requiere_datos', {}), texto('Listo'));
    await llamar({ cuerpo: mensajeTexto('elimínalo') });
    const contextoModelo = red.deepseek[0].messages.map((m) => m.content).join('\n');
    assert.match(contextoModelo, /Me refiero a Ana Ruiz \(documento 111\)\./);
    assert.doesNotMatch(contextoModelo, /ana@x\.co/);
  });

  test('elegir un candidato que ya no existe avisa en vez de quedarse callado', async () => {
    registrarCelular();
    const cuerpo = { entry: [{ changes: [{ value: { messages: [{ from: '573001234567', type: 'interactive', interactive: { list_reply: { id: 'cand:no-existe', title: 'X' } } }] } }] }] };
    await llamar({ cuerpo });
    assert.equal(red.whatsapp.at(-1).body.text.body, 'No encontré ese candidato. Puede que ya no esté registrado.');
  });

  test('también escribe al bot el acceso total (dev/ceo/coordinador) con su celular registrado', async () => {
    sembrarUsuario(CORREO, { roles: ['ceo'], celular: '3001234567' });
    red.respuestasIA.push(herramienta('no_requiere_datos', {}), texto('Hola jefa'));
    // El celular guardado no trae código de país: no coincide con 57300…, así que NO se autoriza por parecido.
    await llamar({ cuerpo: mensajeTexto('hola') });
    assert.match(red.whatsapp[0].body.text.body, /no está autorizado/);
    env.limpiarTodo();
    sembrarUsuario(CORREO, { roles: ['ceo'], celular: '57 300 123 4567' });
    red.whatsapp.length = 0;
    red.respuestasIA.push(herramienta('resumen_general', {}), texto('Hola jefa'));
    await llamar({ cuerpo: mensajeTexto('¿cuántos candidatos hay?') });
    assert.equal(red.whatsapp.at(-1).body.text.body, 'Hola jefa');
  });

  test('si el asistente propone una acción, se envían botones; en eliminaciones el botón dice «Sí, eliminar»', async () => {
    registrarCelular({ funcionTechLeap: 'Líderes' });
    env.poner('tech_leap_tareas', 't1', { titulo: 'Llamar', estado: 'Pendiente', responsable: CORREO });
    red.respuestasIA.push(herramienta('proponer_accion', { tipo: 'eliminar_tarea', id: 't1' }), texto('Voy a eliminar la tarea. ¿Confirmas?'));
    await llamar({ cuerpo: mensajeTexto('elimina la tarea Llamar') });
    // Antes de los botones llega el acuse de texto; los botones son el último envío.
    assert.equal(red.whatsapp[0].body.type, 'text');
    const envio = red.whatsapp.at(-1).body;
    assert.equal(envio.type, 'interactive');
    const [ok, no] = envio.interactive.action.buttons.map((b) => b.reply);
    assert.match(ok.id, /^acc_ok_/);
    assert.match(no.id, /^acc_no_/);
    assert.equal(ok.title, 'Sí, eliminar');
    assert.equal(no.title, 'Cancelar');
    assert.ok(ok.title.length <= 20);
  });

  test('el botón Confirmar ejecuta la acción de ESA conversación de WhatsApp', async () => {
    registrarCelular();
    env.poner('tech_leap_chatbot_mensajes', 'm1', {
      sesionId: 'wa_573001234567', canal: 'whatsapp', usuarioEmail: CORREO, rol: 'asistente', texto: 'x',
      accion: { estado: 'pendiente', creadaEn: Date.now(), tipo: 'crear_tarea', titulo: 'Llamar', prioridad: 'Media', responsable: CORREO, fecha: '2026-10-12', exito: 'Listo, creé la tarea.' },
    });
    const r = await llamar({ cuerpo: mensajeBoton('acc_ok_m1') });
    assert.equal(r.codigo, 200);
    assert.equal(env.todos('tech_leap_tareas').length, 1);
    assert.equal(red.whatsapp[0].body.text.body, 'Listo, creé la tarea.');
  });

  test('un botón de OTRA conversación (otro número) no ejecuta la propuesta', async () => {
    registrarCelular();
    env.poner('tech_leap_chatbot_mensajes', 'm1', {
      sesionId: 'wa_573009999999', canal: 'whatsapp', usuarioEmail: CORREO, rol: 'asistente', texto: 'x',
      accion: { estado: 'pendiente', creadaEn: Date.now(), tipo: 'crear_tarea', titulo: 'Llamar', prioridad: 'Media', responsable: CORREO, fecha: '2026-10-12', exito: 'x' },
    });
    await llamar({ cuerpo: mensajeBoton('acc_ok_m1') });
    assert.equal(env.todos('tech_leap_tareas').length, 0);
    assert.equal(red.whatsapp[0].body.text.body, 'Esa propuesta no es tuya.');
  });

  test('ignora estados, tipos no soportados, botones sin formato y números desconocidos en botones', async () => {
    registrarCelular();
    assert.equal((await llamar({ cuerpo: { entry: [{ changes: [{ value: { statuses: [{ status: 'read' }] } }] }] } })).codigo, 200);
    assert.equal((await llamar({ cuerpo: { entry: [{ changes: [{ value: { messages: [{ from: '573001234567', type: 'image' }] } }] }] } })).codigo, 200);
    assert.equal((await llamar({ cuerpo: mensajeBoton('otra_cosa') })).codigo, 200);
    assert.equal((await llamar({ cuerpo: mensajeBoton('acc_ok_m1', '573000000000') })).codigo, 200);
    // Un número sin registro que toca un botón recibe el aviso de no autorizado, igual que al escribir texto.
    assert.equal(red.whatsapp.length, 1);
    assert.match(red.whatsapp[0].body.text.body, /no está autorizado/);
    assert.equal((await llamar({ cuerpo: mensajeTexto('   ') })).codigo, 200);
    assert.equal(red.deepseek.length + red.whatsapp.length, 1);
  });

  test('un envío de Meta con varios mensajes responde a cada uno, en orden', async () => {
    registrarCelular();
    red.respuestasIA.push(herramienta('no_requiere_datos', {}), texto('Primera respuesta'), herramienta('no_requiere_datos', {}), texto('Segunda respuesta'));
    const cuerpo = { entry: [{ changes: [{ value: { messages: [
      { from: '573001234567', type: 'text', text: { body: '¿cuántos candidatos hay?' } },
      { from: '573001234567', type: 'text', text: { body: '¿y las vacantes?' } },
    ] } }] }] };
    const r = await llamar({ cuerpo });
    assert.equal(r.codigo, 200);
    const textos = red.whatsapp.filter((m) => m.body.type === 'text').map((m) => m.body.text.body);
    assert.ok(textos.includes('Primera respuesta'));
    assert.ok(textos.includes('Segunda respuesta'));
    assert.ok(textos.indexOf('Primera respuesta') < textos.indexOf('Segunda respuesta'));
  });

  test('el webhook solo encola y responde 200: no consulta ni responde nada hasta que el worker procesa la tarea', async () => {
    registrarCelular();
    red.respuestasIA.push(herramienta('no_requiere_datos', {}), texto('ok'));
    const r = await enviarAlWebhook({ cuerpo: mensajeTexto('¿cuántos candidatos hay?') });
    assert.equal(r.codigo, 200);
    assert.equal(env.colaTareas.encoladas.length, 1);
    assert.equal(red.deepseek.length + red.whatsapp.length, 0);
    await procesarCola();
    assert.equal(env.colaTareas.encoladas.length, 0);
    assert.equal(red.whatsapp.at(-1).body.text.body, 'ok');
  });

  test('un mensaje que Meta reenvía (mismo id) se encola una sola vez, con un id válido para Cloud Tasks', async () => {
    registrarCelular();
    const cuerpo = { entry: [{ changes: [{ value: { messages: [{ id: 'wamid.HBgM=ABC', from: '573001234567', type: 'text', text: { body: 'hola ?' } }] } }] }] };
    assert.equal((await enviarAlWebhook({ cuerpo })).codigo, 200);
    assert.equal((await enviarAlWebhook({ cuerpo })).codigo, 200);
    assert.equal(env.colaTareas.encoladas.length, 1);
    assert.equal(env.colaTareas.encoladas[0].opciones.id, 'wamid_HBgM_ABC');
  });

  test('los estados y los tipos que no se responden no se encolan', async () => {
    registrarCelular();
    assert.equal((await enviarAlWebhook({ cuerpo: { entry: [{ changes: [{ value: { statuses: [{ status: 'read' }] } }] }] } })).codigo, 200);
    assert.equal((await enviarAlWebhook({ cuerpo: { entry: [{ changes: [{ value: { messages: [{ from: '573001234567', type: 'image' }] } }] }] } })).codigo, 200);
    assert.equal(env.colaTareas.encoladas.length, 0);
  });

  test('un mensaje que llega dos veces al worker (tarea y reenvío de Meta) se responde una sola vez', async () => {
    registrarCelular();
    red.respuestasIA.push(herramienta('no_requiere_datos', {}), texto('Respuesta única'));
    const mensaje = { id: 'wamid.DOBLE=1', from: '573001234567', type: 'text', text: { body: '¿cuántos candidatos hay?' } };
    await fn.techLeapChatbotProcesarWhatsApp({ data: { mensaje } });
    await fn.techLeapChatbotProcesarWhatsApp({ data: { mensaje } });
    const respuestas = red.whatsapp.filter((e) => e.body.type === 'text' && e.body.text.body === 'Respuesta única');
    assert.equal(respuestas.length, 1);
    assert.equal(red.deepseek.length, 2, 'la segunda ejecución no vuelve a consultar al asistente');
  });

  test('una lista vencida ya no se pagina: quien la pide recibe el aviso', async () => {
    registrarCelular();
    for (let i = 1; i <= 10; i += 1) env.poner('tech_leap_candidatos', `c${i}`, { nombreCompleto: `Candidato ${String(i).padStart(2, '0')} Prueba`, documento: `8300${i}` });
    red.respuestasIA.push(herramienta('buscar_candidatos', { texto: 'Candidato' }), texto('Encontré 10.'));
    await llamar({ cuerpo: mensajeTexto('muéstrame los candidatos') });
    const token = red.whatsapp.at(-1).body.interactive.action.sections[0].rows.find((f) => f.title === 'Ver más candidatos').id.split(':')[1];
    env.poner('tech_leap_chatbot_listas', token, { ...env.leer('tech_leap_chatbot_listas', token), expiraEn: env.Timestamp.fromMillis(Date.now() - 1000) });
    await llamar({ cuerpo: filaElegida(`pag:${token}:2`) });
    assert.equal(red.whatsapp.at(-1).body.text.body, 'Esa lista ya no está disponible. Vuelve a pedir la búsqueda.');
  });

  test('si Meta rechaza la página pedida, el respaldo en texto trae los candidatos de esa página, no los de la primera', async () => {
    registrarCelular();
    for (let i = 1; i <= 14; i += 1) env.poner('tech_leap_candidatos', `c${i}`, { nombreCompleto: `Candidato ${String(i).padStart(2, '0')} Prueba`, documento: `8400${i}` });
    red.respuestasIA.push(herramienta('buscar_candidatos', { texto: 'Candidato' }), texto('Encontré 14 candidatos.'));
    await llamar({ cuerpo: mensajeTexto('muéstrame los candidatos') });
    const token = red.whatsapp.at(-1).body.interactive.action.sections[0].rows.find((f) => f.title === 'Ver más candidatos').id.split(':')[1];
    red.rechazarInteractivos = true;
    await llamar({ cuerpo: filaElegida(`pag:${token}:2`) });
    const respaldo = red.whatsapp.at(-1).body.text.body;
    assert.match(respaldo, /• Candidato 09 Prueba/);
    assert.match(respaldo, /• Candidato 14 Prueba/);
    assert.doesNotMatch(respaldo, /Candidato 01 Prueba/);
    assert.match(respaldo, /\(mostrando 9 a 14 de 14\)/);
  });

  test('un candidato sin nombre o una postulación sin vacante no impiden la lista (Firestore no admite campos undefined)', async () => {
    registrarCelular();
    env.poner('tech_leap_candidatos', 'c1', { documento: '111', habilidadesTecnicas: 'Node' });
    env.poner('tech_leap_candidatos', 'c2', { nombreCompleto: 'Luis Paz', documento: '222', habilidadesTecnicas: 'Node' });
    env.poner('tech_leap_postulaciones', 'p1', { candidatoId: 'c1', estado: 'Activa' });
    red.respuestasIA.push(herramienta('buscar_candidatos', { texto: 'Node' }), texto('Encontré 2 candidatos.'));
    await llamar({ cuerpo: mensajeTexto('busca node') });
    const envio = red.whatsapp.at(-1).body;
    assert.equal(envio.type, 'interactive');
    assert.deepEqual(envio.interactive.action.sections[0].rows.map((f) => f.title), ['Sin nombre', 'Luis Paz']);
    assert.equal(envio.interactive.action.sections[0].rows[0].description, 'Vacante sin nombre · Activa');
  });

  test('con dos búsquedas en el mismo turno, la lista corresponde a la última que pidió el modelo, aunque otra termine después', async () => {
    registrarCelular();
    env.poner('tech_leap_candidatos', 'c1', { nombreCompleto: 'Ana Ruiz', documento: '901', habilidadesTecnicas: 'React' });
    env.poner('tech_leap_candidatos', 'c2', { nombreCompleto: 'Ana Paz', documento: '902', habilidadesTecnicas: 'React' });
    env.poner('tech_leap_candidatos', 'c3', { nombreCompleto: 'Luis Mora', documento: '903', habilidadesTecnicas: 'Node' });
    env.poner('tech_leap_candidatos', 'c4', { nombreCompleto: 'Luis Paz', documento: '904', habilidadesTecnicas: 'Node' });
    red.respuestasIA.push({
      choices: [{
        message: {
          content: null,
          tool_calls: [
            { id: 'call_ana', type: 'function', function: { name: 'buscar_candidatos', arguments: JSON.stringify({ texto: 'Ana' }) } },
            { id: 'call_luis', type: 'function', function: { name: 'buscar_candidatos', arguments: JSON.stringify({ texto: 'Luis' }) } },
          ],
        },
      }],
    }, texto('Encontré candidatos.'));
    // La primera lectura (la de «Ana») tarda: termina después de la de «Luis», que es la última que pidió el modelo.
    env.fallos.retraso = { coleccion: 'tech_leap_candidatos', ms: 30 };
    await llamar({ cuerpo: mensajeTexto('busca Ana y Luis') });
    assert.deepEqual(red.whatsapp.at(-1).body.interactive.action.sections[0].rows.map((f) => f.id), ['cand:c3', 'cand:c4']);
  });

  test('si la segunda lectura de candidatos falla al armar la lista, la respuesta llega igual, sin lista', async () => {
    registrarCelular();
    mock.method(console, 'error', () => {});
    env.poner('tech_leap_candidatos', 'c1', { nombreCompleto: 'Ana Ruiz', documento: '111' });
    env.poner('tech_leap_candidatos', 'c2', { nombreCompleto: 'Luis Paz', documento: '222' });
    red.respuestasIA.push(herramienta('buscar_candidatos', {}), { ...texto('Encontré 2 candidatos con ese criterio.'), __antes: () => env.fallos.lecturas.add('tech_leap_candidatos') });
    await llamar({ cuerpo: mensajeTexto('muéstrame los candidatos') });
    const envio = red.whatsapp.at(-1).body;
    assert.equal(envio.type, 'text');
    assert.equal(envio.text.body, 'Encontré 2 candidatos con ese criterio.');
  });

  test('si Cloud Tasks no está disponible, el mensaje se procesa en el mismo proceso: la persona igual recibe su respuesta', async () => {
    registrarCelular();
    env.colaTareas.fallar = true;
    red.respuestasIA.push(herramienta('no_requiere_datos', {}), texto('Respuesta de respaldo'));
    const r = await enviarAlWebhook({ cuerpo: mensajeTexto('¿cuántos candidatos hay?') });
    assert.equal(r.codigo, 200);
    assert.ok(env.logs.some((l) => l.nivel === 'error' && /No se pudo encolar/.test(String(l.args[0]))));
    assert.equal(red.whatsapp.at(-1).body.text.body, 'Respuesta de respaldo');
  });

  test('si Meta rechaza los botones con una propuesta larga, el respaldo lleva la propuesta completa (no la cortada a 1024)', async () => {
    registrarCelular({ funcionTechLeap: 'Líderes' });
    env.poner('tech_leap_tareas', 't1', { titulo: 'Llamar', estado: 'Pendiente', responsable: CORREO });
    red.rechazarInteractivos = true;
    const propuesta = `Voy a eliminar la tarea. ${'Detalle de la propuesta. '.repeat(70)}FIN_PROPUESTA ¿Confirmas?`;
    red.respuestasIA.push(herramienta('proponer_accion', { tipo: 'eliminar_tarea', id: 't1' }), texto(propuesta));
    await llamar({ cuerpo: mensajeTexto('elimina la tarea Llamar') });
    const envio = red.whatsapp.at(-1).body;
    assert.equal(envio.type, 'text');
    assert.ok(envio.text.body.length > 1024, 'el respaldo supera el límite de los botones');
    assert.match(envio.text.body, /FIN_PROPUESTA/);
  });

  test('si la respuesta es larga y Meta rechaza la lista, los candidatos van completos en el respaldo', async () => {
    registrarCelular();
    env.poner('tech_leap_candidatos', 'c1', { nombreCompleto: 'Ana Ruiz', documento: '111' });
    env.poner('tech_leap_candidatos', 'c2', { nombreCompleto: 'Luis Paz', documento: '222' });
    red.rechazarInteractivos = true;
    red.respuestasIA.push(herramienta('buscar_candidatos', {}), texto(`Encontré 2 candidatos. ${'Detalle. '.repeat(600)}`));
    await llamar({ cuerpo: mensajeTexto('muéstrame los candidatos') });
    const envio = red.whatsapp.at(-1).body;
    assert.equal(envio.type, 'text');
    assert.match(envio.text.body, /• Ana Ruiz/);
    assert.match(envio.text.body, /• Luis Paz/);
    assert.ok(envio.text.body.length <= 4096);
  });

  test('si Meta rechaza el texto final, se registra el error (la persona no queda sin noticia en el log)', async () => {
    registrarCelular();
    red.respuestasIA.push(herramienta('no_requiere_datos', {}), texto('Respuesta'));
    const original = globalThis.fetch;
    globalThis.fetch = async (url, init) => {
      if (String(url).startsWith('https://graph.facebook.com')) {
        const body = JSON.parse(init.body);
        red.whatsapp.push({ url: String(url), headers: init.headers, body });
        return { ok: false, status: 400, text: async () => '{"error":"rechazado"}' };
      }
      return original(url, init);
    };
    const r = await llamar({ cuerpo: mensajeTexto('¿cuántos candidatos hay?') });
    assert.equal(r.codigo, 200);
    assert.ok(env.logs.some((l) => l.nivel === 'error' && /Error enviando WhatsApp: 400/.test(String(l.args[0]))));
  });

  test('un mensaje de más de 1000 caracteres se rechaza con un aviso y no llega al asistente (nunca se recorta en silencio)', async () => {
    registrarCelular();
    red.respuestasIA.push(herramienta('no_requiere_datos', {}), texto('ok'));
    await llamar({ cuerpo: mensajeTexto('x'.repeat(1500)) });
    assert.equal(red.deepseek.length, 0, 'no se consulta al asistente');
    assert.match(red.whatsapp.at(-1).body.text.body, /más de 1000 caracteres/);
  });

  test('un fallo interno se registra y no devuelve error a Meta (ya respondió 200)', async () => {
    registrarCelular();
    const original = env.bd.collection;
    env.bd.collection = () => { throw new Error('Firestore caído'); };
    let r;
    try { r = await llamar({ cuerpo: mensajeTexto('hola') }); } finally { env.bd.collection = original; }
    assert.equal(r.codigo, 200);
    assert.ok(env.logs.some((l) => l.nivel === 'error' && /Error procesando mensaje de WhatsApp/.test(String(l.args[0]))));
    // A quien escribió no se le deja solo con el acuse: recibe un aviso de que algo falló.
    assert.match(red.whatsapp.at(-1).body.text.body, /Tuve un problema para procesar tu mensaje/);
  });
});

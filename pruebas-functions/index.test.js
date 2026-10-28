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

// Las personas de estas pruebas ya tienen su Sesión Privada abierta (en ambos canales), salvo que la prueba la cierre.
const sembrarUsuario = (email = CORREO, extra = {}) => {
  env.ponerUsuario(email, { email, nombre: 'Ana Pérez', roles: ['tech-leap'], funcionTechLeap: 'Comercial', celular: '573119990000', ...extra });
  env.abrirSesionPrivada(email, 'web');
  env.abrirSesionPrivada(email, 'whatsapp');
};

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

  test('una tarea vencida hace más de 3 días escala a los Líderes (una vez, sin repetirse) y el responsable sigue con su aviso (G-11)', async () => {
    sembrarUsuario('lider@campuslands.test', { funcionTechLeap: 'Líderes' });
    sembrarUsuario();
    env.poner('tech_leap_tareas', 't1', { titulo: 'Llamar a Acme', estado: 'Pendiente', fechaVencimiento: '2000-01-01', responsable: 'Ana@Campuslands.test' });
    await fn.alertasTechLeap();
    const escaladas = env.todos('notificaciones').filter((n) => n.tipo === 'tech_leap_tarea_escalada');
    assert.equal(escaladas.length, 1);
    assert.equal(escaladas[0].visibilidad, 'lider@campuslands.test');
    assert.match(escaladas[0].mensaje, /Tarea vencida hace \d+ días sin resolver: Llamar a Acme/);
    assert.ok(env.leer('notificaciones', 'tl_tarea_vencida_t1'), 'el responsable conserva su aviso');
    await fn.alertasTechLeap();
    assert.equal(env.todos('notificaciones').filter((n) => n.tipo === 'tech_leap_tarea_escalada').length, 1, 'no se repite');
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

  const enDias = (dias) => {
    const f = new Date();
    f.setDate(f.getDate() + dias);
    return `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, '0')}-${String(f.getDate()).padStart(2, '0')}`;
  };
  const avisosDeInicio = () => env.todos('notificaciones').filter((n) => n.tipo === 'tech_leap_vinculacion_inicio_proximo');

  test('el aviso de inicio de vinculación sigue generándose: la fecha de inicio se lee de su documento de valores', async () => {
    env.poner('tech_leap_vinculaciones', 'v1', { candidatoNombre: 'Ana Ruiz', empresaNombre: 'Acme', modalidad: 'Staffing' });
    env.poner('tech_leap_vinculaciones_valores', 'v1', { fechaInicioFacturacion: enDias(2), valorAcordado: 8500000 });
    await fn.alertasTechLeap();
    const avisos = avisosDeInicio();
    assert.equal(avisos.length, 1);
    assert.equal(avisos[0].mensaje, 'Inicia en 2 días la vinculación de Ana Ruiz con Acme');
    assert.equal(avisos[0].visibilidad, 'todos');
  });

  test('sin fecha de inicio en su documento de valores no hay aviso de inicio, aunque haya valor acordado', async () => {
    env.poner('tech_leap_vinculaciones', 'v1', { candidatoNombre: 'Ana Ruiz', empresaNombre: 'Acme', modalidad: 'Staffing' });
    env.poner('tech_leap_vinculaciones_valores', 'v1', { valorAcordado: 8500000 });
    await fn.alertasTechLeap();
    assert.equal(avisosDeInicio().length, 0);
  });
});

describe('orbitEnviarMensaje (web)', () => {
  const enviar = (email, pregunta) => fn.orbitEnviarMensaje(solicitud(email, { pregunta }));
  const codigo = async (promesa) => { try { await promesa; } catch (e) { return e.code; } return null; };

  test('exige sesión, mensaje no vacío y no más de 1000 caracteres', async () => {
    assert.equal(await codigo(enviar(undefined, 'hola')), 'unauthenticated');
    sembrarUsuario();
    assert.equal(await codigo(enviar(CORREO, '   ')), 'invalid-argument');
    assert.equal(await codigo(enviar(CORREO, 'x'.repeat(1001))), 'invalid-argument');
  });

  test('entra quien tiene acceso a alguna de las áreas de Orbit; quien no tiene ninguna, no', async () => {
    assert.equal(await codigo(enviar('forastero@x.co', 'hola')), 'permission-denied'); // sin documento
    sembrarUsuario('sinarea@x.co', { roles: ['rol-sin-area'] });
    assert.equal(await codigo(enviar('sinarea@x.co', 'hola')), 'permission-denied');
    // Una persona de otra área también entra (Orbit ya no es solo de Tech Leap): le responde el motor de SU área.
    sembrarUsuario('ia@x.co', { roles: ['ia-academy'] });
    red.respuestasIA.push(herramienta('no_requiere_datos', {}), texto('Hola desde IA Academy'));
    assert.equal((await enviar('ia@x.co', '¿qué formaciones hay?')).respuesta, 'Hola desde IA Academy');
    // Quien supervisa todo pasa por el enrutador: elige el área y la respuesta de esa área llega tal cual.
    sembrarUsuario('jefe@x.co', { roles: ['ceo'] });
    red.respuestasIA.push(herramienta('consultar_tech_leap', { pregunta: '¿cuántos candidatos hay?' }), herramienta('no_requiere_datos', {}), texto('Hola jefe'));
    assert.equal((await enviar('jefe@x.co', '¿cuántos candidatos hay?')).respuesta, 'Hola jefe');
  });

  test('guarda la pregunta y la respuesta en la conversación de esa persona (sesión = su correo en minúsculas)', async () => {
    sembrarUsuario();
    red.respuestasIA.push(herramienta('no_requiere_datos', {}), texto('Hola, Ana'));
    const r = await enviar('ANA@Campuslands.test', '¿cuántos candidatos hay?');
    assert.equal(r.respuesta, 'Hola, Ana');
    const mensajes = env.todos('tech_leap_chatbot_mensajes');
    assert.deepEqual(mensajes.map((m) => [m.rol, m.texto, m.canal, m.sesionId, m.usuarioEmail]).sort(), [
      ['asistente', 'Hola, Ana', 'web', CORREO, CORREO],
      ['usuario', '¿cuántos candidatos hay?', 'web', CORREO, CORREO],
    ]);
  });

  test('un saludo suelto se contesta al instante, igual que en WhatsApp: sin consultar al modelo, y queda guardado en la conversación', async () => {
    sembrarUsuario();
    const r = await enviar(CORREO, 'Buenos días');
    assert.match(r.respuesta, /^Hola Ana, soy Orbit, el asistente de Tech Leap/);
    assert.equal(red.deepseek.length, 0);
    assert.deepEqual(env.todos('tech_leap_chatbot_mensajes').map((m) => m.rol).sort(), ['asistente', 'usuario']);
  });

  test('si DeepSeek falla, la persona recibe una disculpa (no un error) y queda registrada', async () => {
    sembrarUsuario();
    red.respuestasIA.push({ __http: 500 });
    const r = await enviar(CORREO, '¿cuántos candidatos hay?');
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

describe('orbitBorrarConversacion', () => {
  test('borra solo la conversación WEB de quien llama (no la de WhatsApp ni la de otra persona)', async () => {
    sembrarUsuario();
    const m = (id, email, canal) => env.poner('tech_leap_chatbot_mensajes', id, { usuarioEmail: email, canal, sesionId: email, rol: 'usuario', texto: id });
    m('web1', CORREO, 'web');
    m('web2', CORREO, 'web');
    m('wa1', CORREO, 'whatsapp');
    m('ajena', 'otra@x.co', 'web');
    const r = await fn.orbitBorrarConversacion(solicitud(CORREO, {}));
    assert.deepEqual(r, { eliminados: 2 });
    assert.deepEqual(env.todos('tech_leap_chatbot_mensajes').map((x) => x.id).sort(), ['ajena', 'wa1']);
  });

  test('borra en lotes cuando hay más de 400 mensajes', async () => {
    sembrarUsuario();
    for (let i = 0; i < 450; i += 1) env.poner('tech_leap_chatbot_mensajes', `m${i}`, { usuarioEmail: CORREO, canal: 'web' });
    const r = await fn.orbitBorrarConversacion(solicitud(CORREO, {}));
    assert.equal(r.eliminados, 450);
    assert.equal(env.todos('tech_leap_chatbot_mensajes').length, 0);
  });

  test('exige sesión y acceso al área', async () => {
    await assert.rejects(() => fn.orbitBorrarConversacion(solicitud(undefined, {})), { code: 'unauthenticated' });
    await assert.rejects(() => fn.orbitBorrarConversacion(solicitud('nadie@x.co', {})), { code: 'permission-denied' });
  });
});

describe('orbitResolverAccion (confirmar / cancelar)', () => {
  const resolver = (email, mensajeId, decision) => fn.orbitResolverAccion(solicitud(email, { mensajeId, decision }));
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
    env.sembrarCandidato('c1', { nombreCompleto: 'Ana', documento: '123' });
    // Propuesta real: la primera confirmación la hace una Líder y deja la última; después la persona pierde el permiso.
    const { prepararAccion } = env.cargar('techLeapAcciones.js');
    const primera = await prepararAccion({ tipo: 'eliminar_candidato', id: 'c1' }, { email: CORREO, nombre: 'Ana', roles: ['tech-leap'], funcion: 'Líderes' });
    env.poner('tech_leap_chatbot_mensajes', 'm1', { sesionId: CORREO, canal: 'web', usuarioEmail: CORREO, rol: 'asistente', texto: 'Voy a eliminar', accion: { ...primera.accion, creadaEn: Date.now() } });
    const siguiente = await resolver(CORREO, 'm1', 'confirmar');
    assert.equal(siguiente.estado, 'confirmada');
    const ultimaId = env.todos('tech_leap_chatbot_mensajes').find((m) => m.accion && m.accion.etapa === 'confirmar_2').id;
    sembrarUsuario(CORREO, { funcionTechLeap: 'Comercial' });
    const r = await resolver(CORREO, ultimaId, 'confirmar'); // Comercial no puede eliminar
    assert.equal(r.estado, 'error');
    assert.match(r.texto, /No pude completar la acción: .*la función Líderes/);
    assert.equal(env.leer('tech_leap_chatbot_mensajes', ultimaId).accion.estado, 'error');
    assert.ok(env.leer('tech_leap_candidatos', 'c1'), 'el candidato sigue ahí');
  });

  test('eliminación en masa por la web: lista completa → confirmar → resumen final en un mensaje nuevo con sus botones → confirmar → borra', async () => {
    sembrarUsuario(CORREO, { funcionTechLeap: 'Líderes' });
    env.poner('tech_leap_tareas', 't1', { titulo: 'Confirmar sala', estado: 'Pendiente', fechaVencimiento: '2020-09-25', responsable: CORREO });
    env.poner('tech_leap_tareas', 't2', { titulo: 'Llamar a Acme', estado: 'En progreso', fechaVencimiento: '2020-10-01', responsable: CORREO });
    env.poner('tech_leap_tareas', 't3', { titulo: 'Futura', estado: 'Pendiente', fechaVencimiento: '2099-01-01', responsable: CORREO });
    red.respuestasIA.push(herramienta('proponer_accion', { tipo: 'eliminar_tareas_vencidas', cantidad_esperada: 2 }), texto('Texto del modelo que NO debe verse'));
    const { respuesta } = await fn.orbitEnviarMensaje(solicitud(CORREO, { pregunta: 'Elimina las 2 vencidas' }));
    // 1.ª confirmación: la lista completa y el resumen, armados por el servidor, en el mismo mensaje.
    assert.match(respuesta, /Tareas vencidas que se eliminarían \(2\)[\s\S]*1\. Confirmar sala — vence 25\/09\/2020[\s\S]*2\. Llamar a Acme[\s\S]*1\.ª de 2 confirmaciones/);
    assert.doesNotMatch(respuesta, /NO debe verse|Futura/);
    const pendientes = () => env.todos('tech_leap_chatbot_mensajes').filter((m) => m.accion);
    const [uno] = pendientes();
    assert.deepEqual([uno.accion.etapa, uno.accion.botonOk, uno.accion.estado], [1, 'Sí, continuar', 'pendiente']);

    const r1 = await resolver(CORREO, uno.id, 'confirmar');
    assert.equal(r1.estado, 'confirmada');
    assert.match(r1.texto, /ÚLTIMA CONFIRMACIÓN[\s\S]*DEFINITIVAMENTE 2 tareas vencidas/);
    assert.equal(env.todos('tech_leap_tareas').length, 3, 'la 1.ª confirmación no borra');
    const dos = pendientes().find((m) => m.accion.etapa === 2);
    assert.deepEqual([dos.canal, dos.sesionId, dos.accion.estado, dos.accion.botonOk], ['web', CORREO, 'pendiente', 'Sí, eliminar 2']);
    assert.equal(env.todos('tech_leap_chatbot_mensajes').filter((m) => /ÚLTIMA CONFIRMACIÓN/.test(m.texto)).length, 1, 'el resumen final se guarda una sola vez');

    assert.equal((await resolver(CORREO, uno.id, 'confirmar')).estado, 'rechazada');
    assert.equal(env.todos('tech_leap_tareas').length, 3);

    const r2 = await resolver(CORREO, dos.id, 'confirmar');
    assert.match(r2.texto, /^Listo, eliminé 2 tareas vencidas\./);
    assert.deepEqual(env.todos('tech_leap_tareas').map((t) => t.id), ['t3']);
    assert.equal(env.todos('tech_leap_chatbot_respaldos')[0].tareas.length, 2);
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

  describe('WhatsApp Login: sin Sesión Privada solo se consulta', () => {
    const CLAVE = 'Segura#2026';
    const cerrarSesiones = (email = CORREO) => ['web', 'whatsapp'].forEach((canal) => env.poner('orbit_sesiones_privadas', `${email}__${canal}`, { email, canal, activa: false, ultimaActividad: 0 }));
    const configurarLogin = (email = CORREO) => env.cargar('asistenteAreas/sesionPrivada.js').configurar({ email, usuario: 'AnaPerez', contrasena: CLAVE });
    const propuestaPendiente = () => env.poner('tech_leap_chatbot_mensajes', 'm1', {
      sesionId: 'wa_573001234567', canal: 'whatsapp', usuarioEmail: CORREO, rol: 'asistente', texto: 'x',
      accion: { estado: 'pendiente', creadaEn: Date.now(), tipo: 'crear_tarea', titulo: 'Llamar', prioridad: 'Media', responsable: CORREO, fecha: '2026-10-12', exito: 'Listo, creé la tarea.' },
    });

    test('por WhatsApp, pedir un cambio sin sesión: no hay propuesta ni botones, solo el enlace para iniciar la Sesión Privada', async () => {
      registrarCelular();
      cerrarSesiones();
      await configurarLogin();
      red.respuestasIA.push(herramienta('crear_registro', { entidad: 'vacante', datos: '{}' }));
      await llamar({ cuerpo: mensajeTexto('crea una vacante') });
      const envio = red.whatsapp.at(-1).body;
      assert.equal(envio.type, 'text', 'sin botones de confirmación');
      assert.match(envio.text.body, /Sesión Privada/);
      assert.match(envio.text.body, /fullservices-crm\.web\.app\/orbit\?sesion=whatsapp/);
      assert.match(envio.text.body, /la contraseña no se escribe en este chat/);
      assert.equal(red.deepseek.length, 1, 'el modelo no sigue trabajando en un cambio que no puede hacer');
    });

    test('sin WhatsApp Login configurado, se le dice que primero lo configure', async () => {
      registrarCelular();
      cerrarSesiones();
      red.respuestasIA.push(herramienta('crear_registro', { entidad: 'vacante', datos: '{}' }));
      await llamar({ cuerpo: mensajeTexto('crea una vacante') });
      assert.match(red.whatsapp.at(-1).body.text.body, /todavía no configuraste tu WhatsApp Login/);
    });

    test('consultar sigue funcionando sin sesión (Sesión Segura)', async () => {
      registrarCelular();
      cerrarSesiones();
      red.respuestasIA.push(herramienta('resumen_general', {}), texto('Hay 3 candidatos.'));
      await llamar({ cuerpo: mensajeTexto('¿cuántos candidatos hay?') });
      assert.equal(red.whatsapp.at(-1).body.text.body, 'Hay 3 candidatos.');
    });

    test('confirmar un cambio sin sesión no lo ejecuta; con la sesión abierta, sí', async () => {
      registrarCelular();
      cerrarSesiones();
      propuestaPendiente();
      await llamar({ cuerpo: mensajeBoton('acc_ok_m1') });
      assert.match(red.whatsapp.at(-1).body.text.body, /Sesión Privada no está activa/);
      assert.equal(env.todos('tech_leap_tareas').length, 0);
      assert.equal(env.leer('tech_leap_chatbot_mensajes', 'm1').accion.estado, 'pendiente');
      env.abrirSesionPrivada(CORREO, 'whatsapp');
      await llamar({ cuerpo: mensajeBoton('acc_ok_m1') });
      assert.equal(env.todos('tech_leap_tareas').length, 1);
    });

    test('en la web, pedir un cambio sin sesión avisa que hace falta (para abrir la ventana) y no deja propuesta', async () => {
      sembrarUsuario();
      cerrarSesiones();
      red.respuestasIA.push(herramienta('crear_registro', { entidad: 'vacante', datos: '{}' }));
      const r = await fn.orbitEnviarMensaje(solicitud(CORREO, { pregunta: 'crea una vacante' }));
      assert.deepEqual(r.requiereSesion, { motivo: 'sin_configurar' });
      assert.equal(r.sesion.activa, false);
      assert.match(r.respuesta, /WhatsApp Login/);
      assert.equal(env.todos('tech_leap_chatbot_mensajes').filter((m) => m.accion).length, 0);
    });

    test('escribir en una sesión abierta la mantiene viva (el cierre se cuenta desde el último mensaje)', async () => {
      sembrarUsuario();
      env.poner('orbit_sesiones_privadas', `${CORREO}__web`, { email: CORREO, canal: 'web', activa: true, inicio: 0, ultimaActividad: Date.now() - 5 * 60_000 });
      red.respuestasIA.push(herramienta('resumen_general', {}), texto('ok'));
      const r = await fn.orbitEnviarMensaje(solicitud(CORREO, { pregunta: 'hola equipo' }));
      assert.equal(r.sesion.activa, true);
      assert.ok(r.sesion.expiraEn - Date.now() > 9 * 60_000, 'la cuenta de 10 minutos vuelve a empezar');
    });

    test('iniciar la Sesión Privada de WhatsApp desde la web la abre y avisa por WhatsApp; con credenciales malas no', async () => {
      sembrarUsuario();
      cerrarSesiones();
      await configurarLogin();
      await assert.rejects(fn.orbitIniciarSesionPrivada(solicitud(CORREO, { canal: 'whatsapp', usuario: 'AnaPerez', contrasena: 'mal' })), /incorrectos/);
      assert.equal(red.whatsapp.length, 0);
      const r = await fn.orbitIniciarSesionPrivada(solicitud(CORREO, { canal: 'whatsapp', usuario: 'anaperez', contrasena: CLAVE }));
      assert.equal(r.activa, true);
      assert.equal(red.whatsapp.at(-1).body.to, '573119990000');
      assert.match(red.whatsapp.at(-1).body.text.body, /Sesión Privada activa/);
    });

    test('a los 10 minutos sin escribir se cierra y se avisa por WhatsApp que volvió a la Sesión Segura', async () => {
      sembrarUsuario();
      env.poner('orbit_sesiones_privadas', `${CORREO}__whatsapp`, { email: CORREO, canal: 'whatsapp', activa: true, inicio: 0, ultimaActividad: Date.now() - 11 * 60_000 });
      await fn.orbitCerrarSesionesInactivas();
      assert.match(red.whatsapp.at(-1).body.text.body, /terminó por inactividad/);
      assert.equal(env.leer('orbit_sesiones_privadas', `${CORREO}__whatsapp`).activa, false);
    });

    test('listar, restablecer y desbloquear son solo de DEV, CEO y Coordinador de Operaciones, y no muestran contraseñas', async () => {
      sembrarUsuario();
      await configurarLogin();
      await assert.rejects(fn.orbitWhatsAppLoginListar(solicitud(CORREO, {})), /Solo DEV, CEO/);
      await assert.rejects(fn.orbitWhatsAppLoginRestablecer(solicitud(CORREO, { email: CORREO })), /Solo DEV, CEO/);
      env.ponerUsuario('ceo@x.co', { email: 'ceo@x.co', nombre: 'Jefe', roles: ['ceo'] });
      const r = await fn.orbitWhatsAppLoginListar(solicitud('ceo@x.co', {}));
      assert.equal(r.registros[0].usuario, 'AnaPerez');
      assert.ok(!JSON.stringify(r).match(/hash|"sal"|Segura#2026/));
      await fn.orbitWhatsAppLoginRestablecer(solicitud('ceo@x.co', { email: CORREO }));
      assert.equal((await fn.orbitWhatsAppLoginEstado(solicitud(CORREO, {}))).configurado, false);
    });
  });

  // Elegir una opción de una lista de varias coincidencias (opciones.js): la lista sale interactiva y la elección llega al asistente.
  const elegirOpcion = (id, titulo, desde = '573001234567') => ({ entry: [{ changes: [{ value: { messages: [{ from: desde, type: 'interactive', interactive: { list_reply: { id: `opc:${id}`, title: titulo } } }] } }] }] });

  test('varias coincidencias: la pregunta sale como lista interactiva; al elegir una, su elección llega al asistente como mensaje de la persona', async () => {
    registrarCelular();
    red.respuestasIA.push(
      herramienta('ofrecer_opciones', { pregunta: '¿Cuál empresa?', opciones: [{ id: 'e1', titulo: 'Acme Norte' }, { id: 'e2', titulo: 'Acme Sur' }] }),
      texto('Hay dos empresas. Elige una en la lista.'),
    );
    await llamar({ cuerpo: mensajeTexto('empresa acme') });
    const lista = red.whatsapp.at(-1).body;
    assert.equal(lista.type, 'interactive');
    assert.equal(lista.interactive.type, 'list');
    assert.deepEqual(lista.interactive.action.sections[0].rows.map((fila) => fila.id), ['opc:e1', 'opc:e2']);

    red.respuestasIA.push(texto('Listo, trabajamos con Acme Norte.'));
    await llamar({ cuerpo: elegirOpcion('e1', 'Acme Norte') });
    const pedidoTras = red.deepseek.at(-1);
    assert.ok(pedidoTras.messages.some((m) => m.role === 'user' && m.content === 'Elijo la opción «Acme Norte» (id: e1).'));
  });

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
    assert.match(red.whatsapp[0].body.text.body, /no está registrado en Orbit/);
    assert.equal(red.whatsapp[0].body.to, '573001234567');
    assert.equal(red.whatsapp[0].headers.Authorization, `Bearer ${env.secretos.WHATSAPP_ACCESS_TOKEN}`);
    assert.match(red.whatsapp[0].url, /\/555000111\/messages$/);
  });

  test('un número registrado (aunque el formato del celular difiera) recibe directamente la respuesta del asistente, sin mensaje de acuse', async () => {
    registrarCelular();
    red.respuestasIA.push(herramienta('resumen_general', {}), texto('Hay 2 candidatos'));
    const r = await llamar({ cuerpo: mensajeTexto('¿cuántos candidatos hay?') });
    assert.equal(r.codigo, 200);
    assert.equal(red.whatsapp.length, 1);
    assert.equal(red.whatsapp[0].body.type, 'text');
    assert.equal(red.whatsapp[0].body.text.body, 'Hay 2 candidatos');
    assert.ok(red.whatsapp.every((e) => !/Consultando la información/.test(JSON.stringify(e.body))));
    const mensajes = env.todos('tech_leap_chatbot_mensajes');
    assert.ok(mensajes.every((m) => m.canal === 'whatsapp' && m.sesionId === 'wa_573001234567'));
  });

  test('un saludo suelto no lleva acuse: se contesta al instante y no se consulta a DeepSeek', async () => {
    registrarCelular();
    const r = await llamar({ cuerpo: mensajeTexto('hola ?') });
    assert.equal(r.codigo, 200);
    assert.equal(red.deepseek.length, 0);
    assert.equal(red.whatsapp.length, 1);
    assert.match(red.whatsapp[0].body.text.body, /soy Orbit, el asistente de Tech Leap/);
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
    env.sembrarCandidato('c1', { nombreCompleto: 'Ana Ruiz', documento: '111' });
    env.sembrarCandidato('c2', { nombreCompleto: 'Luis Paz', documento: '222' });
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
    env.sembrarCandidato('c1', { nombreCompleto: 'Ana Ruiz', documento: '111' });
    env.sembrarCandidato('c2', { nombreCompleto: 'Luis Paz', documento: '222' });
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
    for (let i = 1; i <= 14; i += 1) env.sembrarCandidato(`c${i}`, { nombreCompleto: `Candidato ${String(i).padStart(2, '0')} Prueba`, documento: `8100${i}` });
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
    for (let i = 1; i <= 10; i += 1) env.sembrarCandidato(`c${i}`, { nombreCompleto: `Candidato ${String(i).padStart(2, '0')} Prueba`, documento: `8200${i}` });
    sembrarUsuario('otra@campuslands.test', { celular: '573009999999', roles: ['tech-leap'] });
    red.respuestasIA.push(herramienta('buscar_candidatos', { texto: 'Candidato' }), texto('Encontré 10.'));
    await llamar({ cuerpo: mensajeTexto('muéstrame los candidatos') });
    const token = red.whatsapp.at(-1).body.interactive.action.sections[0].rows.find((f) => f.title === 'Ver más candidatos').id.split(':')[1];
    await llamar({ cuerpo: filaElegida(`pag:${token}:2`, '573009999999') });
    assert.equal(red.whatsapp.at(-1).body.text.body, 'Esa lista ya no está disponible. Vuelve a pedir la búsqueda.');
  });

  test('si la conexión con Meta se corta al enviar la lista, también se manda el respaldo en texto', async () => {
    registrarCelular();
    env.sembrarCandidato('c1', { nombreCompleto: 'Ana Ruiz', documento: '111' });
    env.sembrarCandidato('c2', { nombreCompleto: 'Luis Paz', documento: '222' });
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
    registrarCelular({ funcionTechLeap: 'Operativo' });
    env.sembrarCandidato('c1', { nombreCompleto: 'Ana Ruiz', documento: '111', email: 'ana@x.co' });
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
    // Queda solo el nombre: ni el documento, ni el correo, ni el teléfono se guardan en la conversación.
    assert.ok(mensajes.some((m) => m.rol === 'usuario' && m.texto === 'Me refiero a Ana Ruiz.'));
    assert.ok(mensajes.some((m) => m.rol === 'asistente' && m.texto === 'Mostré la ficha de Ana Ruiz.'));
    assert.ok(mensajes.every((m) => !/111|ana@x\.co/.test(m.texto)), 'ni el documento ni el correo se guardan en la conversación');
  });

  test('tras elegir un candidato, la siguiente petición llega al modelo con su nombre, sin documento ni correo', async () => {
    registrarCelular({ funcionTechLeap: 'Operativo' });
    env.sembrarCandidato('c1', { nombreCompleto: 'Ana Ruiz', documento: '111', email: 'ana@x.co' });
    const seleccion = { entry: [{ changes: [{ value: { messages: [{ from: '573001234567', type: 'interactive', interactive: { list_reply: { id: 'cand:c1', title: 'Ana Ruiz' } } }] } }] }] };
    await llamar({ cuerpo: seleccion });
    red.respuestasIA.push(herramienta('no_requiere_datos', {}), texto('Listo'));
    await llamar({ cuerpo: mensajeTexto('elimínalo') });
    const contextoModelo = red.deepseek[0].messages.map((m) => m.content).join('\n');
    assert.match(contextoModelo, /Me refiero a Ana Ruiz\./);
    assert.doesNotMatch(contextoModelo, /documento 111/);
    assert.doesNotMatch(contextoModelo, /ana@x\.co/);
  });

  test('sin permiso de datos personales (Comercial), la ficha por WhatsApp no trae documento, correo ni teléfono, y la conversación guarda solo el nombre', async () => {
    registrarCelular();
    env.sembrarCandidato('c1', { nombreCompleto: 'Ana Ruiz', documento: '111', email: 'ana@x.co', telefono: '3001234567' });
    env.poner('tech_leap_postulaciones', 'p1', { candidatoId: 'c1', vacanteTitulo: 'Soporte TI', empresaNombre: 'Acme', estado: 'Entrevista' });
    await llamar({ cuerpo: filaElegida('cand:c1') });
    const envio = red.whatsapp.at(-1).body.text.body;
    assert.match(envio, /👤 \*Ana Ruiz\*/);
    assert.doesNotMatch(envio, /111|ana@x\.co|3001234567|Documento|Correo|Teléfono/);
    const mensajes = env.todos('tech_leap_chatbot_mensajes').map((m) => m.texto);
    assert.ok(mensajes.includes('Me refiero a Ana Ruiz.'));
    assert.ok(mensajes.every((t) => !/111|ana@x\.co|3001234567/.test(t)));
  });

  test('elegir un candidato que ya no existe avisa en vez de quedarse callado', async () => {
    registrarCelular();
    const cuerpo = { entry: [{ changes: [{ value: { messages: [{ from: '573001234567', type: 'interactive', interactive: { list_reply: { id: 'cand:no-existe', title: 'X' } } }] } }] }] };
    await llamar({ cuerpo });
    assert.equal(red.whatsapp.at(-1).body.text.body, 'No encontré ese candidato. Puede que ya no esté registrado.');
  });

  test('también escribe al bot el acceso total (dev/ceo/coordinador) con su celular registrado', async () => {
    sembrarUsuario(CORREO, { roles: ['ceo'], celular: '3001234567' });
    // El celular guardado no trae código de país: no coincide con 57300…, así que NO se autoriza por parecido.
    await llamar({ cuerpo: mensajeTexto('hola') });
    assert.match(red.whatsapp[0].body.text.body, /no está registrado en Orbit/);
    env.limpiarTodo();
    sembrarUsuario(CORREO, { roles: ['ceo'], celular: '57 300 123 4567' });
    red.whatsapp.length = 0;
    // El acceso total pasa por el enrutador de Orbit: elige Tech Leap y la respuesta de esa área llega tal cual.
    red.respuestasIA.push(herramienta('consultar_tech_leap', { pregunta: '¿cuántos candidatos hay?' }), herramienta('resumen_general', {}), texto('Hola jefa'));
    await llamar({ cuerpo: mensajeTexto('¿cuántos candidatos hay?') });
    assert.equal(red.whatsapp.at(-1).body.text.body, 'Hola jefa');
  });

  test('si el asistente propone una acción, se envían botones; en eliminaciones el botón dice «Sí, eliminar»', async () => {
    registrarCelular({ funcionTechLeap: 'Líderes' });
    env.poner('tech_leap_tareas', 't1', { titulo: 'Llamar', estado: 'Pendiente', responsable: CORREO });
    red.respuestasIA.push(herramienta('proponer_accion', { tipo: 'eliminar_tarea', id: 't1' }), texto('Voy a eliminar la tarea. ¿Confirmas?'));
    await llamar({ cuerpo: mensajeTexto('elimina la tarea Llamar') });
    // Sin acuse: lo único que se envía son los botones.
    assert.equal(red.whatsapp.length, 1);
    const envio = red.whatsapp.at(-1).body;
    assert.equal(envio.type, 'interactive');
    const [ok, no] = envio.interactive.action.buttons.map((b) => b.reply);
    assert.match(ok.id, /^acc_ok_/);
    assert.match(no.id, /^acc_no_/);
    assert.equal(ok.title, 'Sí, continuar', 'el primer paso de un borrado no dice «Sí, eliminar»: solo la última confirmación borra');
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
    assert.match(red.whatsapp[0].body.text.body, /no está registrado en Orbit/);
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
    for (let i = 1; i <= 10; i += 1) env.sembrarCandidato(`c${i}`, { nombreCompleto: `Candidato ${String(i).padStart(2, '0')} Prueba`, documento: `8300${i}` });
    red.respuestasIA.push(herramienta('buscar_candidatos', { texto: 'Candidato' }), texto('Encontré 10.'));
    await llamar({ cuerpo: mensajeTexto('muéstrame los candidatos') });
    const token = red.whatsapp.at(-1).body.interactive.action.sections[0].rows.find((f) => f.title === 'Ver más candidatos').id.split(':')[1];
    env.poner('tech_leap_chatbot_listas', token, { ...env.leer('tech_leap_chatbot_listas', token), expiraEn: env.Timestamp.fromMillis(Date.now() - 1000) });
    await llamar({ cuerpo: filaElegida(`pag:${token}:2`) });
    assert.equal(red.whatsapp.at(-1).body.text.body, 'Esa lista ya no está disponible. Vuelve a pedir la búsqueda.');
  });

  test('si Meta rechaza la página pedida, el respaldo en texto trae los candidatos de esa página, no los de la primera', async () => {
    registrarCelular();
    for (let i = 1; i <= 14; i += 1) env.sembrarCandidato(`c${i}`, { nombreCompleto: `Candidato ${String(i).padStart(2, '0')} Prueba`, documento: `8400${i}` });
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
    env.sembrarCandidato('c1', { documento: '111', habilidadesTecnicas: 'Node' });
    env.sembrarCandidato('c2', { nombreCompleto: 'Luis Paz', documento: '222', habilidadesTecnicas: 'Node' });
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
    env.sembrarCandidato('c1', { nombreCompleto: 'Ana Ruiz', documento: '901', habilidadesTecnicas: 'React' });
    env.sembrarCandidato('c2', { nombreCompleto: 'Ana Paz', documento: '902', habilidadesTecnicas: 'React' });
    env.sembrarCandidato('c3', { nombreCompleto: 'Luis Mora', documento: '903', habilidadesTecnicas: 'Node' });
    env.sembrarCandidato('c4', { nombreCompleto: 'Luis Paz', documento: '904', habilidadesTecnicas: 'Node' });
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
    env.sembrarCandidato('c1', { nombreCompleto: 'Ana Ruiz', documento: '111' });
    env.sembrarCandidato('c2', { nombreCompleto: 'Luis Paz', documento: '222' });
    red.respuestasIA.push(herramienta('buscar_candidatos', {}), { ...texto('Encontré 2 candidatos con ese criterio.'), __antes: () => env.fallos.lecturas.add('tech_leap_candidatos') });
    await llamar({ cuerpo: mensajeTexto('muéstrame los candidatos') });
    const envio = red.whatsapp.at(-1).body;
    assert.equal(envio.type, 'text');
    assert.equal(envio.text.body, 'Encontré 2 candidatos con ese criterio.');
  });

  describe('eliminación en masa de tareas vencidas', () => {
    const sembrarTareas = () => {
      env.poner('tech_leap_tareas', 't1', { titulo: 'Confirmar sala', estado: 'Pendiente', fechaVencimiento: '2020-09-25', responsable: CORREO });
      env.poner('tech_leap_tareas', 't2', { titulo: 'Llamar a Acme', estado: 'En progreso', fechaVencimiento: '2020-10-01', responsable: 'luis@campuslands.test' });
      env.poner('tech_leap_tareas', 't3', { titulo: 'Enviar propuesta', estado: 'Pendiente', fechaVencimiento: '2020-10-02', responsable: CORREO });
      env.poner('tech_leap_tareas', 't4', { titulo: 'Ya completada', estado: 'Completada', fechaVencimiento: '2020-10-02', responsable: CORREO });
      env.poner('tech_leap_tareas', 't5', { titulo: 'Futura', estado: 'Pendiente', fechaVencimiento: '2099-01-01', responsable: CORREO });
    };
    const pedirEliminacion = async (args = { tipo: 'eliminar_tareas_vencidas', cantidad_esperada: 3 }) => {
      registrarCelular({ funcionTechLeap: 'Líderes' });
      sembrarTareas();
      red.respuestasIA.push(herramienta('proponer_accion', args), texto('Texto del modelo que NO debe verse'));
      await llamar({ cuerpo: mensajeTexto('Elimina las 3 que están vencidas') });
    };
    const botones = () => red.whatsapp.at(-1).body.interactive.action.buttons.map((b) => b.reply);
    const idsTareas = () => env.todos('tech_leap_tareas').map((t) => t.id).sort();

    test('doble confirmación: lista completa → «Sí, continuar» → resumen final → «Sí, eliminar 3» → borra solo las vencidas', async () => {
      await pedirEliminacion();
      // 1.ª confirmación: primero la lista COMPLETA armada por el servidor, luego los botones. Nada del modelo.
      const lista = red.whatsapp.at(-2).body;
      assert.equal(lista.type, 'text');
      assert.match(lista.text.body, /Tareas vencidas que se eliminarían \(3\)/);
      for (const titulo of ['Confirmar sala', 'Llamar a Acme', 'Enviar propuesta']) assert.match(lista.text.body, new RegExp(titulo));
      assert.doesNotMatch(lista.text.body, /Ya completada|Futura/);
      assert.match(lista.text.body, /1\. Confirmar sala — vence 25\/09\/2020/);
      const envio1 = red.whatsapp.at(-1).body.interactive;
      assert.match(envio1.body.text, /1\.ª de 2 confirmaciones; todavía no se borra nada/);
      assert.doesNotMatch(JSON.stringify(red.whatsapp), /NO debe verse/);
      const [ok1] = botones();
      assert.equal(ok1.title, 'Sí, continuar');
      assert.equal(idsTareas().length, 5);

      // Confirma la 1.ª: llega la última confirmación y todavía no se borra nada.
      await llamar({ cuerpo: mensajeBoton(ok1.id) });
      const envio2 = red.whatsapp.at(-1).body.interactive;
      assert.match(envio2.body.text, /ÚLTIMA CONFIRMACIÓN[\s\S]*DEFINITIVAMENTE 3 tareas vencidas/);
      const [ok2, no2] = botones();
      assert.deepEqual([ok2.title, no2.title], ['Sí, eliminar 3', 'Cancelar']);
      assert.equal(idsTareas().length, 5, 'la 1.ª confirmación no borra');

      // La 1.ª ya no se puede usar otra vez.
      await llamar({ cuerpo: mensajeBoton(ok1.id) });
      assert.equal(red.whatsapp.at(-1).body.text.body, 'Esa propuesta ya fue resuelta.');
      assert.equal(idsTareas().length, 5);

      // Confirma la 2.ª: se borran solo las vencidas abiertas, con respaldo.
      await llamar({ cuerpo: mensajeBoton(ok2.id) });
      assert.match(red.whatsapp.at(-1).body.text.body, /^Listo, eliminé 3 tareas vencidas\./);
      assert.deepEqual(idsTareas(), ['t4', 't5']);
      assert.equal(env.todos('tech_leap_chatbot_respaldos')[0].tareas.length, 3);
      // Y la 2.ª tampoco se repite.
      await llamar({ cuerpo: mensajeBoton(ok2.id) });
      assert.equal(red.whatsapp.at(-1).body.text.body, 'Esa propuesta ya fue resuelta.');
    });

    test('cancelar en la 1.ª o en la 2.ª no borra nada', async () => {
      await pedirEliminacion();
      await llamar({ cuerpo: mensajeBoton(botones()[1].id) });
      assert.equal(red.whatsapp.at(-1).body.text.body, 'Listo, no hice ningún cambio.');
      assert.equal(idsTareas().length, 5);

      red.respuestasIA.push(herramienta('proponer_accion', { tipo: 'eliminar_tareas_vencidas' }), texto('x'));
      await llamar({ cuerpo: mensajeTexto('elimina las vencidas') });
      await llamar({ cuerpo: mensajeBoton(botones()[0].id) });
      await llamar({ cuerpo: mensajeBoton(botones()[1].id) });
      assert.equal(red.whatsapp.at(-1).body.text.body, 'Listo, no hice ningún cambio.');
      assert.equal(idsTareas().length, 5);
      assert.equal(env.todos('tech_leap_chatbot_respaldos').length, 0);
    });

    test('si entre la 1.ª y la 2.ª una tarea se completa, la última confirmación ya no la incluye y se avisa', async () => {
      await pedirEliminacion();
      env.poner('tech_leap_tareas', 't2', { titulo: 'Llamar a Acme', estado: 'Completada', fechaVencimiento: '2020-10-01', responsable: 'luis@campuslands.test' });
      await llamar({ cuerpo: mensajeBoton(botones()[0].id) });
      const final = red.whatsapp.at(-1).body.interactive;
      assert.match(final.body.text, /DEFINITIVAMENTE 2 tareas vencidas/);
      assert.match(final.body.text, /1 tarea de la lista anterior se omitió/);
      await llamar({ cuerpo: mensajeBoton(botones()[0].id) });
      assert.deepEqual(idsTareas(), ['t2', 't4', 't5']);
    });

    test('quien no es Líder no puede: el sistema lo rechaza y no hay botones ni cambios', async () => {
      registrarCelular({ funcionTechLeap: 'Comercial' });
      sembrarTareas();
      red.respuestasIA.push(herramienta('proponer_accion', { tipo: 'eliminar_tareas_vencidas' }), texto('Solo un Líder puede eliminar en masa.'));
      await llamar({ cuerpo: mensajeTexto('elimina las vencidas') });
      assert.equal(red.whatsapp.at(-1).body.type, 'text');
      assert.equal(red.whatsapp.at(-1).body.text.body, 'Solo un Líder puede eliminar en masa.');
      assert.equal(idsTareas().length, 5);
    });

    test('si la cantidad que dijo la persona no coincide, no hay propuesta: el modelo debe preguntar', async () => {
      registrarCelular({ funcionTechLeap: 'Líderes' });
      sembrarTareas();
      red.respuestasIA.push(herramienta('proponer_accion', { tipo: 'eliminar_tareas_vencidas', cantidad_esperada: 23 }), texto('Son 3, no 23. ¿Continúo con las 3?'));
      await llamar({ cuerpo: mensajeTexto('Elimina las 23 que están vencidas') });
      assert.equal(red.whatsapp.at(-1).body.type, 'text');
      assert.match(red.whatsapp.at(-1).body.text.body, /Son 3, no 23/);
      const herramientaResultado = JSON.parse(red.deepseek[1].messages.find((m) => m.role === 'tool').content);
      assert.match(herramientaResultado.error, /esperaba 23 tareas pero hay 3/);
      assert.equal(idsTareas().length, 5);
    });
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
    env.sembrarCandidato('c1', { nombreCompleto: 'Ana Ruiz', documento: '111' });
    env.sembrarCandidato('c2', { nombreCompleto: 'Luis Paz', documento: '222' });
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

  // --- Orbit general: un solo asistente, con la información que corresponde a cada persona ---
  describe('Orbit general (todas las áreas, web y WhatsApp)', () => {
    const GABRIELA = 'gabriela.pedraza@campuslands.com';
    const NUMERO_GABRIELA = '573112223344';
    const consulta = (nombre, pregunta) => ({ id: `c_${nombre}`, type: 'function', function: { name: nombre, arguments: JSON.stringify({ pregunta }) } });
    const llamadas = (...tools) => ({ choices: [{ message: { content: null, tool_calls: tools } }] });

    /** DeepSeek simulado por el prompt: el enrutador de Orbit y el motor de cada área responden según quién pregunta. Guarda cada petición. */
    function simularPorPrompt() {
      const base = globalThis.fetch; // El de simularRed: lo que no es DeepSeek (WhatsApp) sigue yendo ahí.
      const peticiones = [];
      const respuesta = (message) => ({ ok: true, status: 200, json: async () => ({ choices: [{ message }] }) });
      globalThis.fetch = async (url, init) => {
        if (!String(url).startsWith('https://api.deepseek.com')) return base(url, init);
        const body = JSON.parse(init.body);
        peticiones.push(body);
        const sistema = body.messages[0].content;
        const ultimo = body.messages[body.messages.length - 1];
        if (/No tienes datos propios/.test(sistema)) {
          if (ultimo.role === 'tool') return respuesta({ content: 'Resumen combinado de las áreas' });
          return respuesta({ content: null, tool_calls: [consulta('consultar_fullservice', '¿cuántos proyectos hay?'), consulta('consultar_hubux', '¿cuántas oportunidades hay?')] });
        }
        const area = /área (FullService|Hubux|IA Academy) del CRM/.exec(sistema)[1];
        if (ultimo.role === 'tool') return respuesta({ content: `[${area}] listo` });
        return respuesta({ content: null, tool_calls: [{ id: 'm1', type: 'function', function: { name: 'resumen_general', arguments: '{}' } }] });
      };
      return { peticiones, restaurar: () => { globalThis.fetch = base; } };
    }

    test('una propuesta de FullService sale por WhatsApp con botones Confirmar y Cancelar, no solo como texto', async () => {
      env.ponerUsuario(GABRIELA, { email: GABRIELA, nombre: 'Gabriela Pedraza', roles: ['fullservice'] });
      env.abrirSesionPrivada(GABRIELA, 'whatsapp');
      assert.deepEqual(await fn.orbitRegistrarCelular(solicitud(GABRIELA, { celular: '311 222 3344' })), { celular: NUMERO_GABRIELA });
      env.poner('empresas', 'e1', { nombre: 'Acme' });
      red.respuestasIA.push(herramienta('crear_registro', { entidad: 'proyecto', datos: '{"nombre":"Portal Demo","empresaId":"Acme"}' }), texto('Te propongo crear el proyecto. ¿Confirmas?'));
      await llamar({ cuerpo: mensajeTexto('crea el proyecto Portal Demo de Acme', NUMERO_GABRIELA) });
      const envio = red.whatsapp.at(-1).body;
      assert.equal(envio.type, 'interactive');
      assert.equal(envio.interactive.type, 'button');
      assert.deepEqual(envio.interactive.action.buttons.map((b) => b.reply.title), ['Confirmar creación', 'Cancelar']);
    });

    test('el caso de Gabriela: registra su número en Orbit (cuenta de FullService) y por WhatsApp recibe la respuesta de su área, no «no está autorizado»', async () => {
      env.ponerUsuario(GABRIELA, { email: GABRIELA, nombre: 'Gabriela Pedraza', roles: ['fullservice'] });
      assert.deepEqual(await fn.orbitRegistrarCelular(solicitud(GABRIELA, { celular: '311 222 3344' })), { celular: NUMERO_GABRIELA });
      red.respuestasIA.push(herramienta('no_requiere_datos', {}), texto('Hola Gabriela, aquí FullService'));
      await llamar({ cuerpo: mensajeTexto('¿cómo vamos?', NUMERO_GABRIELA) });
      assert.equal(red.whatsapp.length, 1);
      assert.equal(red.whatsapp[0].body.to, NUMERO_GABRIELA);
      assert.equal(red.whatsapp[0].body.text.body, 'Hola Gabriela, aquí FullService');
      const mensajes = env.todos('tech_leap_chatbot_mensajes');
      assert.ok(mensajes.length === 2 && mensajes.every((m) => m.canal === 'whatsapp' && m.sesionId === `wa_${NUMERO_GABRIELA}` && m.usuarioEmail === GABRIELA));
    });

    for (const [titulo, roles] of [['IA Academy', ['ia-academy']], ['Hubux', ['hubux']], ['Tech Leap', ['tech-leap']]]) {
      test(`${titulo}: con el número registrado en Orbit, por WhatsApp responde SU área`, async () => {
        const correo = 'persona@campuslands.test';
        env.ponerUsuario(correo, { email: correo, nombre: 'Persona Prueba', roles });
        await fn.orbitRegistrarCelular(solicitud(correo, { celular: '311 222 3344' }));
        red.respuestasIA.push(herramienta('no_requiere_datos', {}), texto(`Respuesta de ${titulo}`));
        await llamar({ cuerpo: mensajeTexto('hola equipo', NUMERO_GABRIELA) });
        assert.equal(red.whatsapp.at(-1).body.text.body, `Respuesta de ${titulo}`);
      });
    }

    test('el número funciona sin importar cómo se escribió al registrarlo (con símbolos, con +57, sin indicativo)', async () => {
      for (const escrito of ['+57 (311) 222-3344', '311 222 3344', '3112223344', '57 311 222 3344']) {
        env.limpiarTodo();
        red.whatsapp.length = 0;
        env.ponerUsuario(GABRIELA, { email: GABRIELA, nombre: 'Gabriela', roles: ['fullservice'] });
        await fn.orbitRegistrarCelular(solicitud(GABRIELA, { celular: escrito }));
        assert.equal(env.leer('allowed_users_privado', GABRIELA).celular, NUMERO_GABRIELA, escrito);
        red.respuestasIA.push(herramienta('no_requiere_datos', {}), texto('ok'));
        await llamar({ cuerpo: mensajeTexto('hola equipo', NUMERO_GABRIELA) });
        assert.equal(red.whatsapp.at(-1).body.text.body, 'ok', escrito);
      }
    });

    test('un número que nadie registró recibe el aviso de registrarlo en Orbit, aunque esté escribiendo desde otra cuenta con rol de área', async () => {
      env.ponerUsuario(GABRIELA, { email: GABRIELA, nombre: 'Gabriela', roles: ['fullservice'] });
      await llamar({ cuerpo: mensajeTexto('hola', '573009998877') });
      assert.match(red.whatsapp[0].body.text.body, /no está registrado en Orbit/);
      assert.equal(red.deepseek.length, 0);
    });

    for (const [roles, cargo] of [[['ceo'], 'CEO'], [['dev'], 'DEV \\(desarrollo\\)'], [['coordinador-operaciones'], 'Coordinador de Operaciones \\(CO\\)']]) {
      test(`quien es ${cargo.replace(/\\/g, '')} recibe un saludo que dice su cargo y las 4 áreas que puede consultar, sin llamar al modelo`, async () => {
        sembrarUsuario(CORREO, { roles, celular: '573001234567', nombre: 'Luis Gómez' });
        await llamar({ cuerpo: mensajeTexto('hola') });
        const saludo = red.whatsapp[0].body.text.body;
        assert.match(saludo, new RegExp(`Te atiendo como ${cargo}`));
        assert.match(saludo, /las 4 áreas actuales/);
        for (const area of ['FullService', 'IA Academy', 'Tech Leap', 'Hubux']) assert.match(saludo, new RegExp(area));
        assert.equal(red.deepseek.length, 0);
      });
    }

    test('«START» por WhatsApp (caso real): la IA lo reconoce como etapa, con los valores reales en sus instrucciones, y responde con los proyectos de esa etapa', async () => {
      env.ponerUsuario(GABRIELA, { email: GABRIELA, nombre: 'Gabriela Pedraza', roles: ['fullservice'], celular: NUMERO_GABRIELA });
      env.poner('proyectos', 'p1', { nombre: 'Web Beta', empresaNombre: 'Beta', estado: 'activo', etapaActual: 'START', comercial: 'Luis' });
      env.poner('proyectos', 'p2', { nombre: 'Tienda Gamma', empresaNombre: 'Gamma', estado: 'activo', etapaActual: 'DEVELOP', comercial: 'Ana' });
      red.respuestasIA.push(
        herramienta('buscar_proyectos', { texto: 'START' }), // primer intento: como nombre de proyecto
        herramienta('buscar_proyectos', { etapa: 'START' }), // tras el aviso de la herramienta, lo repite como etapa
        texto('Hay 1 proyecto en START: Web Beta.'),
      );
      await llamar({ cuerpo: mensajeTexto('START', NUMERO_GABRIELA) });
      assert.equal(red.whatsapp.at(-1).body.text.body, 'Hay 1 proyecto en START: Web Beta.');
      // Las instrucciones traen los valores reales de los datos.
      assert.match(red.deepseek[0].messages[0].content, /VALORES QUE EXISTEN EN LOS DATOS/);
      assert.match(red.deepseek[0].messages[0].content, /etapa de proyecto \(parámetro etapa de buscar_proyectos\): DEVELOP, START/);
      // El primer resultado trae el aviso; el segundo, el proyecto de esa etapa.
      const resultados = (i) => red.deepseek[i].messages.filter((m) => m.role === 'tool').map((m) => JSON.parse(m.content));
      assert.match(resultados(1)[0].aviso, /etapa="START"/);
      assert.equal(resultados(2).at(-1).total, 1);
      assert.equal(resultados(2).at(-1).mostrados[0].nombre, 'Web Beta');
    });

    test('el enrutador sabe con qué cargo habla y ofrece una herramienta por cada una de las 4 áreas', async () => {
      sembrarUsuario(CORREO, { roles: ['coordinador-operaciones'], celular: '573001234567', nombre: 'Luis Gómez' });
      red.respuestasIA.push(herramienta('no_requiere_datos', {}), texto('Puedo ayudarte con las 4 áreas'));
      await llamar({ cuerpo: mensajeTexto('¿qué puedes hacer por mí?') });
      const peticion = red.deepseek[0];
      assert.match(peticion.messages[0].content, /es Coordinador de Operaciones \(CO\)/);
      assert.match(peticion.messages[0].content, /las 4 áreas actuales/);
      assert.match(peticion.messages[0].content, /Canal: WhatsApp/);
      assert.deepEqual(peticion.tools.map((t) => t.function.name).sort(), ['consultar_fullservice', 'consultar_hubux', 'consultar_ia_academy', 'consultar_tech_leap', 'no_requiere_datos']);
      assert.equal(red.whatsapp[0].body.text.body, 'Puedo ayudarte con las 4 áreas');
    });

    test('una pregunta que abarca dos áreas: el enrutador consulta cada una con su motor, solo con sus herramientas, y compone la respuesta', async () => {
      sembrarUsuario(CORREO, { roles: ['ceo'], celular: '573001234567' });
      env.poner('proyectos', 'p1', { nombre: 'Portal', estado: 'activo' });
      env.poner('hubux_oportunidades', 'o1', { cliente: 'Acme', etapa: 'Cotizado', valor: 1000 });
      const sim = simularPorPrompt();
      try {
        await llamar({ cuerpo: mensajeTexto('Dame cómo van FullService y Hubux') });
      } finally {
        sim.restaurar();
      }
      assert.equal(red.whatsapp.at(-1).body.text.body, 'Resumen combinado de las áreas');
      const motores = sim.peticiones.filter((b) => !/No tienes datos propios/.test(b.messages[0].content));
      for (const area of ['FullService', 'Hubux']) {
        const propias = motores.filter((b) => b.messages[0].content.includes(`área ${area} del CRM`));
        assert.equal(propias.length, 2, `el motor de ${area} hizo su consulta y su respuesta`);
        const nombres = propias[0].tools.map((t) => t.function.name);
        assert.ok(nombres.includes('resumen_general'));
        assert.ok(!nombres.some((n) => ['consultar_fullservice', 'consultar_hubux', 'consultar_ia_academy', 'consultar_tech_leap'].includes(n)), 'un motor de área no ve las herramientas del enrutador');
      }
      const final = sim.peticiones.at(-1);
      const resultados = final.messages.filter((m) => m.role === 'tool').map((m) => JSON.parse(m.content));
      assert.deepEqual(resultados.map((r) => r.area).sort(), ['FullService', 'Hubux']);
      assert.ok(resultados.every((r) => /listo/.test(r.respuesta)));
    });

    test('quien tiene dos áreas (FullService y Hubux) solo ve esas dos: el prompt no nombra las otras y pedir otra no consulta nada', async () => {
      sembrarUsuario(CORREO, { roles: ['fullservice', 'hubux'], celular: '573001234567' });
      env.poner('tech_leap_candidatos', 'c1', { nombreCompleto: 'Persona Secreta' });
      red.respuestasIA.push(llamadas(consulta('consultar_tech_leap', 'dame los candidatos')), texto('No tengo acceso a Tech Leap'));
      await llamar({ cuerpo: mensajeTexto('dame los candidatos') });
      const [primera, segunda] = red.deepseek;
      assert.deepEqual(primera.tools.map((t) => t.function.name).sort(), ['consultar_fullservice', 'consultar_hubux', 'no_requiere_datos']);
      assert.match(primera.messages[0].content, /FullService/);
      assert.match(primera.messages[0].content, /Hubux/);
      assert.ok(!/IA Academy|Tech Leap/.test(primera.messages[0].content));
      assert.ok(!/cargo:/.test(primera.messages[0].content), 'sin cargo de supervisión');
      const tool = JSON.parse(segunda.messages.find((m) => m.role === 'tool').content);
      assert.match(tool.error, /Herramienta desconocida/);
      assert.ok(!JSON.stringify(red.deepseek).includes('Persona Secreta'));
      assert.equal(red.whatsapp.at(-1).body.text.body, 'No tengo acceso a Tech Leap');
    });

    test('una acción de Tech Leap pedida por el CEO llega con sus botones de confirmar, por el enrutador', async () => {
      sembrarUsuario(CORREO, { roles: ['ceo'], celular: '573001234567' });
      env.poner('tech_leap_tareas', 't1', { titulo: 'Llamar', estado: 'Pendiente', responsable: CORREO });
      red.respuestasIA.push(
        llamadas(consulta('consultar_tech_leap', 'elimina la tarea Llamar')),
        herramienta('proponer_accion', { tipo: 'eliminar_tarea', id: 't1' }),
        texto('Voy a eliminar la tarea. ¿Confirmas?'),
      );
      await llamar({ cuerpo: mensajeTexto('elimina la tarea Llamar') });
      assert.equal(red.whatsapp.length, 1);
      assert.equal(red.whatsapp[0].body.type, 'interactive');
      assert.equal(env.todos('tech_leap_tareas').length, 1, 'todavía no se borra nada');
      const propuesta = env.todos('tech_leap_chatbot_mensajes').find((m) => m.accion);
      assert.equal(propuesta.accion.tipo, 'eliminar_tarea');
    });

    test('quien no tiene Tech Leap y toca una lista o un botón de Tech Leap recibe un aviso claro, no el de «número no registrado»', async () => {
      env.ponerUsuario(GABRIELA, { email: GABRIELA, nombre: 'Gabriela', roles: ['fullservice'], celular: NUMERO_GABRIELA });
      await llamar({ cuerpo: mensajeBoton('acc_ok_m1', NUMERO_GABRIELA) });
      await llamar({ cuerpo: { entry: [{ changes: [{ value: { messages: [{ from: NUMERO_GABRIELA, type: 'interactive', interactive: { list_reply: { id: 'cand:c1', title: 'X' } } }] } }] }] } });
      assert.deepEqual(red.whatsapp.map((m) => m.body.text.body), ['Eso es de Tech Leap y tu cuenta no tiene acceso a esa área.', 'Eso es de Tech Leap y tu cuenta no tiene acceso a esa área.']);
    });

    test('por la web: quien no tiene Tech Leap conversa, borra su conversación y no puede resolver acciones de Tech Leap', async () => {
      env.ponerUsuario(GABRIELA, { email: GABRIELA, nombre: 'Gabriela', roles: ['fullservice'], celular: NUMERO_GABRIELA });
      red.respuestasIA.push(herramienta('no_requiere_datos', {}), texto('Hola desde FullService'));
      assert.equal((await fn.orbitEnviarMensaje(solicitud(GABRIELA, { pregunta: '¿cómo vamos?' }))).respuesta, 'Hola desde FullService');
      assert.equal(env.todos('tech_leap_chatbot_mensajes').filter((m) => m.usuarioEmail === GABRIELA && m.canal === 'web').length, 2);
      await assert.rejects(fn.orbitResolverAccion(solicitud(GABRIELA, { mensajeId: 'x', decision: 'confirmar' })), (err) => { assert.equal(err.code, 'permission-denied'); return true; });
      assert.deepEqual(await fn.orbitBorrarConversacion(solicitud(GABRIELA, {})), { eliminados: 2 });
      assert.equal(env.todos('tech_leap_chatbot_mensajes').length, 0);
    });
  });
});

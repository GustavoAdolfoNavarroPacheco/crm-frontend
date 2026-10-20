// Las preferencias de Orbit que se guardan desde la web (nombre del agente y apodo) tienen que notarse también por WhatsApp.
// Prueba de extremo a extremo: función de la web → webhook firmado de Meta → worker de la cola → respuesta que sale hacia Meta.
// DeepSeek y la API de Meta están simulados.
const { test, describe, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const env = require('./_entorno');

const fn = env.cargar('index.js');

const TL = 'tl@campuslands.test';
const CELULAR = '573001110003';
const solicitud = (email, data) => ({ auth: email ? { token: { email } } : undefined, data });

/** Mensaje de texto de WhatsApp, con la firma de Meta. */
function mensaje(cuerpo, desde = CELULAR) {
  return { entry: [{ changes: [{ value: { messages: [{ from: desde, type: 'text', text: { body: cuerpo } }] } }] }] };
}

/** Llama al webhook como lo hace Meta y después corre el worker sobre lo que encoló (como Cloud Tasks). */
async function enviarPorWhatsApp(cuerpo) {
  const raw = Buffer.from(JSON.stringify(cuerpo));
  const firma = `sha256=${crypto.createHmac('sha256', env.secretos.WHATSAPP_APP_SECRET).update(raw).digest('hex')}`;
  const req = { method: 'POST', query: {}, rawBody: raw, body: cuerpo, get: (n) => (n.toLowerCase() === 'x-hub-signature-256' ? firma : undefined) };
  const res = { sendStatus: () => {}, status: () => ({ send: () => {} }) };
  await fn.techLeapChatbotWebhook(req, res);
  while (env.colaTareas.encoladas.length) {
    const tarea = env.colaTareas.encoladas.shift();
    await fn.techLeapChatbotProcesarWhatsApp({ data: tarea.datos });
  }
}

let red;
let original;
beforeEach(() => {
  env.limpiarTodo();
  env.ponerUsuario(TL, { email: TL, nombre: 'Luis GÓMEZ', roles: ['tech-leap'], funcionTechLeap: 'Comercial', celular: CELULAR });
  red = { deepseek: [], whatsapp: [] };
  original = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    const respuestaOk = (cuerpo) => ({ ok: true, status: 200, json: async () => cuerpo, text: async () => '' });
    if (String(url).startsWith('https://graph.facebook.com')) {
      red.whatsapp.push(JSON.parse(init.body));
      return respuestaOk({ messages: [{ id: 'wamid.prueba' }] });
    }
    const body = JSON.parse(init.body);
    red.deepseek.push(body);
    const ultimo = body.messages[body.messages.length - 1];
    if (ultimo.role === 'tool') return respuestaOk({ choices: [{ message: { content: 'Respuesta de prueba.' } }] });
    return respuestaOk({ choices: [{ message: { content: null, tool_calls: [{ id: 'c1', type: 'function', function: { name: 'no_requiere_datos', arguments: '{}' } }] } }] });
  };
});
afterEach(() => {
  globalThis.fetch = original;
});

describe('preferencias de la web, notadas por WhatsApp', () => {
  test('el saludo por WhatsApp usa el nombre del agente y el apodo guardados desde la web', async () => {
    await fn.orbitGuardarPreferencias(solicitud(TL, { area: 'orbit', nombreAgente: 'Orbi', apodo: 'Jefa', tono: 'directo' }));
    await enviarPorWhatsApp(mensaje('hola'));
    assert.equal(red.whatsapp.length, 1, 'se envió una respuesta por WhatsApp');
    assert.match(red.whatsapp[0].text.body, /^Hola Jefa, soy Orbi, el asistente de Tech Leap/);
  });

  test('una pregunta por WhatsApp lleva el nombre del agente, el apodo y el tono en el prompt que recibe el modelo', async () => {
    await fn.orbitGuardarPreferencias(solicitud(TL, { area: 'orbit', nombreAgente: 'Orbi', apodo: 'Jefa', tono: 'directo' }));
    await enviarPorWhatsApp(mensaje('¿cuántas oportunidades hay?'));
    const sistema = red.deepseek.at(-1).messages[0].content;
    assert.match(sistema, /Te llamas "Orbi"/);
    assert.match(sistema, /Dirígete a la persona como "Jefa"/);
  });
});

describe('las mismas preferencias en otras formas de cuenta por WhatsApp', () => {
  test('una persona de una sola área (FullService): el saludo usa el apodo y el nombre del agente guardados desde la web', async () => {
    const FS = 'fs@campuslands.test';
    env.ponerUsuario(FS, { email: FS, nombre: 'Gabriela Pedraza', roles: ['fullservice'], celular: '573001110002' });
    await fn.orbitGuardarPreferencias(solicitud(FS, { area: 'orbit', nombreAgente: 'Orbi', apodo: 'Gabs', tono: '' }));
    await enviarPorWhatsApp(mensaje('hola', '573001110002'));
    assert.match(red.whatsapp[0].text.body, /Gabs/, red.whatsapp[0].text.body);
    assert.match(red.whatsapp[0].text.body, /Soy Orbi, el asistente de FullService/, red.whatsapp[0].text.body);
  });

  test('un CEO (todas las áreas): el saludo general usa el nombre guardado desde la web', async () => {
    const CEO = 'ceo@campuslands.test';
    env.ponerUsuario(CEO, { email: CEO, nombre: 'Carla Ruiz', roles: ['ceo'], celular: '573001110004' });
    await fn.orbitGuardarPreferencias(solicitud(CEO, { area: 'orbit', nombreAgente: 'Orbi', apodo: '', tono: '' }));
    await enviarPorWhatsApp(mensaje('hola', '573001110004'));
    assert.match(red.whatsapp[0].text.body, /Soy Orbi\./);
  });
});

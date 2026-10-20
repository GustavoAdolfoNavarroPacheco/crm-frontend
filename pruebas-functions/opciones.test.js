// Elegir entre varias coincidencias (opciones.js): la validación de lo que pide el modelo, la lista interactiva de WhatsApp, el texto para
// la web y el ciclo real con el modelo (la lista sale por WhatsApp y, en la web, dentro del texto). El webhook se prueba en index.test.js.
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const env = require('./_entorno');

const opciones = env.cargar('asistenteAreas/opciones.js');
const nucleo = env.cargar('asistenteAreas/nucleo.js');
const { areaPorId } = env.cargar('asistenteAreas/registro.js');

const FS = areaPorId('fullservice');
const PERM_FS = { email: 'fs@campuslands.test', nombre: 'Gabriela', roles: ['fullservice'], usuario: {} };

const EMPRESAS = [{ id: 'e1', titulo: 'Acme Norte', descripcion: 'NIT 900123456' }, { id: 'e2', titulo: 'Acme Sur' }];

/** DeepSeek simulado: devuelve, turno a turno, los mensajes que se le pasan. Guarda cada petición. */
function simularModelo(turnos) {
  const original = globalThis.fetch;
  const peticiones = [];
  let turno = 0;
  globalThis.fetch = async (url, init) => {
    if (!String(url).startsWith('https://api.deepseek.com')) return original(url, init);
    peticiones.push(JSON.parse(init.body));
    const message = turnos[Math.min(turno, turnos.length - 1)];
    turno += 1;
    return { ok: true, status: 200, json: async () => ({ choices: [{ message }] }) };
  };
  return { peticiones, restaurar: () => { globalThis.fetch = original; } };
}

const llamadaOpciones = (args) => ({ id: 'o1', type: 'function', function: { name: 'ofrecer_opciones', arguments: JSON.stringify(args) } });

describe('preparar: lo que pide el modelo se valida antes de mostrarlo', () => {
  test('dos opciones válidas arman la lista; la descripción es opcional', () => {
    const r = opciones.preparar({ pregunta: '¿Cuál empresa?', opciones: EMPRESAS });
    assert.deepEqual(r.lista.opciones[0], { id: 'e1', titulo: 'Acme Norte', descripcion: 'NIT 900123456' });
    assert.deepEqual(r.lista.opciones[1], { id: 'e2', titulo: 'Acme Sur' });
    assert.equal(r.lista.pregunta, '¿Cuál empresa?');
  });

  test('un título largo se corta a 24 caracteres, el límite de una fila de WhatsApp', () => {
    const r = opciones.preparar({ pregunta: '¿Cuál?', opciones: [{ id: 'a', titulo: 'Una empresa con un nombre muy largo para la fila' }, { id: 'b', titulo: 'B' }] });
    assert.ok(r.lista.opciones[0].titulo.length <= 24);
    assert.ok(r.lista.opciones[0].titulo.endsWith('…'));
  });

  test('con menos de 2 o más de 10 opciones no hay lista', () => {
    assert.match(opciones.preparar({ pregunta: '¿Cuál?', opciones: [{ id: 'a', titulo: 'A' }] }).error, /entre 2 y 10 opciones/);
    const once = Array.from({ length: 11 }, (_, i) => ({ id: `x${i}`, titulo: `Opción ${i}` }));
    assert.match(opciones.preparar({ pregunta: '¿Cuál?', opciones: once }).error, /entre 2 y 10 opciones/);
  });

  test('ids repetidos, opciones sin id o sin título, y una pregunta vacía se rechazan', () => {
    assert.match(opciones.preparar({ pregunta: '¿Cuál?', opciones: [{ id: 'a', titulo: 'A' }, { id: 'a', titulo: 'B' }] }).error, /repetidas/);
    assert.match(opciones.preparar({ pregunta: '¿Cuál?', opciones: [{ id: 'a', titulo: 'A' }, { id: 'b' }] }).error, /un id y un título/);
    assert.match(opciones.preparar({ opciones: EMPRESAS }).error, /Falta la pregunta/);
  });

  test('un id demasiado largo para la fila de WhatsApp se rechaza', () => {
    const r = opciones.preparar({ pregunta: '¿Cuál?', opciones: [{ id: 'x'.repeat(191), titulo: 'A' }, { id: 'b', titulo: 'B' }] });
    assert.match(r.error, /demasiado largo/);
  });
});

describe('lo que ve la persona', () => {
  test('en WhatsApp: una lista interactiva con una fila por opción, cuyo id lleva «opc:»', () => {
    const lista = opciones.listaWhatsApp(opciones.preparar({ pregunta: '¿Cuál empresa?', opciones: EMPRESAS }).lista);
    assert.equal(lista.type, 'list');
    assert.equal(lista.body.text, '¿Cuál empresa?');
    assert.ok(lista.action.button.length <= 20, 'el botón de la lista cabe en 20 caracteres');
    assert.ok(lista.action.sections[0].title.length <= 24);
    assert.deepEqual(lista.action.sections[0].rows[0], { id: 'opc:e1', title: 'Acme Norte', description: 'NIT 900123456' });
    assert.equal(lista.action.sections[0].rows[1].description, undefined);
  });

  test('en la web (y de respaldo): la pregunta y las opciones numeradas', () => {
    const texto = opciones.textoDeLista(opciones.preparar({ pregunta: '¿Cuál?', opciones: EMPRESAS }).lista);
    assert.equal(texto, '¿Cuál?\n1. Acme Norte (NIT 900123456)\n2. Acme Sur');
  });

  test('idDeFila reconoce solo las filas de opciones', () => {
    assert.equal(opciones.idDeFila('opc:e1'), 'e1');
    assert.equal(opciones.idDeFila('cand:c1'), null);
    assert.equal(opciones.idDeFila('opc:'), null);
    assert.equal(opciones.idDeFila(undefined), null);
  });

  test('la elección vuelve como mensaje de la persona, con el id exacto', () => {
    assert.equal(opciones.textoDeEleccion('Acme Norte', 'e1'), 'Elijo la opción «Acme Norte» (id: e1).');
  });
});

describe('el ciclo con el modelo: la lista sale por el canal que corresponde', () => {
  test('WhatsApp: la respuesta trae la lista aparte del texto, y el modelo recibió la herramienta', async () => {
    const red = simularModelo([
      { content: null, tool_calls: [llamadaOpciones({ pregunta: '¿Cuál empresa?', opciones: EMPRESAS })] },
      { content: 'Hay dos empresas que coinciden. Elige una en la lista.' },
    ]);
    try {
      const r = await nucleo.responderPregunta({ area: FS, permisos: PERM_FS, contexto: {}, historial: [], pregunta: 'Empresa Acme', apiKey: 'clave', prefs: {}, canal: 'whatsapp', vocabulario: null });
      assert.equal(r.texto, 'Hay dos empresas que coinciden. Elige una en la lista.');
      assert.equal(r.opciones.opciones.length, 2);
      assert.ok(red.peticiones[0].tools.some((h) => h.function.name === 'ofrecer_opciones'));
    } finally {
      red.restaurar();
    }
  });

  test('web: no hay lista interactiva; las opciones van en el texto', async () => {
    const red = simularModelo([
      { content: null, tool_calls: [llamadaOpciones({ pregunta: '¿Cuál empresa?', opciones: EMPRESAS })] },
      { content: 'Hay dos empresas que coinciden.' },
    ]);
    try {
      const r = await nucleo.responderPregunta({ area: FS, permisos: PERM_FS, contexto: {}, historial: [], pregunta: 'Empresa Acme', apiKey: 'clave', prefs: {}, canal: 'web', vocabulario: null });
      assert.equal(r.opciones, null);
      assert.match(r.texto, /Hay dos empresas que coinciden\.\n\n¿Cuál empresa\?\n1\. Acme Norte \(NIT 900123456\)\n2\. Acme Sur/);
    } finally {
      red.restaurar();
    }
  });

  test('si la herramienta recibe una lista inválida, el modelo lo sabe y no sale ninguna lista', async () => {
    const red = simularModelo([
      { content: null, tool_calls: [llamadaOpciones({ pregunta: '¿Cuál?', opciones: [{ id: 'e1', titulo: 'Solo una' }] })] },
      { content: 'Te busco otra forma de elegir.' },
    ]);
    try {
      const r = await nucleo.responderPregunta({ area: FS, permisos: PERM_FS, contexto: {}, historial: [], pregunta: 'Empresa Acme', apiKey: 'clave', prefs: {}, canal: 'whatsapp', vocabulario: null });
      assert.equal(r.opciones, null);
      const tool = red.peticiones[1].messages.find((m) => m.role === 'tool');
      assert.match(tool.content, /entre 2 y 10 opciones/);
    } finally {
      red.restaurar();
    }
  });
});

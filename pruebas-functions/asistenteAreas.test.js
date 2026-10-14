// Asistente por áreas (functions/asistenteAreas/): aislamiento entre áreas, alcance de los trainers, acceso por rol y
// concurrencia (varias áreas, varias personas y varios mensajes de la misma persona a la vez). DeepSeek está simulado.
const { test, describe, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const env = require('./_entorno');

const fn = env.cargar('index.js');
const { AREAS, areaPorId, tieneAcceso } = env.cargar('asistenteAreas/registro.js');
const { crearLector } = env.cargar('asistenteAreas/comun.js');
const { ejecutarHerramienta, resolverAcceso, idSesion } = env.cargar('asistenteAreas/nucleo.js');

const solicitud = (email, data) => ({ auth: email ? { token: { email } } : undefined, data });
// Cada persona de prueba tiene su propio número de WhatsApp registrado (sin él, Orbit no responde).
let consecutivoCelular = 0;
const usuario = (email, roles, extra = {}) => {
  consecutivoCelular += 1;
  env.poner('allowed_users', email.toLowerCase(), { email, nombre: 'Persona Prueba', roles, celular: `57300${String(1000000 + consecutivoCelular)}`, ...extra });
};
const enviar = (email, area, mensaje, mensajeId) => fn.asistenteAreaEnviarMensaje(solicitud(email, { area, mensaje, mensajeId }));
const mensajesDe = (sesion) => env.todos('chatbot_areas_mensajes').filter((m) => m.sesionId === sesion);

const FS = 'fs@campuslands.test';
const IA = 'ia@campuslands.test';
const HUBUX = 'hubux@campuslands.test';
const CEO = 'ceo@campuslands.test';
const TRAINER = 'jorge@campuslands.test';

function sembrarDatos() {
  env.poner('proyectos', 'p1', { nombre: 'Portal Acme', empresaId: 'e1', empresaNombre: 'Acme', estado: 'activo', etapaActual: 'DEVELOP', comercial: 'Ana', valorFinal: 5000000 });
  env.poner('facturas', 'f1', { numeroFactura: 'F-001', empresaNombre: 'Acme', valorTotal: 1000000, fecha: '2026-01-10', linea: 'Software', comercial: 'Ana' });
  env.poner('facturas', 'f2', { numeroFactura: 'F-002', empresaNombre: 'Acme', valorTotal: 500000, fecha: '2026-02-10', linea: 'Software', comercial: 'Ana' });
  env.poner('recaudos', 'r1', { numeroRecaudo: 'R-1', numeroFactura: 'F-001', empresaNombre: 'Acme', valor: 400000, fecha: '2026-02-01' });
  env.poner('empresas', 'e1', { nombre: 'Acme', razonSocial: 'Acme SAS', nit: '900', sector: 'Tecnología', ciudad: 'Bogotá' });

  env.poner('ia_academy_formaciones', 'fo1', { nombre: 'IA para gerentes', estado: 'Programada', trainer: 'Jorge Cristancho', dinero: 9000000, tipoOrganizacion: 'Empresa', empresa: 'Acme', plan: 'Premium' });
  env.poner('ia_academy_formaciones', 'fo2', { nombre: 'IA para ventas', estado: 'En curso', trainer: 'Laura Gómez', dinero: 4000000, tipoOrganizacion: 'Natural', plan: 'Básico' });
  env.poner('ia_academy_sesiones', 's1', { formacionId: 'fo1', nombre: 'Sesión 1', estado: 'Programada', fecha: '1 sept 2026', responsable: 'Jorge Cristancho' });
  env.poner('ia_academy_sesiones', 's2', { formacionId: 'fo2', nombre: 'Sesión de ventas', estado: 'Realizada', fecha: '2 sept 2026', responsable: 'Laura Gómez' });
  env.poner('ia_academy_estudiantes', 'e1', { nombre: 'Pedro Pérez', cedula: '1098765432', telefono: '3001234567', correo: 'pedro@privado.test', valorPago: 700000, estado: 'Inscrito', plan: 'Premium', formacionId: 'fo1', formacionNombre: 'IA para gerentes', empresa: 'Acme' });
  env.poner('ia_academy_estudiantes', 'e2', { nombre: 'Marta Ruiz', cedula: '1011', telefono: '3110000000', correo: 'marta@privado.test', estado: 'En formación', plan: 'Básico', formacionId: 'fo2', formacionNombre: 'IA para ventas' });
  env.poner('ia_academy_usuarios', 'u1', { nombre: 'Jorge Cristancho', correo: TRAINER, rol: 'Trainer' });

  env.poner('hubux_espacios', 'sp1', { nombre: 'Sala 1', tipo: 'Sala', capacidad: 10, ubicacion: 'Piso 2', activo: true });
  env.poner('hubux_espacios', 'sp2', { nombre: 'Sala 2', tipo: 'Sala', capacidad: 6, ubicacion: 'Piso 3', activo: true });
  env.poner('hubux_espacios', 'sp3', { nombre: 'Mesa 15', tipo: 'Mesa', capacidad: 4, ubicacion: 'Piso 1', activo: false });
  env.poner('hubux_agendamientos', 'a1', { espacioId: 'sp1', fecha: '2026-11-03', horaInicio: '09:00', horaFin: '11:00', estado: 'Confirmado', cliente: 'Acme' });
  env.poner('hubux_oportunidades', 'o1', { cliente: 'Cliente Hubux', etapa: 'Cotizado', valor: 2000000, tipoEspacio: 'Sala' });
}

/** DeepSeek simulado, enrutado por el área que dice el prompt del sistema. Primer turno: pide una herramienta (la que fije `herramientaPor`);
 * segundo turno: responde con un texto que incluye el resultado de la herramienta. Guarda cada petición para inspeccionarla. */
function simularDeepSeek({ herramientaPor = () => 'resumen_general', retrasoMs = 0 } = {}) {
  const red = { peticiones: [], fallar: false };
  const original = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    const body = JSON.parse(init.body);
    red.peticiones.push(body);
    if (red.fallar) return { ok: false, status: 500, text: async () => 'boom', json: async () => ({}) };
    const nombreArea = /área (.+?) del CRM/.exec(body.messages[0].content)[1];
    const ultimo = body.messages[body.messages.length - 1];
    const json = (message) => ({ ok: true, status: 200, json: async () => ({ choices: [{ message }] }) });
    if (ultimo.role === 'tool') return json({ content: `[${nombreArea}] ${ultimo.content}` });
    if (retrasoMs) await new Promise((resolver) => setTimeout(resolver, retrasoMs));
    const pregunta = ultimo.content;
    return json({ content: null, tool_calls: [{ id: 'c1', type: 'function', function: { name: herramientaPor(nombreArea, pregunta), arguments: '{}' } }] });
  };
  red.restaurar = () => { globalThis.fetch = original; };
  return red;
}

let red;
beforeEach(() => {
  env.limpiarTodo();
  sembrarDatos();
  usuario(FS, ['fullservice']);
  usuario(IA, ['ia-academy'], { nombre: 'Admin Academy', adminUsuariosIaAcademy: true });
  usuario(HUBUX, ['hubux']);
  usuario(CEO, ['ceo']);
  usuario(TRAINER, ['ia-academy'], { nombre: 'Jorge Cristancho' });
  red = simularDeepSeek();
});
afterEach(() => red.restaurar());

const FS_AREA = areaPorId('fullservice');
const IA_AREA = areaPorId('ia-academy');
const HUBUX_AREA = areaPorId('hubux');
const nombresHerramientas = (area) => area.herramientas.map((h) => h.function.name);

describe('registro y acceso', () => {
  test('hay tres áreas; un id desconocido (o heredado de Object) no es un área', () => {
    assert.deepEqual(Object.keys(AREAS).sort(), ['fullservice', 'hubux', 'ia-academy']);
    for (const id of ['tech-leap', '', undefined, null, 42, 'constructor', '__proto__', 'toString']) assert.equal(areaPorId(id), null, String(id));
  });

  test('cada rol entra a SU área; DEV/CEO/Coordinador entran a las tres; los demás roles, a ninguna', () => {
    assert.equal(tieneAcceso(FS_AREA, ['fullservice']), true);
    assert.equal(tieneAcceso(IA_AREA, ['fullservice']), false);
    assert.equal(tieneAcceso(HUBUX_AREA, ['fullservice']), false);
    assert.equal(tieneAcceso(HUBUX_AREA, ['hubux']), true);
    assert.equal(tieneAcceso(FS_AREA, ['hubux']), false);
    for (const rol of ['dev', 'ceo', 'coordinador-operaciones']) {
      for (const area of Object.values(AREAS)) assert.equal(tieneAcceso(area, [rol]), true, `${rol} en ${area.id}`);
    }
    for (const rol of ['tech-leap', 'formacion', 'area-ti', 'fullservice-desarrollo']) {
      for (const area of Object.values(AREAS)) assert.equal(tieneAcceso(area, [rol]), false, `${rol} en ${area.id}`);
    }
    assert.equal(tieneAcceso(FS_AREA, undefined), false);
  });

  test('resolverAcceso sale de allowed_users: sin documento, sin correo o sin rol no hay acceso', async () => {
    assert.ok(await resolverAcceso(FS_AREA, FS));
    assert.equal(await resolverAcceso(IA_AREA, FS), null);
    assert.equal(await resolverAcceso(FS_AREA, 'nadie@campuslands.test'), null);
    assert.equal(await resolverAcceso(FS_AREA, ''), null);
    env.poner('allowed_users', 'legado@campuslands.test', { email: 'legado@campuslands.test', role: 'hubux' });
    assert.ok(await resolverAcceso(HUBUX_AREA, 'legado@campuslands.test'), 'el campo antiguo `role` también cuenta');
  });
});

describe('aislamiento: cada área solo ve lo suyo', () => {
  test('cada área expone solo sus herramientas, y ninguna comparte una herramienta de datos con otra por nombre equivocado', () => {
    assert.ok(nombresHerramientas(FS_AREA).includes('buscar_facturas'));
    assert.ok(!nombresHerramientas(IA_AREA).includes('buscar_facturas'));
    assert.ok(!nombresHerramientas(HUBUX_AREA).includes('buscar_estudiantes'));
    assert.ok(nombresHerramientas(HUBUX_AREA).includes('consultar_disponibilidad'));
  });

  test('el lector de un área rechaza las colecciones de otra, sin importar quién lo pida', async () => {
    const leerFs = crearLector('fullservice', FS_AREA.colecciones, () => env.bd);
    const leerHubux = crearLector('hubux', HUBUX_AREA.colecciones, () => env.bd);
    assert.equal((await leerFs('proyectos')).length, 1);
    await assert.rejects(leerFs('hubux_espacios'), /no puede leer la colección hubux_espacios/);
    await assert.rejects(leerFs('ia_academy_estudiantes'), /no puede leer/);
    await assert.rejects(leerFs('allowed_users'), /no puede leer/);
    await assert.rejects(leerHubux('facturas'), /no puede leer/);
    await assert.rejects(leerHubux('tech_leap_candidatos'), /no puede leer/);
  });

  test('una herramienta de OTRA área se rechaza sin ejecutarse, aunque el modelo la pida', async () => {
    assert.deepEqual(await ejecutarHerramienta(HUBUX_AREA, 'buscar_facturas', {}, {}), { error: 'Herramienta desconocida: buscar_facturas' });
    assert.deepEqual(await ejecutarHerramienta(FS_AREA, 'buscar_estudiantes', {}, {}), { error: 'Herramienta desconocida: buscar_estudiantes' });
    assert.deepEqual(await ejecutarHerramienta(IA_AREA, 'consultar_disponibilidad', { fecha: '2026-11-03' }, {}), { error: 'Herramienta desconocida: consultar_disponibilidad' });
    assert.deepEqual(await ejecutarHerramienta(FS_AREA, 'proponer_accion', {}, {}), { error: 'Herramienta desconocida: proponer_accion' });
  });

  test('con datos de las tres áreas sembrados, lo que devuelve cada área no contiene nada de las otras', async () => {
    const todo = {
      fullservice: JSON.stringify([await ejecutarHerramienta(FS_AREA, 'resumen_general', {}, {}), await ejecutarHerramienta(FS_AREA, 'buscar_proyectos', {}, {}), await ejecutarHerramienta(FS_AREA, 'buscar_empresas', {}, {})]),
      'ia-academy': JSON.stringify([
        await ejecutarHerramienta(IA_AREA, 'resumen_general', {}, { restringido: false }),
        await ejecutarHerramienta(IA_AREA, 'buscar_formaciones', {}, { restringido: false }),
        await ejecutarHerramienta(IA_AREA, 'buscar_estudiantes', {}, { restringido: false }),
      ]),
      hubux: JSON.stringify([await ejecutarHerramienta(HUBUX_AREA, 'resumen_general', {}, {}), await ejecutarHerramienta(HUBUX_AREA, 'buscar_agendamientos', {}, {}), await ejecutarHerramienta(HUBUX_AREA, 'buscar_oportunidades', {}, {})]),
    };
    const marcas = { fullservice: ['Portal Acme', 'F-001'], 'ia-academy': ['IA para gerentes', 'Pedro Pérez'], hubux: ['Sala 1', 'Cliente Hubux'] };
    for (const [area, texto] of Object.entries(todo)) {
      for (const [otra, lista] of Object.entries(marcas)) {
        if (otra === area) continue;
        for (const marca of lista) assert.ok(!texto.includes(marca), `${area} no debe contener «${marca}» (de ${otra})`);
      }
    }
    assert.ok(todo.fullservice.includes('Portal Acme'));
    assert.ok(todo['ia-academy'].includes('IA para gerentes'));
    assert.ok(todo.hubux.includes('Cliente Hubux'));
  });
});

describe('FullService', () => {
  test('resumen_general: cifras exactas de proyectos, facturado y recaudado', async () => {
    const r = await ejecutarHerramienta(FS_AREA, 'resumen_general', {}, {});
    assert.equal(r.proyectos_total, 1);
    assert.equal(r.facturas_total, 2);
    assert.equal(r.valor_total_facturado, '$1.500.000');
    assert.equal(r.valor_total_recaudado, '$400.000');
    assert.equal(r.diferencia_facturado_menos_recaudado, '$1.100.000');
  });

  test('buscar_facturas filtra por empresa y fechas, y suma TODAS las encontradas', async () => {
    const r = await ejecutarHerramienta(FS_AREA, 'buscar_facturas', { empresa: 'acme', desde: '2026-02-01' }, {});
    assert.equal(r.total, 1);
    assert.equal(r.mostrados[0].numeroFactura, 'F-002');
    assert.equal(r.suma_valor_total_de_todos_los_resultados, '$500.000');
  });
});

describe('IA Academy: alcance dentro del área', () => {
  const admin = { restringido: false, trainerNombre: null };

  test('un administrador ve todas las formaciones y su valor; un trainer solo las suyas y sin valor', async () => {
    const todas = await ejecutarHerramienta(IA_AREA, 'buscar_formaciones', {}, admin);
    assert.equal(todas.total, 2);
    assert.equal(todas.mostrados[0].valor, '$9.000.000');

    const suyas = await ejecutarHerramienta(IA_AREA, 'buscar_formaciones', {}, { restringido: true, trainerNombre: 'Jorge Cristancho' });
    assert.equal(suyas.total, 1);
    assert.equal(suyas.mostrados[0].nombre, 'IA para gerentes');
    assert.ok(!('valor' in suyas.mostrados[0]), 'el trainer no ve el valor económico');
    assert.match(suyas.alcance, /solo ves las formaciones donde eres el trainer/i);
  });

  test('un trainer solo ve las sesiones y los estudiantes de SUS formaciones, y el resumen cuenta solo lo suyo', async () => {
    const contexto = { restringido: true, trainerNombre: 'Jorge Cristancho' };
    const sesiones = await ejecutarHerramienta(IA_AREA, 'buscar_sesiones', {}, contexto);
    assert.deepEqual(sesiones.mostrados.map((s) => s.nombre), ['Sesión 1']);
    const estudiantes = await ejecutarHerramienta(IA_AREA, 'buscar_estudiantes', {}, contexto);
    assert.deepEqual(estudiantes.mostrados.map((e) => e.nombre), ['Pedro Pérez']);
    const resumen = await ejecutarHerramienta(IA_AREA, 'resumen_general', {}, contexto);
    assert.equal(resumen.formaciones_total, 1);
    assert.equal(resumen.sesiones_total, 1);
    assert.equal(resumen.estudiantes_total, 1);
  });

  test('un trainer sin nombre conocido no ve nada (lo seguro)', async () => {
    const contexto = { restringido: true, trainerNombre: null };
    assert.equal((await ejecutarHerramienta(IA_AREA, 'buscar_formaciones', {}, contexto)).total, 0);
    assert.equal((await ejecutarHerramienta(IA_AREA, 'buscar_estudiantes', {}, contexto)).total, 0);
  });

  test('los datos personales de los estudiantes NUNCA llegan al modelo, ni para un administrador', async () => {
    const r = JSON.stringify(await ejecutarHerramienta(IA_AREA, 'buscar_estudiantes', {}, admin));
    for (const privado of ['1098765432', '3001234567', 'pedro@privado.test', '700000', 'cedula', 'telefono', 'correo']) {
      assert.ok(!r.includes(privado), `no debe aparecer «${privado}»`);
    }
    assert.ok(r.includes('Pedro Pérez'));
  });
});

describe('Hubux', () => {
  test('consultar_disponibilidad: ocupado, libre y los espacios inactivos nunca cuentan como libres', async () => {
    const r = await ejecutarHerramienta(HUBUX_AREA, 'consultar_disponibilidad', { fecha: '2026-11-03', hora_inicio: '10:00', hora_fin: '12:00' }, {});
    assert.deepEqual(r.espacios_libres.map((e) => e.espacio), ['Sala 2']);
    assert.deepEqual(r.espacios_ocupados.map((e) => e.espacio), ['Sala 1']);
    const sinChoque = await ejecutarHerramienta(HUBUX_AREA, 'consultar_disponibilidad', { fecha: '2026-11-03', hora_inicio: '11:00', hora_fin: '12:00' }, {});
    assert.deepEqual(sinChoque.espacios_libres.map((e) => e.espacio).sort(), ['Sala 1', 'Sala 2'], 'una franja que empieza cuando otra termina no se traslapa');
    assert.deepEqual(await ejecutarHerramienta(HUBUX_AREA, 'consultar_disponibilidad', { fecha: 'mañana' }, {}), { error: 'Indica la fecha en formato YYYY-MM-DD.' });
  });

  test('buscar_agendamientos resuelve el nombre del espacio; buscar_oportunidades suma el valor de todas', async () => {
    const a = await ejecutarHerramienta(HUBUX_AREA, 'buscar_agendamientos', { espacio: 'sala 1' }, {});
    assert.equal(a.mostrados[0].espacio, 'Sala 1');
    const o = await ejecutarHerramienta(HUBUX_AREA, 'buscar_oportunidades', {}, {});
    assert.equal(o.suma_valor_de_todos_los_resultados, '$2.000.000');
  });
});

describe('asistenteAreaEnviarMensaje: autenticación y validación', () => {
  const caso = (titulo, correo, data, codigo) => test(titulo, async () => {
    await assert.rejects(fn.asistenteAreaEnviarMensaje(solicitud(correo, data)), (err) => { assert.equal(err.code, codigo); return true; });
    assert.equal(red.peticiones.length, 0, 'no se consulta al modelo');
    assert.equal(env.todos('chatbot_areas_mensajes').length, 0, 'no se guarda nada');
  });
  caso('sin sesión iniciada', undefined, { area: 'hubux', mensaje: 'hola', mensajeId: 'msg-00000001' }, 'unauthenticated');
  caso('un área inventada', HUBUX, { area: 'contabilidad', mensaje: 'hola', mensajeId: 'msg-00000001' }, 'invalid-argument');
  caso('sin indicar el área', HUBUX, { mensaje: 'hola', mensajeId: 'msg-00000001' }, 'invalid-argument');
  caso('una persona de Hubux pidiendo el área FullService', HUBUX, { area: 'fullservice', mensaje: '¿Cuánto facturamos?', mensajeId: 'msg-00000001' }, 'permission-denied');
  caso('una persona de FullService pidiendo IA Academy', FS, { area: 'ia-academy', mensaje: 'estudiantes', mensajeId: 'msg-00000001' }, 'permission-denied');
  caso('un correo que no está en allowed_users', 'intruso@campuslands.test', { area: 'hubux', mensaje: 'hola', mensajeId: 'msg-00000001' }, 'permission-denied');
  caso('un mensaje vacío', HUBUX, { area: 'hubux', mensaje: '   ', mensajeId: 'msg-00000001' }, 'invalid-argument');
  caso('un mensaje demasiado largo', HUBUX, { area: 'hubux', mensaje: 'a'.repeat(1001), mensajeId: 'msg-00000001' }, 'invalid-argument');
  caso('un id de mensaje con caracteres no permitidos', HUBUX, { area: 'hubux', mensaje: 'hola', mensajeId: '../otro/doc' }, 'invalid-argument');
  caso('un id de mensaje demasiado corto', HUBUX, { area: 'hubux', mensaje: 'hola', mensajeId: 'abc' }, 'invalid-argument');
});

describe('asistenteAreaEnviarMensaje: respuesta y aislamiento', () => {
  test('flujo completo: guarda pregunta y respuesta en la sesión del área, y el modelo solo recibe las herramientas de esa área', async () => {
    const { respuesta, repetido } = await enviar(HUBUX, 'hubux', '¿Cómo vamos?', 'msg-hubux-001');
    assert.equal(repetido, false);
    assert.match(respuesta, /^\[Hubux\] /);
    const guardados = mensajesDe(idSesion('hubux', HUBUX));
    assert.deepEqual(guardados.map((m) => m.rol).sort(), ['asistente', 'usuario']);
    assert.ok(guardados.every((m) => m.area === 'hubux' && m.usuarioEmail === HUBUX && m.canal === 'web'));
    assert.equal(env.todos('chatbot_areas_bloqueos').length, 0, 'el bloqueo se libera al terminar');
    for (const peticion of red.peticiones) {
      assert.deepEqual(peticion.tools.map((t) => t.function.name), nombresHerramientas(HUBUX_AREA));
      assert.match(peticion.messages[0].content, /área Hubux/);
    }
    assert.ok(!respuesta.includes('Portal Acme') && !respuesta.includes('IA para gerentes'));
  });

  test('DOS ÁREAS A LA VEZ con la misma persona: conversaciones, herramientas y datos separados', async () => {
    red.restaurar();
    red = simularDeepSeek({ retrasoMs: 30 });
    const [a, b, c] = await Promise.all([
      enviar(CEO, 'fullservice', 'dame el resumen', 'msg-ceo-fs-01'),
      enviar(CEO, 'ia-academy', 'dame el resumen', 'msg-ceo-ia-01'),
      enviar(CEO, 'hubux', 'dame el resumen', 'msg-ceo-hu-01'),
    ]);
    assert.match(a.respuesta, /^\[FullService\] /);
    assert.match(b.respuesta, /^\[IA Academy\] /);
    assert.match(c.respuesta, /^\[Hubux\] /);
    assert.ok(a.respuesta.includes('facturas_total') && !a.respuesta.includes('formaciones_total') && !a.respuesta.includes('espacios_activos'));
    assert.ok(b.respuesta.includes('formaciones_total') && !b.respuesta.includes('facturas_total') && !b.respuesta.includes('espacios_activos'));
    assert.ok(c.respuesta.includes('espacios_activos') && !c.respuesta.includes('facturas_total') && !c.respuesta.includes('formaciones_total'));
    for (const area of ['fullservice', 'ia-academy', 'hubux']) {
      const guardados = mensajesDe(idSesion(area, CEO));
      assert.equal(guardados.length, 2, area);
      assert.ok(guardados.every((m) => m.area === area), `ningún mensaje de otra área en ${area}`);
    }
    // El historial de un área no viaja al modelo de otra: la 2.ª pregunta de FullService no ve lo de las otras áreas.
    await enviar(CEO, 'fullservice', 'otra pregunta', 'msg-ceo-fs-02');
    const ultima = red.peticiones.filter((p) => /área FullService/.test(p.messages[0].content)).pop();
    const texto = JSON.stringify(ultima.messages);
    assert.ok(!texto.includes('formaciones_total') && !texto.includes('espacios_activos'));
  });

  test('DOS PERSONAS DEL MISMO ÁREA a la vez: ambas responden, cada una en su propia conversación', async () => {
    usuario('otra@campuslands.test', ['hubux'], { nombre: 'Otra Persona' });
    red.restaurar();
    red = simularDeepSeek({ retrasoMs: 30 });
    const [a, b] = await Promise.all([
      enviar(HUBUX, 'hubux', 'pregunta uno', 'msg-uno-0001'),
      enviar('otra@campuslands.test', 'hubux', 'pregunta dos', 'msg-dos-0001'),
    ]);
    assert.ok(a.respuesta && b.respuesta);
    assert.equal(mensajesDe(idSesion('hubux', HUBUX)).length, 2);
    assert.equal(mensajesDe(idSesion('hubux', 'otra@campuslands.test')).length, 2);
    assert.equal(mensajesDe(idSesion('hubux', HUBUX)).filter((m) => m.texto === 'pregunta dos').length, 0);
  });

  test('DOS MENSAJES SEGUIDOS de la misma persona y área: el segundo espera (no se cruzan), y al terminar el primero se puede seguir', async () => {
    red.restaurar();
    red = simularDeepSeek({ retrasoMs: 60 });
    const primero = enviar(HUBUX, 'hubux', 'primera', 'msg-seg-0001');
    await new Promise((resolver) => setTimeout(resolver, 10));
    await assert.rejects(enviar(HUBUX, 'hubux', 'segunda', 'msg-seg-0002'), (err) => {
      assert.equal(err.code, 'resource-exhausted');
      assert.match(err.message, /Espera un momento/);
      return true;
    });
    await primero;
    assert.equal(mensajesDe(idSesion('hubux', HUBUX)).length, 2, 'la segunda no dejó nada guardado');
    const tercero = await enviar(HUBUX, 'hubux', 'tercera', 'msg-seg-0003');
    assert.ok(tercero.respuesta);
    // Orden: pregunta, respuesta, pregunta, respuesta — nunca cruzadas.
    const orden = mensajesDe(idSesion('hubux', HUBUX)).sort((x, y) => x.createdAt.toMillis() - y.createdAt.toMillis()).map((m) => `${m.rol}:${m.texto.startsWith('[') ? 'r' : m.texto}`);
    assert.deepEqual(orden.map((o) => o.split(':')[0]), ['usuario', 'asistente', 'usuario', 'asistente']);
  });

  test('IDEMPOTENCIA: el mismo mensaje enviado dos veces devuelve la respuesta ya guardada y no vuelve a consultar al modelo', async () => {
    const primera = await enviar(HUBUX, 'hubux', '¿Cómo vamos?', 'msg-idem-001');
    const llamadas = red.peticiones.length;
    const segunda = await enviar(HUBUX, 'hubux', '¿Cómo vamos?', 'msg-idem-001');
    assert.equal(segunda.repetido, true);
    assert.equal(segunda.respuesta, primera.respuesta);
    assert.equal(red.peticiones.length, llamadas);
    assert.equal(mensajesDe(idSesion('hubux', HUBUX)).length, 2, 'no se duplican los mensajes');
  });

  test('el mismo id de mensaje en OTRA persona u otra área es un mensaje distinto, no un reintento', async () => {
    await enviar(HUBUX, 'hubux', 'uno', 'msg-comun-01');
    const deCeo = await enviar(CEO, 'hubux', 'uno', 'msg-comun-01');
    assert.equal(deCeo.repetido, false);
    const enOtraArea = await enviar(CEO, 'fullservice', 'uno', 'msg-comun-01');
    assert.equal(enOtraArea.repetido, false);
  });

  test('BLOQUEOS: uno vigente rechaza; uno vencido (la función murió sin liberarlo) se toma y se libera', async () => {
    const sesion = idSesion('hubux', HUBUX);
    env.poner('chatbot_areas_bloqueos', sesion, { token: 'ajeno', tomadoEn: Date.now(), venceEn: Date.now() + 60_000 });
    await assert.rejects(enviar(HUBUX, 'hubux', 'hola', 'msg-blq-0001'), (err) => err.code === 'resource-exhausted');
    assert.equal(env.leer('chatbot_areas_bloqueos', sesion).token, 'ajeno', 'no se toca el bloqueo ajeno');

    env.poner('chatbot_areas_bloqueos', sesion, { token: 'ajeno', tomadoEn: Date.now() - 400_000, venceEn: Date.now() - 1000 });
    const r = await enviar(HUBUX, 'hubux', 'hola', 'msg-blq-0002');
    assert.ok(r.respuesta);
    assert.equal(env.leer('chatbot_areas_bloqueos', sesion), undefined, 'queda liberado');
  });

  test('si DeepSeek falla, se guarda una disculpa, no se pierde la pregunta y el bloqueo se libera', async () => {
    red.fallar = true;
    const r = await enviar(FS, 'fullservice', '¿Cuántos proyectos hay?', 'msg-err-0001');
    assert.match(r.respuesta, /Tuve un problema/);
    const guardados = mensajesDe(idSesion('fullservice', FS));
    assert.deepEqual(guardados.map((m) => m.rol).sort(), ['asistente', 'usuario']);
    assert.equal(env.todos('chatbot_areas_bloqueos').length, 0);
    red.fallar = false;
    assert.match((await enviar(FS, 'fullservice', 'otra vez', 'msg-err-0002')).respuesta, /^\[FullService\] /);
  });

  test('PLAZO TOTAL: si el modelo tarda demasiado, no se hace otra llamada, se avisa y la conversación queda libre', async () => {
    let adelanto = 0;
    const real = Date.now;
    Date.now = () => real() + adelanto;
    try {
      const original = globalThis.fetch;
      globalThis.fetch = async (url, init) => {
        const respuesta = await original(url, init);
        // Tras la primera respuesta (la que pide la herramienta) pasan 101 s: ya no queda plazo para otra llamada.
        adelanto = 101_000;
        return respuesta;
      };
      const r = await enviar(HUBUX, 'hubux', '¿Cómo vamos?', 'msg-plazo-01');
      assert.match(r.respuesta, /Tardé demasiado/);
      assert.equal(red.peticiones.length, 1, 'no hubo una segunda llamada al modelo');
      assert.equal(mensajesDe(idSesion('hubux', HUBUX)).length, 2, 'pregunta y aviso guardados');
      assert.equal(env.todos('chatbot_areas_bloqueos').length, 0);
    } finally {
      Date.now = real;
    }
  });

  test('un saludo se responde sin consultar al modelo', async () => {
    const r = await enviar(HUBUX, 'hubux', 'Hola', 'msg-hola-001');
    assert.match(r.respuesta, /Soy Orbit Hubux, el asistente de Hubux/);
    assert.equal(red.peticiones.length, 0);
  });

  test('si el modelo pide una herramienta de otra área, recibe el error y no obtiene ningún dato', async () => {
    red.restaurar();
    red = simularDeepSeek({ herramientaPor: () => 'buscar_facturas' });
    const r = await enviar(HUBUX, 'hubux', 'dame las facturas', 'msg-cruz-001');
    assert.match(r.respuesta, /Herramienta desconocida: buscar_facturas/);
    assert.ok(!r.respuesta.includes('F-001'));
  });

  test('el contexto IA Academy restringe al trainer de verdad (extremo a extremo)', async () => {
    red.restaurar();
    red = simularDeepSeek({ herramientaPor: () => 'buscar_formaciones' });
    const r = await enviar(TRAINER, 'ia-academy', 'mis formaciones', 'msg-trn-0001');
    assert.ok(r.respuesta.includes('IA para gerentes'));
    assert.ok(!r.respuesta.includes('IA para ventas'));
    const admin = await enviar(IA, 'ia-academy', 'todas', 'msg-adm-0001');
    assert.ok(admin.respuesta.includes('IA para ventas'));
  });
});

describe('asistenteAreaBorrarConversacion', () => {
  const borrar = (email, area) => fn.asistenteAreaBorrarConversacion(solicitud(email, { area }));

  test('borra SOLO la conversación de esa persona en esa área', async () => {
    await enviar(CEO, 'hubux', 'a', 'msg-bor-0001');
    await enviar(CEO, 'fullservice', 'b', 'msg-bor-0002');
    await enviar(HUBUX, 'hubux', 'c', 'msg-bor-0003');
    const { eliminados } = await borrar(CEO, 'hubux');
    assert.equal(eliminados, 2);
    assert.equal(mensajesDe(idSesion('hubux', CEO)).length, 0);
    assert.equal(mensajesDe(idSesion('fullservice', CEO)).length, 2, 'la de otra área sigue');
    assert.equal(mensajesDe(idSesion('hubux', HUBUX)).length, 2, 'la de otra persona sigue');
    assert.equal(env.todos('chatbot_areas_bloqueos').length, 0);
  });

  test('exige sesión, un área válida y acceso a ella; y no borra mientras hay una respuesta en curso', async () => {
    await assert.rejects(borrar(undefined, 'hubux'), (err) => err.code === 'unauthenticated');
    await assert.rejects(borrar(HUBUX, 'nada'), (err) => err.code === 'invalid-argument');
    await assert.rejects(borrar(HUBUX, 'fullservice'), (err) => err.code === 'permission-denied');
    env.poner('chatbot_areas_bloqueos', idSesion('hubux', HUBUX), { token: 'ajeno', tomadoEn: Date.now(), venceEn: Date.now() + 60_000 });
    await assert.rejects(borrar(HUBUX, 'hubux'), (err) => err.code === 'resource-exhausted');
  });
});

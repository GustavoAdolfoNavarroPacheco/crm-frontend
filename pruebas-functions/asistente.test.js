// Asistente de Tech Leap (functions/techLeapAssistant.js): herramientas de consulta (con la redacción
// de valores comerciales según la función) y el bucle de conversación con DeepSeek (simulado).
const { test, describe, beforeEach, afterEach, mock } = require('node:test');
const assert = require('node:assert/strict');
const env = require('./_entorno');

const { responderPregunta, ejecutarHerramienta, esSaludo, obtenerFichaCandidato } = env.cargar('techLeapAssistant.js');

const persona = (funcion, extra = {}) => ({ email: `${funcion || 'sin'}@campuslands.test`.toLowerCase(), nombre: 'Persona Prueba', roles: ['tech-leap'], funcion, sesionPrivada: true, ...extra });
const COMERCIAL = persona('Comercial');
const OPERATIVO = persona('Operativo');
const FINANCIERA = persona('Financiera');
const LIDER = persona('Líderes');

const REDACTADO = '••• (sin permiso para ver este valor)';
const esMonto = (v, digitos) => new RegExp(`^\\$${digitos.replace(/(\d)(?=(\d{3})+$)/g, '$1[.,]?')}$`).test(v);

beforeEach(() => {
  env.limpiarTodo();
  mock.method(console, 'log', () => {});
});
afterEach(() => mock.restoreAll());

describe('herramientas de consulta', () => {
  test('una herramienta desconocida devuelve error; no_requiere_datos responde ok', async () => {
    assert.deepEqual(await ejecutarHerramienta('borrar_todo', {}, LIDER), { error: 'Herramienta desconocida: borrar_todo' });
    assert.deepEqual(await ejecutarHerramienta('no_requiere_datos', {}, LIDER), { ok: true });
  });

  test('resumen_general cuenta TODOS los registros, no una muestra', async () => {
    ['Identificada', 'En gestión', 'Ganada'].forEach((etapa, i) => env.poner('tech_leap_oportunidades', `o${i}`, { etapa, modalidad: 'Staffing' }));
    env.poner('tech_leap_vacantes', 'va1', { estado: 'Abierta' });
    env.poner('tech_leap_vacantes', 'va2', { estado: 'Cubierta' });
    env.sembrarCandidato('c1', {});
    env.sembrarCandidato('c2', {});
    env.poner('tech_leap_tareas', 't1', { estado: 'Pendiente', fechaVencimiento: '2000-01-01' });
    env.poner('tech_leap_tareas', 't2', { estado: 'Pendiente', fechaVencimiento: '2999-01-01' });
    env.poner('tech_leap_tareas', 't3', { estado: 'Completada', fechaVencimiento: '2000-01-01' });
    env.poner('tech_leap_tareas', 't4', { estado: 'Pausada', fechaVencimiento: '2000-01-01' });

    const r = await ejecutarHerramienta('resumen_general', {}, COMERCIAL);

    assert.equal(r.oportunidades_total, 3);
    assert.equal(r.oportunidades_activas, 2); // Ganada no es activa
    assert.deepEqual(r.oportunidades_por_etapa, { Identificada: 1, 'En gestión': 1, Ganada: 1 });
    assert.equal(r.vacantes_activas, 1);
    assert.equal(r.candidatos_total, 2);
    assert.equal(r.tareas_pendientes, 2);
    assert.equal(r.tareas_vencidas, 1); // ni la completada ni la pausada cuentan como vencidas
    assert.equal(r.tareas_por_estado.Pausada, 1);
  });

  test('los valores de oportunidades se redactan para quien no tiene permiso (Admin SDK ignora las reglas)', async () => {
    env.poner('tech_leap_oportunidades', 'o1', { nombre: 'Op', empresaNombre: 'Acme', etapa: 'Identificada' });
    env.poner('tech_leap_oportunidades_valores', 'o1', { valorEstimado: 1500000 });
    const visto = async (p) => (await ejecutarHerramienta('buscar_oportunidades', {}, p)).mostrados[0].valorEstimado;
    assert.equal(await visto(OPERATIVO), REDACTADO);
    assert.equal(await visto(FINANCIERA), REDACTADO);
    assert.equal(await visto(persona(undefined)), REDACTADO);
    for (const p of [COMERCIAL, LIDER, { ...persona(undefined), roles: ['ceo'] }]) {
      assert.ok(esMonto(await visto(p), '1500000'), `monto visible para ${p.funcion || p.roles}`);
    }
  });

  describe('empresas_potenciales: qué empresas tienen más potencial en un mes', () => {
    const MES = '2030-05';
    const op = (id, empresaNombre, etapa, fechaEstimadaCierre, extra = {}) => env.poner('tech_leap_oportunidades', id, { nombre: `Op ${id}`, empresaNombre, etapa, modalidad: 'Staffing', responsable: 'ana@campuslands.test', fechaEstimadaCierre, ...extra });
    const sembrar = () => {
      op('o1', 'Acme', 'En negociación', '2030-05-20');          // avanzada y cierra en el mes: la mejor
      op('o2', 'Globex', 'En entrevistas', '2030-05-10');         // avanzada y cierra en el mes
      op('o3', 'Initech', 'En negociación', '2030-09-01');        // muy avanzada, pero cierra otro mes
      op('o4', 'Umbrella', 'Identificada', '2030-05-05');         // inicial, aunque cierra en el mes
      op('o5', 'Hooli', 'Ganada', '2030-05-15');                  // ya cerrada: no cuenta
      op('o6', 'Pied Piper', 'Perdida', '2030-05-15');            // perdida: no cuenta
      op('o7', 'Soylent', 'Pausada', '2030-05-15');               // pausada: no cuenta
      env.poner('tech_leap_oportunidades_valores', 'o1', { valorEstimado: 5000000 });
      env.poner('tech_leap_oportunidades_valores', 'o2', { valorEstimado: 90000000 });
      env.poner('tech_leap_oportunidades_valores', 'o3', { valorEstimado: 70000000 });
    };
    const ranking = async (args = {}, p = LIDER) => ejecutarHerramienta('empresas_potenciales', { mes: MES, ...args }, p);

    test('ordena por etapa y cierre en el mes; ignora las ganadas, perdidas y pausadas; explica el criterio', async () => {
      sembrar();
      const r = await ranking();
      assert.deepEqual(r.mostradas.map((e) => e.empresa), ['Acme', 'Globex', 'Umbrella', 'Initech']);
      assert.deepEqual(r.mostradas.map((e) => e.posicion), [1, 2, 3, 4]);
      assert.equal(r.mes, MES);
      assert.equal(r.total_empresas_con_oportunidades_activas, 4);
      assert.equal(r.total_que_cierran_en_el_mes, 3);
      assert.match(r.criterio, /etapa/);
      assert.match(r.criterio, /no una predicción/);
      assert.match(r.mostradas[0].motivo, /En negociación.*cierre estimado en el mes \(2030-05-20\)/);
      assert.match(r.mostradas[3].motivo, /cierre estimado 2030-09-01/);
    });

    test('una empresa con varias oportunidades activas suma un poco más, sin pasar a una con una oportunidad mucho más avanzada', async () => {
      op('a', 'Muchas', 'Identificada', '2030-05-01');
      op('b', 'Muchas', 'Identificada', '2030-05-02');
      op('c', 'Muchas', 'Requerimiento levantado', '2030-05-03');
      op('d', 'Una sola', 'En negociación', '2030-05-04');
      const r = await ranking();
      assert.deepEqual(r.mostradas.map((e) => e.empresa), ['Una sola', 'Muchas']);
      assert.equal(r.mostradas[1].oportunidades_activas, 3);
      assert.equal(r.mostradas[1].puntaje, (2 + 6) + 0.5 * 2);
    });

    test('con permiso de valores desempata por valor y lo muestra; sin permiso no hay valores en ningún campo', async () => {
      op('x', 'Alfa', 'En gestión', '2030-05-01');
      op('y', 'Beta', 'En gestión', '2030-05-02');
      env.poner('tech_leap_oportunidades_valores', 'x', { valorEstimado: 1000000 });
      env.poner('tech_leap_oportunidades_valores', 'y', { valorEstimado: 8000000 });
      const conValores = await ranking({}, COMERCIAL);
      assert.deepEqual(conValores.mostradas.map((e) => e.empresa), ['Beta', 'Alfa']);
      assert.ok(esMonto(conValores.mostradas[0].valorEstimadoTotal, '8000000'));
      assert.ok(esMonto(conValores.mostradas[0].oportunidades[0].valorEstimado, '8000000'));

      for (const p of [OPERATIVO, FINANCIERA, persona(undefined)]) {
        const sinValores = await ranking({}, p);
        assert.deepEqual(sinValores.mostradas.map((e) => e.empresa), ['Alfa', 'Beta'], 'sin valor empata por nombre');
        const texto = JSON.stringify(sinValores);
        assert.doesNotMatch(texto, /1[.,]?000[.,]?000|8[.,]?000[.,]?000|valorEstimado/);
        assert.match(sinValores.criterio, /no ve valores comerciales/);
      }
    });

    test('el límite por defecto es 5 y el máximo 10; un mes inválido se explica', async () => {
      for (let i = 0; i < 12; i += 1) op(`m${i}`, `Empresa ${String(i).padStart(2, '0')}`, 'En gestión', '2030-05-01');
      assert.equal((await ranking()).mostradas.length, 5);
      assert.equal((await ranking({ limite: '3' })).mostradas.length, 3);
      assert.equal((await ranking({ limite: '50' })).mostradas.length, 10);
      assert.equal((await ranking({ limite: 'x' })).mostradas.length, 5);
      assert.equal((await ranking()).total_empresas_con_oportunidades_activas, 12);
      assert.match((await ranking({ mes: 'noviembre' })).error, /AAAA-MM/);
      assert.match((await ranking({ mes: '2030-13' })).error, /AAAA-MM/);
    });

    test('filtra por modalidad y responsable; sin mes usa el actual', async () => {
      op('p', 'Con Ana', 'En gestión', '2030-05-01', { responsable: 'ana@campuslands.test', modalidad: 'Staffing' });
      op('q', 'Con Luis', 'En negociación', '2030-05-01', { responsable: 'luis@campuslands.test', modalidad: 'Talent Pool' });
      assert.deepEqual((await ranking({ responsable: 'ana@' })).mostradas.map((e) => e.empresa), ['Con Ana']);
      assert.deepEqual((await ranking({ modalidad: 'talent' })).mostradas.map((e) => e.empresa), ['Con Luis']);
      const actual = await ejecutarHerramienta('empresas_potenciales', {}, LIDER);
      assert.match(actual.mes, /^\d{4}-\d{2}$/);
    });

    test('si ninguna cierra en el mes lo avisa y ordena solo por etapa; sin oportunidades activas, también', async () => {
      op('s', 'Lejana', 'En negociación', '2031-01-01');
      op('t', 'Inicial', 'Identificada', '2031-01-01');
      const r = await ranking();
      assert.deepEqual(r.mostradas.map((e) => e.empresa), ['Lejana', 'Inicial']);
      assert.match(r.aviso, /Ninguna empresa tiene una oportunidad activa con cierre estimado en 2030-05/);
      env.limpiarTodo();
      op('g', 'Cerrada', 'Ganada', '2030-05-01');
      const vacio = await ranking();
      assert.deepEqual(vacio.mostradas, []);
      assert.match(vacio.aviso, /No hay oportunidades activas/);
    });

    test('una oportunidad con fecha ya pasada se marca atrasada; sin fecha no rompe', async () => {
      op('u', 'Atrasada', 'En gestión', '2020-01-15');
      op('v', 'Sin fecha', 'En gestión', undefined);
      const r = await ranking();
      const atrasada = r.mostradas.find((e) => e.empresa === 'Atrasada').oportunidades[0];
      assert.equal(atrasada.atrasada, true);
      assert.equal(r.mostradas.find((e) => e.empresa === 'Sin fecha').oportunidades[0].fechaEstimadaCierre, null);
    });
  });

  test('los valores de vinculación viven en su documento de valores: solo Staffing y solo con permiso (Financiera sí, Operativo no)', async () => {
    env.poner('tech_leap_vinculaciones', 'v1', { candidatoNombre: 'Ana', empresaNombre: 'Acme', modalidad: 'Staffing' });
    env.poner('tech_leap_vinculaciones_valores', 'v1', { valorAcordado: 8500000, periodicidadFacturacion: 'Mensual', fechaInicioFacturacion: '2026-10-01' });
    env.poner('tech_leap_vinculaciones', 'v2', { candidatoNombre: 'Luis', empresaNombre: 'Acme', modalidad: 'Aprendiz SENA' });
    env.poner('tech_leap_vinculaciones_valores', 'v2', { valorAcordado: 99 });
    const fila = async (p, nombre) => (await ejecutarHerramienta('buscar_vinculaciones', {}, p)).mostrados.find((v) => v.candidato === nombre);
    const enOperativo = await fila(OPERATIVO, 'Ana');
    assert.equal(enOperativo.valorAcordado, REDACTADO);
    assert.equal(enOperativo.periodicidadFacturacion, REDACTADO);
    assert.equal(enOperativo.fechaInicioFacturacion, REDACTADO, 'la fecha de inicio también es sensible');
    assert.ok(esMonto((await fila(FINANCIERA, 'Ana')).valorAcordado, '8500000'));
    assert.equal((await fila(FINANCIERA, 'Ana')).fechaInicioFacturacion, '2026-10-01');
    assert.equal((await fila(FINANCIERA, 'Luis')).valorAcordado, null);
    assert.equal((await fila(FINANCIERA, 'Luis')).fechaInicioFacturacion, null);
  });

  test('sin documento de valores, la vinculación conserva lo que tenga en el principal (datos anteriores a la separación)', async () => {
    env.poner('tech_leap_vinculaciones', 'v3', { candidatoNombre: 'Eva', empresaNombre: 'Acme', modalidad: 'Staffing', valorAcordado: 7000000 });
    const eva = (await ejecutarHerramienta('buscar_vinculaciones', {}, FINANCIERA)).mostrados.find((v) => v.candidato === 'Eva');
    assert.ok(esMonto(eva.valorAcordado, '7000000'));
  });

  test('las búsquedas ignoran tildes y mayúsculas', async () => {
    env.poner('empresas', 'e1', { nombre: 'Educación Total', sector: 'Formación' });
    env.poner('empresas', 'e2', { nombre: 'Banco', sector: 'Finanzas' });
    const r = await ejecutarHerramienta('buscar_empresas', { texto: 'EDUCACION' }, COMERCIAL);
    assert.deepEqual(r.mostrados.map((e) => e.nombre), ['Educación Total']);
    assert.equal((await ejecutarHerramienta('buscar_empresas', { texto: 'formacion' }, COMERCIAL)).total, 1);
  });

  test('más de 15 resultados: se recorta la muestra pero total y conteos son de TODOS', async () => {
    for (let i = 0; i < 20; i += 1) env.poner('tech_leap_vacantes', `v${i}`, { titulo: `Dev ${i}`, empresaNombre: 'Acme', estado: i < 12 ? 'Abierta' : 'Cerrada' });
    const r = await ejecutarHerramienta('buscar_vacantes', {}, COMERCIAL);
    assert.equal(r.total, 20);
    assert.equal(r.mostrados.length, 15);
    assert.equal(r.truncado, true);
    assert.deepEqual(r.conteos_sobre_todos_los_resultados.por_estado, { Abierta: 12, Cerrada: 8 });
    assert.match(r.aviso, /NO cuentes las filas mostradas/);
  });

  test('buscar candidatos por correo incluye sus postulaciones y vinculaciones (con permiso de datos personales)', async () => {
    env.sembrarCandidato('c1', { nombreCompleto: 'Ana Pérez', documento: '123', email: 'ana@x.co', telefono: '300', resultadosEvaluacion: [{ prueba: 'SQL' }] });
    env.sembrarCandidato('c2', { nombreCompleto: 'Luis', documento: '456', email: 'luis@x.co' });
    env.poner('tech_leap_postulaciones', 'p1', { candidatoId: 'c1', vacanteTitulo: 'Dev', empresaNombre: 'Acme', estado: 'En entrevista' });
    env.poner('tech_leap_vinculaciones', 'v1', { candidatoId: 'c1', vacanteTitulo: 'Dev', empresaNombre: 'Acme', estado: 'Vinculado' });
    const r = await ejecutarHerramienta('buscar_candidatos', { texto: 'ANA@x.co' }, LIDER);
    assert.equal(r.total, 1);
    assert.equal(r.mostrados[0].nombre, 'Ana Pérez');
    assert.equal(r.mostrados[0].documento, '123');
    assert.equal(r.mostrados[0].correo, 'ana@x.co');
    assert.deepEqual(r.mostrados[0].resultados, [{ prueba: 'SQL' }]);
    assert.deepEqual(r.mostrados[0].postulaciones, [{ vacante: 'Dev', empresa: 'Acme', estado: 'En entrevista' }]);
    assert.deepEqual(r.mostrados[0].vinculaciones, [{ empresa: 'Acme', vacante: 'Dev', estado: 'Vinculado' }]);
  });

  test('sin permiso de datos personales, buscar candidatos no busca por documento, correo ni teléfono, y la ficha no los trae', async () => {
    env.sembrarCandidato('c1', { nombreCompleto: 'Ana Pérez', documento: '123', email: 'ana@x.co', telefono: '3001234567', observaciones: 'Muy buena', resultadosEvaluacion: [{ prueba: 'SQL' }] });
    env.poner('tech_leap_postulaciones', 'p1', { candidatoId: 'c1', vacanteTitulo: 'Dev', empresaNombre: 'Acme', estado: 'En entrevista' });
    for (const texto of ['123', 'ana@x.co', '3001234567']) {
      assert.equal((await ejecutarHerramienta('buscar_candidatos', { texto }, COMERCIAL)).total, 0, `«${texto}» no debe encontrar a nadie sin permiso`);
    }
    const r = await ejecutarHerramienta('buscar_candidatos', { texto: 'Pérez' }, COMERCIAL);
    assert.equal(r.total, 1);
    const ficha = r.mostrados[0];
    assert.equal(ficha.nombre, 'Ana Pérez');
    for (const campo of ['documento', 'correo', 'telefono', 'observaciones', 'resultados']) assert.equal(campo in ficha, false, `«${campo}» no se envía sin permiso`);
    assert.deepEqual(ficha.postulaciones, [{ vacante: 'Dev', empresa: 'Acme', estado: 'En entrevista' }]);
    assert.doesNotMatch(JSON.stringify(r), /ana@x\.co|3001234567|123/);
  });

  test('buscar tareas: filtra por responsable, fecha exacta y «vence hasta», y cuenta las vencidas', async () => {
    env.poner('tech_leap_tareas', 't1', { titulo: 'A', responsable: 'ana@x.co', estado: 'Pendiente', fechaVencimiento: '2000-01-01', prioridad: 'Alta' });
    env.poner('tech_leap_tareas', 't2', { titulo: 'B', responsable: 'ana@x.co', estado: 'Pendiente', fechaVencimiento: '2999-01-01', prioridad: 'Baja' });
    env.poner('tech_leap_tareas', 't3', { titulo: 'C', responsable: 'luis@x.co', estado: 'Pendiente', fechaVencimiento: '2000-01-01', prioridad: 'Baja' });
    const r = await ejecutarHerramienta('buscar_tareas', { responsable: 'ana@x.co' }, COMERCIAL);
    assert.equal(r.total, 2);
    assert.equal(r.vencidas_entre_los_resultados, 1);
    assert.equal((await ejecutarHerramienta('buscar_tareas', { fecha_vencimiento: '2999-01-01' }, COMERCIAL)).total, 1);
    assert.equal((await ejecutarHerramienta('buscar_tareas', { vence_hasta: '2001-01-01' }, COMERCIAL)).total, 2);
  });

  test('proponer_accion devuelve la propuesta (sin escribir) o el error de la validación', async () => {
    env.poner('tech_leap_tareas', 't1', { titulo: 'Llamar', estado: 'Pendiente' });
    const ok = await ejecutarHerramienta('proponer_accion', { tipo: 'cambiar_estado_tarea', id: 't1', estado_nuevo: 'Completada' }, COMERCIAL);
    assert.equal(ok.ok, true);
    assert.equal(ok.accion.estado, 'pendiente');
    assert.match(ok.instruccion, /No digas que ya se hizo/);
    assert.equal(env.leer('tech_leap_tareas', 't1').estado, 'Pendiente');
    const error = await ejecutarHerramienta('proponer_accion', { tipo: 'eliminar_tarea', id: 'no-existe' }, COMERCIAL);
    assert.match(error.error, /No existe la tarea/);
  });
});

describe('responderPregunta (DeepSeek simulado)', () => {
  let llamadas;
  let cola;
  const original = globalThis.fetch;

  /** Respuestas de DeepSeek, en orden. */
  const dirigir = (...respuestas) => { cola = [...respuestas]; };
  const texto = (content) => ({ choices: [{ message: { content } }] });
  const herramienta = (nombre, args, id = `call_${nombre}`) => ({
    choices: [{ message: { content: null, tool_calls: [{ id, type: 'function', function: { name: nombre, arguments: typeof args === 'string' ? args : JSON.stringify(args) } }] } }],
  });

  beforeEach(() => {
    llamadas = [];
    cola = [];
    globalThis.fetch = async (url, init) => {
      llamadas.push({ url, headers: init.headers, body: JSON.parse(init.body) });
      const siguiente = cola.shift();
      if (siguiente === undefined) throw new Error('DeepSeek simulado sin más respuestas');
      if (siguiente.__http) return { ok: false, status: siguiente.__http, text: async () => 'fallo del proveedor', json: async () => ({}) };
      return { ok: true, status: 200, json: async () => siguiente };
    };
  });
  afterEach(() => { globalThis.fetch = original; });

  const preguntar = (extra = {}) => responderPregunta({ pregunta: '¿cuántas oportunidades hay?', historial: [], permisos: COMERCIAL, apiKey: 'k-123', canal: 'web', ...extra });

  test('el primer turno obliga a usar una herramienta; la respuesta final llega tras ejecutarla', async () => {
    env.poner('tech_leap_oportunidades', 'o1', { etapa: 'Identificada' });
    dirigir(herramienta('resumen_general', {}), texto('Hay 1 oportunidad.'));

    const r = await preguntar();

    assert.deepEqual(r, { texto: 'Hay 1 oportunidad.', accion: null, lista: null });
    assert.equal(llamadas.length, 2);
    assert.equal(llamadas[0].url, 'https://api.deepseek.com/chat/completions');
    assert.equal(llamadas[0].headers.Authorization, 'Bearer k-123');
    assert.equal(llamadas[0].body.tool_choice, 'required');
    assert.equal(llamadas[1].body.tool_choice, 'auto');
    const mensajeTool = llamadas[1].body.messages.find((m) => m.role === 'tool');
    assert.equal(mensajeTool.tool_call_id, 'call_resumen_general');
    assert.equal(JSON.parse(mensajeTool.content).oportunidades_total, 1);
  });

  test('el prompt identifica a quien escribe, incluye el historial y adapta el formato a WhatsApp', async () => {
    dirigir(herramienta('no_requiere_datos', {}), texto('Hola'));
    await preguntar({
      canal: 'whatsapp',
      historial: [{ rol: 'usuario', texto: 'hola' }, { rol: 'asistente', texto: 'Buenas' }],
    });
    const mensajes = llamadas[0].body.messages;
    assert.equal(mensajes[0].role, 'system');
    assert.match(mensajes[0].content, /Quién te escribe: Persona Prueba \(correo: comercial@campuslands\.test, función en Tech Leap: Comercial\)/);
    assert.match(mensajes[0].content, /Canal: WhatsApp/);
    assert.deepEqual(mensajes.slice(1).map((m) => [m.role, m.content]), [['user', 'hola'], ['assistant', 'Buenas'], ['user', '¿cuántas oportunidades hay?']]);
  });

  test('el canal web no recibe la nota de WhatsApp', async () => {
    dirigir(herramienta('no_requiere_datos', {}), texto('Hola'));
    await preguntar({ canal: 'web' });
    assert.doesNotMatch(llamadas[0].body.messages[0].content, /Canal: WhatsApp/);
  });

  test('la herramienta proponer_accion devuelve la propuesta, que NO se ejecuta', async () => {
    env.poner('tech_leap_tareas', 't1', { titulo: 'Llamar', estado: 'Pendiente' });
    dirigir(
      herramienta('proponer_accion', { tipo: 'cambiar_estado_tarea', id: 't1', estado_nuevo: 'Completada' }),
      texto('Voy a marcar la tarea como completada. ¿Confirmas?'),
    );
    const r = await preguntar();
    assert.equal(r.accion.tipo, 'cambiar_estado_tarea');
    assert.equal(r.accion.estado, 'pendiente');
    assert.equal(env.leer('tech_leap_tareas', 't1').estado, 'Pendiente');
  });

  test('si el texto pide «confirmar» pero no hubo propuesta, se exige UNA vez que la registre', async () => {
    env.poner('tech_leap_tareas', 't1', { titulo: 'Llamar', estado: 'Pendiente' });
    dirigir(
      herramienta('buscar_tareas', {}),
      texto('Marcaré la tarea. ¿Confirmas?'), // sin proponer_accion
      herramienta('proponer_accion', { tipo: 'cambiar_estado_tarea', id: 't1', estado_nuevo: 'Completada' }),
      texto('Listo para confirmar.'),
    );
    const r = await preguntar();
    assert.ok(r.accion, 'la propuesta quedó registrada tras el reintento');
    const reintento = llamadas[2].body;
    assert.equal(reintento.tool_choice, 'required');
    assert.match(reintento.messages.at(-1).content, /\[Sistema\] Hablaste de confirmar pero no llamaste proponer_accion/);
  });

  test('el reintento ocurre una sola vez: si el modelo insiste, se devuelve su texto', async () => {
    dirigir(
      herramienta('no_requiere_datos', {}),
      texto('¿Confirmas?'),
      texto('¿Confirmas, entonces?'),
    );
    const r = await preguntar();
    assert.equal(r.texto, '¿Confirmas, entonces?');
    assert.equal(r.accion, null);
    assert.equal(llamadas.length, 3);
  });

  test('si el modelo nunca deja de pedir herramientas, se corta a los 6 turnos con un aviso', async () => {
    dirigir(...Array.from({ length: 10 }, () => herramienta('no_requiere_datos', {})));
    const r = await preguntar();
    assert.equal(llamadas.length, 6);
    assert.match(r.texto, /No pude terminar de resolver tu pregunta/);
    assert.equal(r.accion, null);
  });

  test('en WhatsApp, si la propuesta se registra y se agotan los turnos, la propuesta se conserva (sin ella no hay botones)', async () => {
    env.poner('tech_leap_tareas', 't1', { titulo: 'Llamar', estado: 'Pendiente' });
    dirigir(
      herramienta('buscar_tareas', {}),
      texto('Marcaré la tarea. ¿Confirmas?'),
      herramienta('proponer_accion', { tipo: 'cambiar_estado_tarea', id: 't1', estado_nuevo: 'Completada' }),
      herramienta('no_requiere_datos', {}),
      herramienta('no_requiere_datos', {}),
      herramienta('no_requiere_datos', {}),
    );
    const r = await preguntar({ canal: 'whatsapp' });
    assert.equal(llamadas.length, 6);
    assert.ok(r.accion, 'la propuesta debe conservarse en WhatsApp');
    assert.equal(r.accion.tipo, 'cambiar_estado_tarea');
  });

  test('al agotar los turnos con una propuesta ya registrada, la propuesta se conserva también en la web (sin lista)', async () => {
    env.poner('tech_leap_tareas', 't1', { titulo: 'Llamar', estado: 'Pendiente' });
    dirigir(
      herramienta('buscar_tareas', {}),
      texto('Marcaré la tarea. ¿Confirmas?'),
      herramienta('proponer_accion', { tipo: 'cambiar_estado_tarea', id: 't1', estado_nuevo: 'Completada' }),
      herramienta('no_requiere_datos', {}),
      herramienta('no_requiere_datos', {}),
      herramienta('no_requiere_datos', {}),
    );
    const r = await preguntar({ canal: 'web' });
    assert.equal(llamadas.length, 6);
    assert.equal(r.accion.tipo, 'cambiar_estado_tarea');
    assert.equal(r.lista, null);
  });

  test('en WhatsApp, si el modelo responde algo que el formato deja vacío, se envía un aviso y no un texto vacío', async () => {
    dirigir(herramienta('no_requiere_datos', {}), texto('---'));
    const r = await preguntar({ canal: 'whatsapp' });
    assert.equal(r.texto, 'No obtuve una respuesta clara. Intenta reformular la pregunta.');
  });

  test('esSaludo reconoce solo saludos sueltos, no saludos con una pregunta detrás', () => {
    for (const s of ['hola', 'Hola ?', 'buenas tardes!', ' Buenos días ', 'hey', 'buenas']) assert.equal(esSaludo(s), true, s);
    for (const s of ['hola, cuántos candidatos hay', 'hola ¿me ayudas con una vacante?', 'Informame de la lista', '', undefined]) assert.equal(esSaludo(s), false, String(s));
  });

  test('en WhatsApp, un saludo suelto se contesta sin llamar a DeepSeek, con el primer nombre de quien escribe', async () => {
    const r = await preguntar({ pregunta: 'hola ?', canal: 'whatsapp', permisos: { ...COMERCIAL, nombre: 'Ana Pérez' } });
    assert.equal(llamadas.length, 0);
    assert.match(r.texto, /^Hola Ana, soy Orbit Tech Leap, el asistente de Tech Leap\./);
    assert.equal(r.accion, null);
  });

  test('en WhatsApp el prompt incluye la regla de continuidad: seguir con el candidato ya identificado por su nombre, sin preguntárselo otra vez', async () => {
    dirigir(herramienta('no_requiere_datos', {}), texto('ok'));
    await preguntar({ canal: 'whatsapp' });
    const prompt = llamadas[0].body.messages[0].content;
    assert.match(prompt, /CONTINUIDAD/);
    assert.match(prompt, /usa ESE nombre completo/);
    assert.doesNotMatch(prompt, /usa ESE documento/);
  });

  test('buscar_candidatos dice que documento, correo y teléfono requieren permiso de datos personales, y el prompt dice qué responder sin él', async () => {
    dirigir(herramienta('no_requiere_datos', {}), texto('ok'));
    await preguntar({ canal: 'web', permisos: COMERCIAL });
    const buscar = llamadas[0].body.tools.find((h) => h.function.name === 'buscar_candidatos').function;
    assert.match(buscar.description, /solo está disponible para quien tiene permiso de datos personales/);
    assert.match(buscar.description, /sin él, dilo y no afirmes que nadie existe con ese dato/);
    assert.doesNotMatch(buscar.description, /cualquier dato/);
    const prompt = llamadas[0].body.messages[0].content;
    assert.match(prompt, /documento, correo y teléfono solo con permiso de datos personales/);
    assert.match(prompt, /con tus permisos no puedo buscar por ese dato/);
    assert.match(prompt, /Buscar candidatos por documento, correo o teléfono: no\./, 'la función sin permiso figura como «no»');
  });

  test('una pregunta sobre el asistente, dicha como sea, la resuelve el modelo con no_requiere_datos: no hay atajos por frase ni se arma lista', async () => {
    env.sembrarCandidato('c1', { nombreCompleto: 'Ana Ruiz', documento: '111' });
    env.sembrarCandidato('c2', { nombreCompleto: 'Luis Paz', documento: '222' });
    dirigir(herramienta('no_requiere_datos', {}), texto('No puedo crear fichas; eso se hace desde el CRM.'));
    const r = await preguntar({ canal: 'whatsapp', pregunta: '¿Podría indicarme si dentro de sus capacidades técnicas se contempla generar perfiles de candidatos?' });
    assert.equal(llamadas.length, 2, 'el modelo decide: se le consulta');
    assert.equal(r.lista, null);
    assert.equal(r.texto, 'No puedo crear fichas; eso se hace desde el CRM.');
  });

  test('las herramientas de consulta exigen un «motivo» y no_requiere_datos cubre lo que trate del asistente, en WhatsApp y en la web', async () => {
    dirigir(herramienta('no_requiere_datos', {}), texto('ok'), herramienta('no_requiere_datos', {}), texto('ok'));
    await preguntar({ canal: 'whatsapp' });
    await preguntar({ canal: 'web' });
    const herr = (i, nombre) => llamadas[i].body.tools.find((h) => h.function.name === nombre).function;
    for (const i of [0, 2]) {
      for (const nombre of ['buscar_candidatos', 'buscar_vacantes', 'resumen_general']) {
        assert.ok(herr(i, nombre).parameters.required.includes('motivo'), `${nombre} exige motivo (llamada ${i})`);
      }
      assert.match(herr(i, 'no_requiere_datos').description, /trate de TI/);
      assert.ok(herr(i, 'proponer_accion'), 'proponer_accion sigue disponible');
    }
  });

  test('la eliminación en masa de tareas vencidas existe en WhatsApp y en la web, y el texto de la propuesta lo arma el sistema, no el modelo', async () => {
    env.poner('tech_leap_tareas', 't1', { titulo: 'Vieja *urgente*', estado: 'Pendiente', fechaVencimiento: '2020-01-01', responsable: 'ana@campuslands.test' });
    dirigir(
      herramienta('proponer_accion', { tipo: 'eliminar_tareas_vencidas' }), texto('Texto inventado por el modelo'),
      herramienta('proponer_accion', { tipo: 'eliminar_tareas_vencidas' }), texto('Texto inventado por el modelo'),
    );
    const enWhatsApp = await preguntar({ canal: 'whatsapp', permisos: LIDER });
    const enWeb = await preguntar({ canal: 'web', permisos: LIDER });
    const tipos = (i) => llamadas[i].body.tools.find((h) => h.function.name === 'proponer_accion').function.parameters.properties.tipo.enum;
    assert.ok(tipos(0).includes('eliminar_tareas_vencidas'));
    assert.ok(tipos(2).includes('eliminar_tareas_vencidas'));
    for (const r of [enWhatsApp, enWeb]) {
      assert.equal(r.accion.masiva, true);
      assert.equal(r.accion.etapa, 1);
      assert.doesNotMatch(r.texto, /inventado/);
    }
    // WhatsApp: el texto es el resumen (la lista completa se envía aparte, en mensajes de texto).
    assert.equal(enWhatsApp.texto, enWhatsApp.accion.resumen);
    // Web: la lista completa y el resumen, en un solo mensaje; el título no puede meter formato.
    assert.match(enWeb.texto, /^\*\*Tareas vencidas que se eliminarían \(1\)\*\*\n\n1\. Vieja urgente — vence 01\/01\/2020 — ana@campuslands\.test\n\nEliminar 1 tarea vencida/);
    assert.equal(llamadas[0].body.tools.find((h) => h.function.name === 'proponer_accion').function.parameters.properties.cantidad_esperada.type, 'integer');
    assert.match(llamadas[0].body.messages[0].content, /eliminar EN MASA las tareas vencidas/);
  });

  test('el prompt enseña a razonar el destino del mensaje, lo que se puede y no, y los permisos REALES de quien escribe (en ambos canales); el formato de WhatsApp es solo de WhatsApp', async () => {
    dirigir(herramienta('no_requiere_datos', {}), texto('ok'), herramienta('no_requiere_datos', {}), texto('ok'), herramienta('no_requiere_datos', {}), texto('ok'));
    await preguntar({ canal: 'whatsapp', permisos: { email: 'l@x.co', nombre: 'Lía', roles: ['tech-leap'], funcion: 'Líderes' } });
    await preguntar({ canal: 'whatsapp', permisos: { email: 'c@x.co', nombre: 'Carlos', roles: ['tech-leap'], funcion: 'Comercial' } });
    await preguntar({ canal: 'web' });
    const prompt = (i) => llamadas[i].body.messages[0].content;
    assert.match(prompt(0), /RAZONA ANTES DE ACTUAR[\s\S]*NO puedes crear candidatos ni vinculaciones/);
    assert.match(prompt(0), /Eliminar registros: sí/);
    assert.match(prompt(2), /Eliminar registros: no/);
    assert.match(prompt(4), /RAZONA ANTES DE ACTUAR[\s\S]*Permisos reales[\s\S]*Eliminar registros: no/);
    assert.match(prompt(0), /Canal: WhatsApp/);
    assert.doesNotMatch(prompt(4), /Canal: WhatsApp/);
  });

  test('el prompt lleva la regla de interpretación (candidatos disponibles = todos; preguntas sobre el asistente no se buscan) en ambos canales', async () => {
    dirigir(herramienta('no_requiere_datos', {}), texto('ok'), herramienta('no_requiere_datos', {}), texto('ok'));
    await preguntar({ canal: 'whatsapp' });
    await preguntar({ canal: 'web' });
    for (const i of [0, 2]) assert.match(llamadas[i].body.messages[0].content, /INTERPRETACIÓN[\s\S]*SIN texto[\s\S]*no_requiere_datos/);
  });

  test('una búsqueda con texto sin resultados le indica al modelo que repita sin texto, en WhatsApp y en la web', async () => {
    env.sembrarCandidato('c1', { nombreCompleto: 'Ana Ruiz', documento: '111' });
    dirigir(herramienta('buscar_candidatos', { texto: 'disponible' }), texto('ok'), herramienta('buscar_candidatos', { texto: 'disponible' }), texto('ok'));
    await preguntar({ canal: 'whatsapp' });
    await preguntar({ canal: 'web' });
    for (const i of [1, 3]) assert.match(JSON.parse(llamadas[i].body.messages.find((m) => m.role === 'tool').content).aviso, /sin texto/);
  });

  test('el cuerpo de la lista conserva la interpretación del modelo si no nombra a nadie ni trae datos de contacto', async () => {
    env.sembrarCandidato('c1', { nombreCompleto: 'Ana Ruiz', documento: '111' });
    env.sembrarCandidato('c2', { nombreCompleto: 'Luis Paz', documento: '222' });
    dirigir(herramienta('buscar_candidatos', {}), texto('📌 Hay 2 candidatos registrados en total.'));
    const r = await preguntar({ canal: 'whatsapp', pregunta: 'consulta los candidatos disponibles' });
    assert.equal(r.lista.cuerpo, '📌 Hay 2 candidatos registrados en total.\n\nElige uno para ver su ficha.');
  });

  test('si el texto del modelo nombra a un candidato (aunque sea solo su nombre de pila), el cuerpo vuelve a ser el fijo', async () => {
    env.sembrarCandidato('c1', { nombreCompleto: 'Ana Ruiz', documento: '111' });
    env.sembrarCandidato('c2', { nombreCompleto: 'Luis Paz', documento: '222' });
    dirigir(herramienta('buscar_candidatos', {}), texto('📌 Hay 2 candidatos; el primero es Ruiz.'));
    const r = await preguntar({ canal: 'whatsapp' });
    assert.equal(r.lista.cuerpo, 'Encontré 2 candidatos. Elige uno para ver su ficha.');
  });

  test('la regla de continuidad (usar el candidato ya identificado) está en ambos canales', async () => {
    dirigir(herramienta('no_requiere_datos', {}), texto('ok'), herramienta('no_requiere_datos', {}), texto('ok'));
    await preguntar({ canal: 'whatsapp' });
    await preguntar({ canal: 'web' });
    for (const i of [0, 2]) assert.match(llamadas[i].body.messages[0].content, /CONTINUIDAD/);
  });

  test('argumentos de buscar_candidatos que no son JSON se rechazan también en la web: nunca se busca sin filtro', async () => {
    env.sembrarCandidato('c1', { nombreCompleto: 'Ana Ruiz', documento: '111' });
    dirigir(herramienta('buscar_candidatos', '{"texto": "Node'), texto('Necesito el criterio.'));
    await preguntar({ canal: 'web' });
    assert.match(JSON.parse(llamadas[1].body.messages.find((m) => m.role === 'tool').content).error, /Falta el criterio de búsqueda/);
  });

  test('un saludo suelto se contesta al instante también en la web, sin consultar al modelo', async () => {
    const r = await preguntar({ pregunta: 'hola ?', canal: 'web' });
    assert.equal(llamadas.length, 0);
    assert.match(r.texto, /^Hola .*soy Orbit Tech Leap, el asistente de Tech Leap/);
  });

  test('una herramienta que falla no tumba la conversación: el modelo recibe el error', async () => {
    const original = env.bd.collection;
    env.bd.collection = () => { throw new Error('Firestore caído'); };
    try {
      dirigir(herramienta('buscar_empresas', {}), texto('No pude consultarlo.'));
      const r = await preguntar();
      assert.equal(r.texto, 'No pude consultarlo.');
    } finally {
      env.bd.collection = original;
    }
    assert.deepEqual(JSON.parse(llamadas[1].body.messages.find((m) => m.role === 'tool').content), { error: 'Firestore caído' });
  });

  test('argumentos que no son JSON se tratan como «sin filtros»', async () => {
    env.poner('empresas', 'e1', { nombre: 'Acme' });
    dirigir(herramienta('buscar_empresas', '{esto no es json'), texto('Hay una.'));
    await preguntar();
    assert.equal(JSON.parse(llamadas[1].body.messages.find((m) => m.role === 'tool').content).total, 1);
  });

  test('un error HTTP del proveedor se propaga con su código', async () => {
    dirigir({ __http: 500 });
    await assert.rejects(preguntar, /DeepSeek respondió 500: fallo del proveedor/);
  });

  test('una respuesta sin choices es un error; un mensaje vacío da un aviso en vez de texto vacío', async () => {
    dirigir({ choices: [] });
    await assert.rejects(preguntar, /Respuesta vacía de DeepSeek/);
    dirigir(herramienta('no_requiere_datos', {}), texto(''));
    assert.match((await preguntar()).texto, /No obtuve una respuesta clara/);
  });

  test('en WhatsApp la respuesta sale con formato de WhatsApp; en la web el texto no cambia', async () => {
    dirigir(herramienta('no_requiere_datos', {}), texto('**Resumen**\n- Uno\n- Dos'));
    assert.equal((await preguntar({ canal: 'whatsapp' })).texto, '*Resumen*\n• Uno\n• Dos');
    dirigir(herramienta('no_requiere_datos', {}), texto('**Resumen**\n- Uno'));
    assert.equal((await preguntar({ canal: 'web' })).texto, '**Resumen**\n- Uno');
  });

  test('en WhatsApp el prompt pide el formato de WhatsApp y prohíbe el Markdown', async () => {
    dirigir(herramienta('no_requiere_datos', {}), texto('ok'));
    await preguntar({ canal: 'whatsapp' });
    const sistema = llamadas[0].body.messages[0].content;
    assert.match(sistema, /NO con Markdown/);
    assert.match(sistema, /negrita con UN solo asterisco/);
  });

  test('en WhatsApp, si la búsqueda de candidatos trae varios, la respuesta viene con la lista para elegir', async () => {
    env.sembrarCandidato('c1', { nombreCompleto: 'Ana Ruiz', documento: '111' });
    env.sembrarCandidato('c2', { nombreCompleto: 'Luis Paz', documento: '222' });
    dirigir(herramienta('buscar_candidatos', {}), texto('Encontré 2 candidatos.'));
    const r = await preguntar({ canal: 'whatsapp', pregunta: '¿quiénes son los candidatos?' });
    assert.equal(r.accion, null);
    assert.equal(r.texto, 'Encontré 2 candidatos.');
    assert.equal(r.lista.total, 2);
    assert.deepEqual(r.lista.candidatos.map((c) => c.id), ['c1', 'c2']);
  });

  test('en WhatsApp la lista trae TODOS los candidatos coincidentes (no solo los 15 que muestra la herramienta) y el texto no los repite', async () => {
    for (let i = 1; i <= 20; i += 1) env.sembrarCandidato(`c${i}`, { nombreCompleto: `Candidato Prueba ${String(i).padStart(2, '0')}`, documento: `9100${i}` });
    dirigir(
      herramienta('buscar_candidatos', { texto: 'Candidato Prueba' }),
      texto('📌 Encontré 20 candidatos.\n\n• Candidato Prueba 01 — Node.js\n• Candidato Prueba 02 — Node.js\n\n¿Quieres filtrar?'),
    );
    const r = await preguntar({ canal: 'whatsapp', pregunta: '¿quiénes tienen Node?' });
    assert.equal(r.lista.total, 20);
    assert.equal(r.lista.candidatos.length, 20);
    assert.equal(r.lista.cuerpo, 'Encontré 20 candidatos. Elige uno para ver su ficha.');
  });

  test('en WhatsApp la lista trae todos los candidatos aunque sean más de 80: ninguno queda fuera de la lista', async () => {
    for (let i = 1; i <= 85; i += 1) env.sembrarCandidato(`c${i}`, { nombreCompleto: `Candidato Masivo ${String(i).padStart(2, '0')}`, documento: `8100${i}` });
    dirigir(
      herramienta('buscar_candidatos', { texto: 'Candidato Masivo' }),
      texto('📌 Encontré 85 candidatos.'),
    );
    const r = await preguntar({ canal: 'whatsapp', pregunta: '¿quiénes son?' });
    assert.equal(r.lista.total, 85);
    assert.equal(r.lista.candidatos.length, 85);
    assert.equal(r.lista.candidatos.at(-1).id, 'c85');
  });

  test('si los argumentos de buscar_candidatos no son JSON, no se busca sin filtro: nunca sale una lista con toda la base', async () => {
    for (let i = 1; i <= 20; i += 1) env.sembrarCandidato(`c${i}`, { nombreCompleto: `Candidato Prueba ${String(i).padStart(2, '0')}`, documento: `9100${i}` });
    dirigir(
      herramienta('buscar_candidatos', '{"texto": "Node'),
      texto('No pude consultarlo.'),
    );
    const r = await preguntar({ canal: 'whatsapp', pregunta: '¿quiénes tienen Node?' });
    assert.equal(r.lista, null);
    const resultado = JSON.parse(llamadas[1].body.messages.find((m) => m.role === 'tool').content);
    assert.match(resultado.error, /criterio de búsqueda/);
    assert.equal(resultado.mostrados, undefined);
  });

  test('si un candidato desaparece entre la búsqueda y el cierre, no sale una lista de uno: la lista se decide con la cifra nueva', async () => {
    env.sembrarCandidato('c1', { nombreCompleto: 'Ana Ruiz', documento: '111' });
    env.sembrarCandidato('c2', { nombreCompleto: 'Luis Paz', documento: '222' });
    const enviarDeepSeek = globalThis.fetch;
    // Tras la búsqueda del turno y antes del cierre de la respuesta, alguien borra a Luis.
    globalThis.fetch = async (url, init) => {
      if (llamadas.length === 1) await env.bd.collection('tech_leap_candidatos').doc('c2').delete();
      return enviarDeepSeek(url, init);
    };
    dirigir(herramienta('buscar_candidatos', {}), texto('Encontré 2 candidatos.'));
    const r = await preguntar({ canal: 'whatsapp' });
    assert.equal(JSON.parse(llamadas[1].body.messages.find((m) => m.role === 'tool').content).total, 2);
    assert.equal(r.lista, null);
    assert.equal(r.texto, 'Encontré 2 candidatos.');
  });

  test('si no queda ningún candidato al cerrar, tampoco hay lista: Meta no admite una lista sin filas', async () => {
    env.sembrarCandidato('c1', { nombreCompleto: 'Ana Ruiz', documento: '111' });
    env.sembrarCandidato('c2', { nombreCompleto: 'Luis Paz', documento: '222' });
    const enviarDeepSeek = globalThis.fetch;
    globalThis.fetch = async (url, init) => {
      if (llamadas.length === 1) {
        await env.bd.collection('tech_leap_candidatos').doc('c1').delete();
        await env.bd.collection('tech_leap_candidatos').doc('c2').delete();
      }
      return enviarDeepSeek(url, init);
    };
    dirigir(herramienta('buscar_candidatos', {}), texto('Encontré 2 candidatos.'));
    const r = await preguntar({ canal: 'whatsapp' });
    assert.equal(r.lista, null);
    assert.equal(r.texto, 'Encontré 2 candidatos.');
  });

  test('en WhatsApp el modelo no recibe los nombres de varios candidatos (los muestra la lista); en la web sí los recibe', async () => {
    env.sembrarCandidato('c1', { nombreCompleto: 'Ana Ruiz', documento: '111' });
    env.sembrarCandidato('c2', { nombreCompleto: 'Luis Paz', documento: '222' });
    dirigir(herramienta('buscar_candidatos', {}), texto('Encontré 2 candidatos.'));
    const r = await preguntar({ canal: 'whatsapp', pregunta: '¿quiénes son los candidatos?' });
    const enviado = JSON.parse(llamadas[1].body.messages.find((m) => m.role === 'tool').content);
    assert.equal(enviado.total, 2);
    assert.deepEqual(enviado.mostrados, []);
    assert.doesNotMatch(JSON.stringify(enviado), /Ana Ruiz|Luis Paz/);
    assert.deepEqual(r.lista.candidatos.map((c) => c.id), ['c1', 'c2']);
    dirigir(herramienta('buscar_candidatos', {}), texto('Hay 2.'));
    await preguntar({ canal: 'web' });
    const enWeb = JSON.parse(llamadas[3].body.messages.find((m) => m.role === 'tool').content);
    assert.equal(enWeb.mostrados.length, 2);
  });

  test('el cuerpo de la lista (que se guarda) no lleva correo, teléfono ni cédula, aunque el modelo los escriba', async () => {
    env.sembrarCandidato('c1', { nombreCompleto: 'Ana Ruiz', documento: '1020304050', email: 'ana@x.co', telefono: '3001234567' });
    env.sembrarCandidato('c2', { nombreCompleto: 'Luis Paz', documento: '51234567', email: 'luis@x.co', telefono: '3109876543' });
    dirigir(
      herramienta('buscar_candidatos', {}),
      texto('📌 Encontré 2 candidatos.\n• Ana Ruiz — ana@x.co — 3001234567\n• CC 51234567 — Luis Paz\n• Luis Paz (luis@x.co, 3109876543)\n• Luis — Express\n¿Quieres filtrar?'),
    );
    const r = await preguntar({ canal: 'whatsapp' });
    assert.equal(r.lista.total, 2);
    assert.equal(r.lista.cuerpo, 'Encontré 2 candidatos. Elige uno para ver su ficha.');
    assert.doesNotMatch(r.lista.cuerpo, /ana@x\.co|luis@x\.co|3001234567|3109876543|1020304050|51234567|Ana Ruiz|Luis Paz/);
  });

  test('con un solo candidato, o en la web, no hay lista', async () => {
    env.sembrarCandidato('c1', { nombreCompleto: 'Ana Ruiz', documento: '111' });
    dirigir(herramienta('buscar_candidatos', { texto: 'Ana' }), texto('Ana Ruiz.'));
    assert.equal((await preguntar({ canal: 'whatsapp' })).lista, null);
    env.sembrarCandidato('c2', { nombreCompleto: 'Luis Paz', documento: '222' });
    dirigir(herramienta('buscar_candidatos', {}), texto('Hay 2.'));
    assert.equal((await preguntar({ canal: 'web' })).lista, null);
  });

  test('obtenerFichaCandidato arma la ficha con sus postulaciones y vinculaciones; un id que no existe da null', async () => {
    env.sembrarCandidato('c1', { nombreCompleto: 'Ana Ruiz', documento: '111', email: 'ana@x.co' });
    env.poner('tech_leap_postulaciones', 'p1', { candidatoId: 'c1', vacanteTitulo: 'Soporte TI', empresaNombre: 'Acme', estado: 'Entrevista' });
    env.poner('tech_leap_vinculaciones', 'v1', { candidatoId: 'c1', empresaNombre: 'Acme', vacanteTitulo: 'Soporte TI', estado: 'Vinculado' });
    const ficha = await obtenerFichaCandidato('c1', LIDER);
    assert.equal(ficha.nombre, 'Ana Ruiz');
    assert.equal(ficha.correo, 'ana@x.co');
    assert.deepEqual(ficha.postulaciones, [{ vacante: 'Soporte TI', empresa: 'Acme', estado: 'Entrevista' }]);
    assert.deepEqual(ficha.vinculaciones, [{ empresa: 'Acme', vacante: 'Soporte TI', estado: 'Vinculado' }]);
    assert.equal(await obtenerFichaCandidato('no-existe', LIDER), null);
  });

  test('obtenerFichaCandidato sin permiso de datos personales no trae documento ni correo', async () => {
    env.sembrarCandidato('c1', { nombreCompleto: 'Ana Ruiz', documento: '111', email: 'ana@x.co' });
    const ficha = await obtenerFichaCandidato('c1', COMERCIAL);
    assert.equal(ficha.nombre, 'Ana Ruiz');
    assert.equal('documento' in ficha, false);
    assert.equal('correo' in ficha, false);
  });

  // G-04: el modelo no recibe datos personales de candidatos, ni siquiera con permiso. La ficha que ve una persona sí.
  // Marca que reemplaza un teléfono, correo o cédula en un texto libre (ver redactarContacto en techLeapAssistant.js).
  const CONTACTO_REDACTADO = '[dato omitido]';
  test('G-04: con permiso, el modelo recibe el nombre y el id del candidato, pero nunca su documento, correo, teléfono, observaciones ni resultados', async () => {
    env.sembrarCandidato('c1', { nombreCompleto: 'Ana Pérez', documento: '98765432', email: 'ana.privada@correo.test', telefono: '3159998877', observaciones: 'Observación confidencial', resultadosEvaluacion: [{ prueba: 'Prueba Confidencial Z' }] });
    dirigir(herramienta('buscar_candidatos', { texto: 'Pérez' }), texto('Ana Pérez está en proceso.'));
    await preguntar({ permisos: LIDER });
    const enviado = llamadas[1].body;
    const ficha = JSON.parse(enviado.messages.find((m) => m.role === 'tool').content).mostrados[0];
    assert.equal(ficha.id, 'c1');
    assert.equal(ficha.nombre, 'Ana Pérez');
    for (const campo of ['documento', 'correo', 'telefono', 'observaciones', 'resultados']) assert.equal(campo in ficha, false, `«${campo}» no llega al modelo`);
    assert.doesNotMatch(JSON.stringify(enviado), /98765432|ana\.privada@correo\.test|3159998877|Observación confidencial|Prueba Confidencial Z/);
    assert.match(enviado.messages[0].content, /no vienen en los resultados de tus herramientas, ni siquiera a quien tiene permiso/);
  });

  test('G-04: buscar por documento con permiso sigue encontrando al candidato en el servidor; el resultado que llega al modelo no trae el documento', async () => {
    env.sembrarCandidato('c1', { nombreCompleto: 'Ana Pérez', documento: '98765432', email: 'ana.privada@correo.test' });
    dirigir(herramienta('buscar_candidatos', { texto: '98765432' }), texto('Encontré a Ana Pérez.'));
    const r = await preguntar({ permisos: LIDER });
    assert.equal(r.texto, 'Encontré a Ana Pérez.');
    const enviado = JSON.parse(llamadas[1].body.messages.find((m) => m.role === 'tool').content);
    assert.equal(enviado.total, 1);
    assert.equal(enviado.mostrados[0].nombre, 'Ana Pérez');
    assert.doesNotMatch(JSON.stringify(enviado), /98765432|ana\.privada@correo\.test/);
  });

  test('G-04: en WhatsApp, con un solo candidato, el modelo tampoco recibe sus datos personales', async () => {
    env.sembrarCandidato('c1', { nombreCompleto: 'Ana Pérez', documento: '98765432', email: 'ana.privada@correo.test', telefono: '3159998877' });
    dirigir(herramienta('buscar_candidatos', { texto: 'Pérez' }), texto('Encontré a Ana Pérez.'));
    await preguntar({ permisos: LIDER, canal: 'whatsapp' });
    assert.doesNotMatch(JSON.stringify(llamadas[1].body), /98765432|ana\.privada@correo\.test|3159998877/);
  });

  test('G-04: la ficha que ve una persona (obtenerFichaCandidato) sigue trayendo documento y teléfono con permiso', async () => {
    env.sembrarCandidato('c1', { nombreCompleto: 'Ana Pérez', documento: '98765432', email: 'ana.privada@correo.test', telefono: '3159998877' });
    const ficha = await obtenerFichaCandidato('c1', LIDER);
    assert.equal(ficha.documento, '98765432');
    assert.equal(ficha.telefono, '3159998877');
  });

  test('G-04: un teléfono o correo escrito en un campo de texto libre no llega al modelo, ni en la ficha ni en los conteos', async () => {
    env.sembrarCandidato('c1', { nombreCompleto: 'Ana Ruiz', disponibilidad: 'Inmediata, cel 3004441122', experiencia: 'Ref: jefe@acme.co', habilidadesTecnicas: 'Node.js, contacto 3125556677' });
    dirigir(herramienta('buscar_candidatos', { texto: 'Node' }), texto('ok'));
    await preguntar({ permisos: LIDER });
    const enviado = llamadas[1].body;
    assert.doesNotMatch(JSON.stringify(enviado), /3004441122|3125556677|jefe@acme\.co/);
    const resultado = JSON.parse(enviado.messages.find((m) => m.role === 'tool').content);
    assert.equal(resultado.mostrados[0].disponibilidad, `Inmediata, cel ${CONTACTO_REDACTADO}`);
    assert.equal(resultado.mostrados[0].experiencia, `Ref: ${CONTACTO_REDACTADO}`);
    assert.deepEqual(Object.keys(resultado.conteos_sobre_todos_los_resultados.por_disponibilidad), [`Inmediata, cel ${CONTACTO_REDACTADO}`]);
  });

  test('G-04: el historial se redacta en los dos sentidos (también la fila del sistema con el nombre del candidato); la pregunta actual no', async () => {
    dirigir(herramienta('no_requiere_datos', {}), texto('Hola'));
    await preguntar({
      historial: [
        { rol: 'usuario', texto: 'Me refiero a Ana 3001234567.' },
        { rol: 'asistente', texto: 'Ana: ana.privada@correo.test, 3159998877, en el proceso desde el 2026-11-01' },
      ],
    });
    const mensajes = llamadas[0].body.messages;
    assert.doesNotMatch(JSON.stringify(mensajes), /ana\.privada@correo\.test|3159998877|3001234567/);
    assert.equal(mensajes[1].content, `Me refiero a Ana ${CONTACTO_REDACTADO}.`);
    assert.equal(mensajes[2].content, `Ana: ${CONTACTO_REDACTADO}, ${CONTACTO_REDACTADO}, en el proceso desde el 2026-11-01`);
    assert.equal(mensajes.at(-1).content, '¿cuántas oportunidades hay?', 'la pregunta actual llega igual');
  });

  test('G-04: el título de una tarea con un teléfono sale redactado en el resultado que recibe el modelo', async () => {
    env.poner('tech_leap_tareas', 't1', { titulo: 'Llamar a 3001234567', responsable: 'ana@campuslands.test', estado: 'Pendiente', fechaVencimiento: '2999-01-01' });
    dirigir(herramienta('buscar_tareas', {}), texto('ok'));
    await preguntar({ permisos: LIDER });
    const resultado = llamadas[1].body.messages.find((m) => m.role === 'tool').content;
    assert.doesNotMatch(resultado, /3001234567/);
    assert.match(resultado, /Llamar a \[dato omitido\]/);
  });

  test('G-04: la propuesta que confirma la persona sale completa en la acción; el modelo recibe la versión redactada', async () => {
    env.ponerUsuario(LIDER.email, { email: LIDER.email, nombre: 'Persona Prueba', roles: ['tech-leap'], funcionTechLeap: 'Líderes' });
    dirigir(herramienta('proponer_accion', { tipo: 'crear_tarea', titulo: 'Llamar a 3001234567', prioridad: 'Alta', fecha_vencimiento: '2999-01-01' }), texto('Voy a crear la tarea. ¿Confirmas?'));
    const r = await preguntar({ permisos: LIDER });
    assert.match(r.accion.titulo, /3001234567/, 'la persona ve el título completo antes de confirmar');
    assert.doesNotMatch(llamadas[1].body.messages.find((m) => m.role === 'tool').content, /3001234567/);
  });

  test('G-04: teléfonos con separadores irregulares, espacios invisibles o dígitos de ancho completo también se redactan', async () => {
    env.sembrarCandidato('c1', { nombreCompleto: 'Ana Ruiz', experiencia: 'Tel 315,444,5566; 315/444/5566; 315 - 444 - 5566; 315 444 5566; 315​4445566; ３１５４４４５５６６' });
    dirigir(herramienta('buscar_candidatos', { texto: 'Ana' }), texto('ok'));
    await preguntar({ permisos: LIDER });
    assert.doesNotMatch(JSON.stringify(llamadas[1].body), /5566/);
  });

  test('G-04: un correo con letras no ASCII también se redacta', async () => {
    env.sembrarCandidato('c1', { nombreCompleto: 'María Peña', disponibilidad: 'maría.privada@correo.test' });
    dirigir(herramienta('buscar_candidatos', { texto: 'María' }), texto('ok'));
    await preguntar({ permisos: LIDER });
    assert.doesNotMatch(JSON.stringify(llamadas[1].body), /privada@correo/);
  });

  test('G-04: fechas, rangos de años e importes con «$» no son datos de contacto y se conservan', async () => {
    env.sembrarCandidato('c1', { nombreCompleto: 'Ana Ruiz', experiencia: 'Dev Java 2015-2020, pretensión $1.500.000', disponibilidad: 'Desde el 2026-11-01' });
    dirigir(herramienta('buscar_candidatos', { texto: 'Java' }), texto('ok'));
    await preguntar({ permisos: LIDER });
    const ficha = JSON.parse(llamadas[1].body.messages.find((m) => m.role === 'tool').content).mostrados[0];
    assert.equal(ficha.experiencia, 'Dev Java 2015-2020, pretensión $1.500.000');
    assert.equal(ficha.disponibilidad, 'Desde el 2026-11-01');
  });

  test('G-04: un teléfono guardado como número también se redacta; un número corto se conserva', async () => {
    env.sembrarCandidato('c1', { nombreCompleto: 'Ana Ruiz', disponibilidad: 3001112233, experiencia: 3 });
    dirigir(herramienta('buscar_candidatos', { texto: 'Ana' }), texto('ok'));
    await preguntar({ permisos: LIDER });
    const ficha = JSON.parse(llamadas[1].body.messages.find((m) => m.role === 'tool').content).mostrados[0];
    assert.equal(ficha.disponibilidad, CONTACTO_REDACTADO);
    assert.equal(ficha.experiencia, 3);
  });

  test('G-04: en la eliminación masiva, la persona ve los títulos completos y el modelo solo la versión redactada', async () => {
    env.poner('tech_leap_tareas', 't1', { titulo: 'Llamar a 3001234567', responsable: 'ana@campuslands.test', estado: 'Pendiente', fechaVencimiento: '2000-01-01' });
    dirigir(herramienta('proponer_accion', { tipo: 'eliminar_tareas_vencidas' }), texto('Voy a eliminar 1 tarea vencida. ¿Confirmas?'));
    const r = await preguntar({ permisos: LIDER });
    assert.match(r.accion.tareas[0].titulo, /3001234567/);
    const enModelo = llamadas[1].body.messages.find((m) => m.role === 'tool').content;
    assert.doesNotMatch(enModelo, /3001234567/);
    assert.match(enModelo, /Llamar a \[dato omitido\]/);
  });

  test('G-04: la lista de WhatsApp sigue completa aunque un candidato tenga un teléfono en su disponibilidad', async () => {
    env.sembrarCandidato('c1', { nombreCompleto: 'Ana Ruiz', disponibilidad: 'Inmediata, cel 3004441122' });
    env.sembrarCandidato('c2', { nombreCompleto: 'Luis Paz', disponibilidad: 'Inmediata' });
    dirigir(herramienta('buscar_candidatos', {}), texto('Encontré 2 candidatos.'));
    const r = await preguntar({ canal: 'whatsapp' });
    assert.deepEqual(r.lista.candidatos.map((c) => c.id), ['c1', 'c2']);
    assert.doesNotMatch(JSON.stringify(llamadas[1].body), /3004441122/);
  });

  test('G-04: el nombre de un candidato con un teléfono escrito, en una postulación, también se redacta', async () => {
    env.poner('tech_leap_postulaciones', 'p1', { candidatoId: 'c1', candidatoNombre: 'Ana 3159998877', vacanteTitulo: 'Dev', empresaNombre: 'Acme', estado: 'En entrevista' });
    dirigir(herramienta('buscar_postulaciones', { candidato: 'Ana' }), texto('ok'));
    await preguntar({ permisos: LIDER });
    assert.doesNotMatch(JSON.stringify(llamadas[1].body), /3159998877/);
  });
});

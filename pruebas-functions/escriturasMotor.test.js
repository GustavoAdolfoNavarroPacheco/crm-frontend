// Motor de escrituras del asistente (functions/asistenteAreas/escrituras/motor.js): crear, editar y eliminar con sus confirmaciones.
// Usa una entidad de prueba registrada aquí, así las reglas del motor se prueban sin depender de ninguna área concreta.
const { test, describe, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const env = require('./_entorno');

const motor = env.cargar('asistenteAreas/escrituras/motor.js');

const COLECCION = 'proyectos_prueba';
const EDITOR = { email: 'editor@campuslands.test', roles: ['editor'] };
const LECTOR = { email: 'lector@campuslands.test', roles: ['lector'] };
const OTRO_EDITOR = { email: 'otro@campuslands.test', roles: ['editor'] };
const bd = () => env.bd;

motor.registrarEntidad({
  area: 'prueba',
  id: 'proyecto',
  etiqueta: 'el proyecto',
  coleccion: COLECCION,
  campos: {
    nombre: { tipo: 'texto', etiqueta: 'El nombre', obligatorio: true },
    estado: { tipo: 'enum', etiqueta: 'El estado', valores: ['Activo', 'Pausado'] },
    valor: { tipo: 'monto', etiqueta: 'El valor' },
    codigo: { tipo: 'texto', etiqueta: 'El código' },
    secreto: { tipo: 'texto', etiqueta: 'El secreto' },
  },
  editables: ['nombre', 'estado', 'valor'],
  sensibles: ['secreto'],
  operaciones: ['crear', 'editar', 'eliminar'],
  permiso: (_op, permisos) => (permisos.roles.includes('editor') ? null : 'No tienes permiso para este proyecto.'),
  crear: async (valores, { actor }) => (await bd().collection(COLECCION).add({ ...valores, creadoPor: actor })).id,
  editar: async (id, cambios) => { await bd().collection(COLECCION).doc(id).update(cambios); },
  eliminar: async (id) => { await bd().collection(COLECCION).doc(id).delete(); },
  duplicados: async (valores, { id }) => {
    if (!valores.nombre) return [];
    const snap = await bd().collection(COLECCION).where('nombre', '==', valores.nombre).get();
    return snap.docs.filter((d) => d.id !== id).map((d) => `«${d.data().nombre}» (${d.id})`);
  },
  dependencias: async (id) => (id === 'con-tareas' ? ['Tiene 2 tareas que también se eliminarán.'] : []),
  etiquetaRegistro: (d) => `«${d.nombre}»`,
  resumenRegistro: (d) => [`Nombre: ${d.nombre}`, `Estado: ${d.estado || '(sin estado)'}`],
});

const proyecto = (id, datos) => env.poner(COLECCION, id, datos);
const proyectos = () => env.todos(COLECCION);
const auditoria = () => env.todos('chatbot_auditoria');
const ctx = {};

beforeEach(() => {
  env.limpiarTodo();
});

describe('crear: propone con la vista previa y no escribe nada', () => {
  test('una propuesta válida trae todos los datos, pide una sola confirmación y no crea el registro', async () => {
    const r = await motor.ejecutarHerramientaEscritura({ area: 'prueba', nombre: 'crear_registro', args: { entidad: 'proyecto', datos: '{"nombre":"Portal Norte","estado":"activo"}' }, permisos: EDITOR, contexto: ctx });
    assert.equal(r.ok, true);
    assert.equal(r.accion.etapa, 'crear');
    assert.equal(r.accion.peligrosa, false);
    assert.equal(r.accion.botonOk, 'Confirmar creación');
    assert.deepEqual(r.accion.datos, { nombre: 'Portal Norte', estado: 'Activo' }, 'el enum se guarda con el valor del CRM');
    assert.match(r.accion.resumen, /Portal Norte/);
    assert.equal(proyectos().length, 0, 'proponer no escribe');
  });

  test('un campo obligatorio que falta se rechaza y se avisa de lo que falta', async () => {
    const r = await motor.ejecutarHerramientaEscritura({ area: 'prueba', nombre: 'crear_registro', args: { entidad: 'proyecto', datos: '{"estado":"Activo"}' }, permisos: EDITOR, contexto: ctx });
    assert.match(r.error, /Falta El nombre\./);
    assert.equal(r.accion, undefined);
  });

  test('un registro que ya existe (duplicado) no se crea otra vez', async () => {
    proyecto('p1', { nombre: 'Portal Norte', estado: 'Activo' });
    const r = await motor.ejecutarHerramientaEscritura({ area: 'prueba', nombre: 'crear_registro', args: { entidad: 'proyecto', datos: '{"nombre":"Portal Norte"}' }, permisos: EDITOR, contexto: ctx });
    assert.match(r.error, /Ya existe el proyecto/);
    assert.match(r.error, /«Portal Norte» \(p1\)/);
  });

  test('sin permiso no se propone nada, aunque los datos sean correctos', async () => {
    const r = await motor.ejecutarHerramientaEscritura({ area: 'prueba', nombre: 'crear_registro', args: { entidad: 'proyecto', datos: '{"nombre":"X"}' }, permisos: LECTOR, contexto: ctx });
    assert.equal(r.error, 'No tienes permiso para este proyecto.');
  });

  test('los datos que no son un objeto JSON se rechazan con una indicación clara', async () => {
    const r = await motor.ejecutarHerramientaEscritura({ area: 'prueba', nombre: 'crear_registro', args: { entidad: 'proyecto', datos: 'no es json' }, permisos: EDITOR, contexto: ctx });
    assert.match(r.error, /no son un objeto JSON válido/);
  });

  test('un tipo de registro que el área no escribe se rechaza', async () => {
    const r = await motor.ejecutarHerramientaEscritura({ area: 'otra', nombre: 'crear_registro', args: { entidad: 'proyecto', datos: '{}' }, permisos: EDITOR, contexto: ctx });
    assert.match(r.error, /no se puede trabajar con «proyecto»/);
  });

  test('al confirmar se crea el registro y queda en la auditoría (sin el dato sensible)', async () => {
    const r = await motor.ejecutarHerramientaEscritura({ area: 'prueba', nombre: 'crear_registro', args: { entidad: 'proyecto', datos: '{"nombre":"Portal Norte","secreto":"abc"}' }, permisos: EDITOR, contexto: ctx });
    assert.equal(r.accion.datos.secreto, 'abc', 'la propuesta sí guarda el campo, pero el resumen no lo muestra');
    assert.doesNotMatch(r.accion.resumen, /abc/);
    const texto = await motor.ejecutar(r.accion, EDITOR, ctx);
    assert.match(texto, /creé/);
    assert.equal(proyectos().length, 1);
    assert.equal(proyectos()[0].creadoPor, EDITOR.email);
    const [registro] = auditoria();
    assert.equal(registro.operacion, 'crear');
    assert.equal(registro.actor, EDITOR.email);
    assert.equal(registro.despues.secreto, undefined, 'el campo sensible nunca entra en la auditoría');
  });
});

describe('editar: primero el registro, después el campo, y al final una confirmación', () => {
  test('sin campo, propone confirmar el registro y no cambia nada', async () => {
    proyecto('p1', { nombre: 'Portal Norte', estado: 'Activo' });
    const r = await motor.ejecutarHerramientaEscritura({ area: 'prueba', nombre: 'editar_registro', args: { entidad: 'proyecto', id: 'p1' }, permisos: EDITOR, contexto: ctx });
    assert.equal(r.accion.etapa, 'seleccion');
    assert.equal(r.accion.botonOk, 'Sí, es este');
    assert.match(r.accion.resumen, /¿Es este el registro correcto\?/);
    assert.equal(proyectos()[0].estado, 'Activo');
  });

  test('confirmar el registro guarda la selección y pregunta qué campo cambiar', async () => {
    proyecto('p1', { nombre: 'Portal Norte', estado: 'Activo' });
    const seleccion = (await motor.ejecutarHerramientaEscritura({ area: 'prueba', nombre: 'editar_registro', args: { entidad: 'proyecto', id: 'p1' }, permisos: EDITOR, contexto: ctx })).accion;
    const paso = await motor.avanzar(seleccion, EDITOR, ctx);
    assert.match(paso.texto, /¿Qué campo quieres cambiar y a qué valor\?/);
    assert.equal(proyectos()[0].estado, 'Activo', 'confirmar el registro todavía no cambia nada');
  });

  test('con el registro confirmado, un campo y un valor válidos proponen el cambio con su última confirmación', async () => {
    proyecto('p1', { nombre: 'Portal Norte', estado: 'Activo' });
    await motor.avanzar((await motor.ejecutarHerramientaEscritura({ area: 'prueba', nombre: 'editar_registro', args: { entidad: 'proyecto', id: 'p1' }, permisos: EDITOR, contexto: ctx })).accion, EDITOR, ctx);
    const r = await motor.ejecutarHerramientaEscritura({ area: 'prueba', nombre: 'editar_registro', args: { entidad: 'proyecto', id: 'p1', campo: 'estado', valor: 'pausado' }, permisos: EDITOR, contexto: ctx });
    assert.equal(r.accion.etapa, 'cambio');
    assert.equal(r.accion.valorAnterior, 'Activo');
    assert.equal(r.accion.valorNuevo, 'Pausado');
    assert.equal(r.accion.botonOk, 'Confirmar cambio');
    assert.match(r.accion.resumen, /«El estado» de «Activo» a «Pausado»/, 'la última confirmación recuerda lo pedido');
    assert.equal(proyectos()[0].estado, 'Activo', 'proponer el cambio no lo aplica');
  });

  test('sin haber confirmado el registro, un cambio de campo vuelve a pedir la confirmación del registro', async () => {
    proyecto('p1', { nombre: 'Portal Norte', estado: 'Activo' });
    const r = await motor.ejecutarHerramientaEscritura({ area: 'prueba', nombre: 'editar_registro', args: { entidad: 'proyecto', id: 'p1', campo: 'estado', valor: 'Pausado' }, permisos: EDITOR, contexto: ctx });
    assert.equal(r.accion.etapa, 'seleccion', 'nunca se cambia un registro sin confirmar que es ese');
  });

  test('una selección confirmada por otra persona no sirve para esta', async () => {
    proyecto('p1', { nombre: 'Portal Norte', estado: 'Activo' });
    await motor.avanzar((await motor.ejecutarHerramientaEscritura({ area: 'prueba', nombre: 'editar_registro', args: { entidad: 'proyecto', id: 'p1' }, permisos: EDITOR, contexto: ctx })).accion, EDITOR, ctx);
    const r = await motor.ejecutarHerramientaEscritura({ area: 'prueba', nombre: 'editar_registro', args: { entidad: 'proyecto', id: 'p1', campo: 'estado', valor: 'Pausado' }, permisos: OTRO_EDITOR, contexto: ctx });
    assert.equal(r.accion.etapa, 'seleccion');
  });

  test('un campo que no es editable se rechaza y se dicen cuáles sí', async () => {
    proyecto('p1', { nombre: 'Portal Norte', estado: 'Activo', codigo: 'A1' });
    await motor.avanzar((await motor.ejecutarHerramientaEscritura({ area: 'prueba', nombre: 'editar_registro', args: { entidad: 'proyecto', id: 'p1' }, permisos: EDITOR, contexto: ctx })).accion, EDITOR, ctx);
    const r = await motor.ejecutarHerramientaEscritura({ area: 'prueba', nombre: 'editar_registro', args: { entidad: 'proyecto', id: 'p1', campo: 'codigo', valor: 'B2' }, permisos: EDITOR, contexto: ctx });
    assert.match(r.error, /No se puede cambiar «codigo»\. Campos que sí puedes cambiar: El nombre, El estado, El valor/);
  });

  test('un enum con un valor que no existe devuelve las opciones válidas', async () => {
    proyecto('p1', { nombre: 'Portal Norte', estado: 'Activo' });
    await motor.avanzar((await motor.ejecutarHerramientaEscritura({ area: 'prueba', nombre: 'editar_registro', args: { entidad: 'proyecto', id: 'p1' }, permisos: EDITOR, contexto: ctx })).accion, EDITOR, ctx);
    const r = await motor.ejecutarHerramientaEscritura({ area: 'prueba', nombre: 'editar_registro', args: { entidad: 'proyecto', id: 'p1', campo: 'estado', valor: 'Suspendido' }, permisos: EDITOR, contexto: ctx });
    assert.match(r.error, /debe ser uno de: Activo, Pausado/);
  });

  test('un valor igual al actual no propone nada', async () => {
    proyecto('p1', { nombre: 'Portal Norte', estado: 'Activo' });
    await motor.avanzar((await motor.ejecutarHerramientaEscritura({ area: 'prueba', nombre: 'editar_registro', args: { entidad: 'proyecto', id: 'p1' }, permisos: EDITOR, contexto: ctx })).accion, EDITOR, ctx);
    const r = await motor.ejecutarHerramientaEscritura({ area: 'prueba', nombre: 'editar_registro', args: { entidad: 'proyecto', id: 'p1', campo: 'estado', valor: 'activo' }, permisos: EDITOR, contexto: ctx });
    assert.match(r.error, /ya tiene ese valor/);
  });

  test('un cambio que repetiría un nombre existente se rechaza', async () => {
    proyecto('p1', { nombre: 'Portal Norte', estado: 'Activo' });
    proyecto('p2', { nombre: 'Portal Sur', estado: 'Activo' });
    await motor.avanzar((await motor.ejecutarHerramientaEscritura({ area: 'prueba', nombre: 'editar_registro', args: { entidad: 'proyecto', id: 'p2' }, permisos: EDITOR, contexto: ctx })).accion, EDITOR, ctx);
    const r = await motor.ejecutarHerramientaEscritura({ area: 'prueba', nombre: 'editar_registro', args: { entidad: 'proyecto', id: 'p2', campo: 'nombre', valor: 'Portal Norte' }, permisos: EDITOR, contexto: ctx });
    assert.match(r.error, /repetiría un dato que ya existe/);
  });

  test('confirmar el cambio lo aplica y lo deja en la auditoría con el valor anterior y el nuevo', async () => {
    proyecto('p1', { nombre: 'Portal Norte', estado: 'Activo' });
    await motor.avanzar((await motor.ejecutarHerramientaEscritura({ area: 'prueba', nombre: 'editar_registro', args: { entidad: 'proyecto', id: 'p1' }, permisos: EDITOR, contexto: ctx })).accion, EDITOR, ctx);
    const cambio = (await motor.ejecutarHerramientaEscritura({ area: 'prueba', nombre: 'editar_registro', args: { entidad: 'proyecto', id: 'p1', campo: 'estado', valor: 'Pausado' }, permisos: EDITOR, contexto: ctx })).accion;
    const texto = await motor.ejecutar(cambio, EDITOR, ctx);
    assert.equal(proyectos()[0].estado, 'Pausado');
    assert.equal(texto, cambio.exito);
    const [registro] = auditoria();
    assert.equal(registro.operacion, 'editar');
    assert.deepEqual(registro.antes, { estado: 'Activo' });
    assert.deepEqual(registro.cambios, { estado: 'Pausado' });
  });

  test('si el valor cambió entre la propuesta y la confirmación, no se aplica', async () => {
    proyecto('p1', { nombre: 'Portal Norte', estado: 'Activo' });
    await motor.avanzar((await motor.ejecutarHerramientaEscritura({ area: 'prueba', nombre: 'editar_registro', args: { entidad: 'proyecto', id: 'p1' }, permisos: EDITOR, contexto: ctx })).accion, EDITOR, ctx);
    const cambio = (await motor.ejecutarHerramientaEscritura({ area: 'prueba', nombre: 'editar_registro', args: { entidad: 'proyecto', id: 'p1', campo: 'estado', valor: 'Pausado' }, permisos: EDITOR, contexto: ctx })).accion;
    proyecto('p1', { nombre: 'Portal Norte', estado: 'Pausado' });
    await assert.rejects(motor.ejecutar(cambio, EDITOR, ctx), /cambió a «Pausado» desde que se propuso/);
  });

  test('un cambio de editar no se confirma con un permiso que ya no tiene la persona', async () => {
    proyecto('p1', { nombre: 'Portal Norte', estado: 'Activo' });
    await motor.avanzar((await motor.ejecutarHerramientaEscritura({ area: 'prueba', nombre: 'editar_registro', args: { entidad: 'proyecto', id: 'p1' }, permisos: EDITOR, contexto: ctx })).accion, EDITOR, ctx);
    const cambio = (await motor.ejecutarHerramientaEscritura({ area: 'prueba', nombre: 'editar_registro', args: { entidad: 'proyecto', id: 'p1', campo: 'estado', valor: 'Pausado' }, permisos: EDITOR, contexto: ctx })).accion;
    await assert.rejects(motor.ejecutar(cambio, LECTOR, ctx), /No tienes permiso para este proyecto/);
    assert.equal(proyectos()[0].estado, 'Activo');
  });
});

describe('eliminar: dos confirmaciones, la segunda con la advertencia de que no hay vuelta atrás', () => {
  test('la primera propuesta avisa de las dependencias y no borra nada', async () => {
    proyecto('con-tareas', { nombre: 'Portal Norte', estado: 'Activo' });
    const r = await motor.ejecutarHerramientaEscritura({ area: 'prueba', nombre: 'eliminar_registro', args: { entidad: 'proyecto', id: 'con-tareas' }, permisos: EDITOR, contexto: ctx });
    assert.equal(r.accion.etapa, 'confirmar_1');
    assert.equal(r.accion.peligrosa, true);
    assert.match(r.accion.resumen, /Tiene 2 tareas que también se eliminarán/);
    assert.match(r.accion.resumen, /primera de dos confirmaciones/);
    assert.equal(proyectos().length, 1);
  });

  test('confirmar la primera abre la última confirmación, que advierte que no hay vuelta atrás', async () => {
    proyecto('p1', { nombre: 'Portal Norte', estado: 'Activo' });
    const primera = (await motor.ejecutarHerramientaEscritura({ area: 'prueba', nombre: 'eliminar_registro', args: { entidad: 'proyecto', id: 'p1' }, permisos: EDITOR, contexto: ctx })).accion;
    const paso = await motor.avanzar(primera, EDITOR, ctx);
    assert.equal(paso.siguiente.etapa, 'confirmar_2');
    // Cabe en los 20 caracteres de un botón de WhatsApp (si no, Meta lo corta y queda «Sí, eliminar definit»).
    assert.equal(paso.siguiente.botonOk, 'Sí, eliminar');
    assert.ok(paso.siguiente.botonOk.length <= 20);
    assert.match(paso.siguiente.resumen, /ÚLTIMA CONFIRMACIÓN/);
    assert.match(paso.siguiente.resumen, /no tiene vuelta atrás/);
    assert.equal(proyectos().length, 1, 'todavía no se borra');
  });

  test('la segunda confirmación borra el registro y deja la auditoría', async () => {
    proyecto('p1', { nombre: 'Portal Norte', estado: 'Activo' });
    const primera = (await motor.ejecutarHerramientaEscritura({ area: 'prueba', nombre: 'eliminar_registro', args: { entidad: 'proyecto', id: 'p1' }, permisos: EDITOR, contexto: ctx })).accion;
    const ultima = (await motor.avanzar(primera, EDITOR, ctx)).siguiente;
    const texto = await motor.ejecutar(ultima, EDITOR, ctx);
    assert.equal(proyectos().length, 0);
    assert.equal(texto, ultima.exito);
    const [registro] = auditoria();
    assert.equal(registro.operacion, 'eliminar');
    assert.equal(registro.antes.nombre, 'Portal Norte');
  });

  test('si el registro cambió entre las dos confirmaciones, no se borra', async () => {
    proyecto('p1', { nombre: 'Portal Norte', estado: 'Activo' });
    const primera = (await motor.ejecutarHerramientaEscritura({ area: 'prueba', nombre: 'eliminar_registro', args: { entidad: 'proyecto', id: 'p1' }, permisos: EDITOR, contexto: ctx })).accion;
    const ultima = (await motor.avanzar(primera, EDITOR, ctx)).siguiente;
    proyecto('p1', { nombre: 'Portal Norte', estado: 'Pausado' });
    await assert.rejects(motor.ejecutar(ultima, EDITOR, ctx), /cambió desde que se propuso la eliminación/);
    assert.equal(proyectos().length, 1);
  });

  test('sin permiso no se propone la eliminación', async () => {
    proyecto('p1', { nombre: 'Portal Norte', estado: 'Activo' });
    const r = await motor.ejecutarHerramientaEscritura({ area: 'prueba', nombre: 'eliminar_registro', args: { entidad: 'proyecto', id: 'p1' }, permisos: LECTOR, contexto: ctx });
    assert.equal(r.error, 'No tienes permiso para este proyecto.');
  });

  test('un registro que no existe devuelve error', async () => {
    const r = await motor.ejecutarHerramientaEscritura({ area: 'prueba', nombre: 'eliminar_registro', args: { entidad: 'proyecto', id: 'nada' }, permisos: EDITOR, contexto: ctx });
    assert.match(r.error, /No existe el proyecto con ese id/);
  });
});

describe('reglas de registro y de permisos', () => {
  test('una entidad sin todas sus piezas no se registra: un registro a medias no llega a producción', () => {
    assert.throws(() => motor.registrarEntidad({ area: 'x', id: 'y', operaciones: ['crear'] }), /Entidad x:y sin/);
  });

  test('una operación desconocida no se registra', () => {
    assert.throws(() => motor.registrarEntidad({
      area: 'x', id: 'z', etiqueta: 'z', coleccion: 'z', campos: {}, operaciones: ['borrar_todo'], permiso: () => null, crear: async () => '', editar: async () => {},
      eliminar: async () => {}, duplicados: async () => [], dependencias: async () => [], etiquetaRegistro: () => '', resumenRegistro: () => [],
    }), /Operación no válida/);
  });

  test('escriturasPermitidas solo lista lo que la persona puede hacer, con sus operaciones', () => {
    const editor = motor.escriturasPermitidas('prueba', EDITOR, ctx).find((e) => e.entidad === 'proyecto');
    assert.deepEqual([editor.crear, editor.editar, editor.eliminar], [true, true, true]);
    assert.equal(motor.escriturasPermitidas('prueba', LECTOR, ctx).length, 0, 'un lector no ve nada que escribir');
  });

  test('un tipo de herramienta desconocido se rechaza', async () => {
    const r = await motor.ejecutarHerramientaEscritura({ area: 'prueba', nombre: 'borrar_todo', args: {}, permisos: EDITOR, contexto: ctx });
    assert.match(r.error, /Herramienta de escritura desconocida/);
  });
});

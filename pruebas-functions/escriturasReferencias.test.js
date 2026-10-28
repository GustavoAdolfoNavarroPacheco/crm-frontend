// Campos que piden OTRO registro (la empresa de un proyecto, el candidato de una postulación…), búsquedas que devuelven el id para
// editar o eliminar, y los enlaces a la pantalla cuando el chat no puede hacer algo. Se prueba el camino real: la herramienta del
// modelo, con los mismos datos que vería el servidor.
const { test, describe, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const env = require('./_entorno');

const escrituras = env.cargar('asistenteAreas/escrituras/index.js');
const nucleo = env.cargar('asistenteAreas/nucleo.js');
const manual = env.cargar('asistenteAreas/escrituras/manual.js');
const { areaPorId } = env.cargar('asistenteAreas/registro.js');
const tl = env.cargar('techLeapAssistant.js');

const FS = areaPorId('fullservice');
const PERM_FS = { email: 'fs@campuslands.test', nombre: 'Gabriela', roles: ['fullservice'], usuario: {} };
const PERM_LIDER = { email: 'lider@campuslands.test', nombre: 'Líder', roles: ['tech-leap'], funcion: 'Líderes' };

const proponer = (area, nombre, args, permisos, contexto = {}) => nucleo.ejecutarHerramienta(area, nombre, args, contexto, permisos);

beforeEach(() => {
  env.limpiarTodo();
});

describe('campos que piden otro registro', () => {
  beforeEach(() => {
    env.poner('empresas', 'e1', { nombre: 'TEST COMPANY S.A.S.', nit: '900123456' });
  });

  test('el nombre que dijo la persona («Test Company») se resuelve a la única empresa que coincide, y la propuesta guarda su id', async () => {
    const r = await proponer(FS, 'crear_registro', {
      entidad: 'proyecto',
      datos: '{"nombre":"Wp Test Project","empresaId":"Test Company","estado":"negociacion","valorAproximado":"60000000"}',
    }, PERM_FS);
    assert.ok(r.accion, r.error);
    assert.equal(r.accion.datos.empresaId, 'e1');
    assert.equal(r.accion.datos.estado, 'negociación', 'el estado se guarda con su valor exacto del CRM');
    assert.match(r.accion.resumen, /Empresa: TEST COMPANY S\.A\.S\./, 'la vista previa muestra la empresa real, no lo que se escribió');
  });

  test('el NIT también identifica a la empresa', async () => {
    const r = await proponer(FS, 'crear_registro', { entidad: 'proyecto', datos: '{"nombre":"Portal","empresaId":"900.123.456"}' }, PERM_FS);
    assert.ok(r.accion, r.error);
    assert.equal(r.accion.datos.empresaId, 'e1');
  });

  test('el id que devolvió la búsqueda también sirve', async () => {
    const r = await proponer(FS, 'crear_registro', { entidad: 'proyecto', datos: '{"nombre":"Portal","empresaId":"e1"}' }, PERM_FS);
    assert.ok(r.accion, r.error);
    assert.equal(r.accion.datos.empresaId, 'e1');
  });

  test('un nombre que coincide con varias empresas no elige: lista las coincidencias con su id y no propone nada', async () => {
    env.poner('empresas', 'e2', { nombre: 'TEST COMPANY LTDA' });
    const r = await proponer(FS, 'crear_registro', { entidad: 'proyecto', datos: '{"nombre":"Portal","empresaId":"Test Company"}' }, PERM_FS);
    assert.equal(r.accion, undefined);
    assert.match(r.error, /Hay varias coincidencias para la empresa «Test Company»/);
    assert.match(r.error, /\(id: e1\)/);
    assert.match(r.error, /\(id: e2\)/);
  });

  test('una empresa que no existe se explica y no se propone nada', async () => {
    const r = await proponer(FS, 'crear_registro', { entidad: 'proyecto', datos: '{"nombre":"Portal","empresaId":"Empresa Fantasma"}' }, PERM_FS);
    assert.equal(r.accion, undefined);
    assert.match(r.error, /No encontré la empresa «Empresa Fantasma»/);
    assert.match(r.error, /Pregúntale a la persona/);
  });

  test('un candidato dado por nombre ambiguo no muestra los nombres de los candidatos (dato personal, G-04)', async () => {
    env.poner('tech_leap_candidatos', 'c1', { nombreCompleto: 'Ana Gómez' });
    env.poner('tech_leap_candidatos', 'c2', { nombreCompleto: 'Ana Pérez' });
    env.poner('tech_leap_vacantes', 'v1', { titulo: 'Desarrollador', oportunidadId: 'o1', estado: 'abierta' });
    const r = await tl.ejecutarHerramienta('crear_registro', { entidad: 'postulacion', datos: '{"candidatoId":"Ana","vacanteId":"v1"}' }, PERM_LIDER);
    assert.equal(r.accion, undefined);
    assert.match(r.error, /Hay varias coincidencias para el candidato «Ana»/);
    assert.doesNotMatch(r.error, /Gómez|Pérez/);
  });
});

describe('búsquedas: cada fila trae su id para editar o eliminar', () => {
  test('buscar_proyectos devuelve el id del proyecto (sin él no se puede proponer ni editar ni eliminar)', async () => {
    env.poner('empresas', 'e1', { nombre: 'Acme' });
    env.poner('proyectos', 'p1', { nombre: 'Portal Norte', empresaId: 'e1', estado: 'activo', valorAproximado: 360000000 });
    const lista = await nucleo.ejecutarHerramienta(FS, 'buscar_proyectos', { texto: 'Portal' }, {}, PERM_FS);
    assert.equal(lista.mostrados[0].id, 'p1');
    assert.equal(lista.mostrados[0].nombre, 'Portal Norte');
  });

  test('buscar_empresas devuelve el id de la empresa', async () => {
    env.poner('empresas', 'e1', { nombre: 'Acme', nit: '900123456' });
    const lista = await nucleo.ejecutarHerramienta(FS, 'buscar_empresas', { texto: 'Acme' }, {}, PERM_FS);
    assert.equal(lista.mostrados[0].id, 'e1');
  });

  test('con el id de la búsqueda, editar un proyecto llega al paso de confirmar el registro', async () => {
    env.poner('empresas', 'e1', { nombre: 'Acme' });
    env.poner('proyectos', 'p1', { nombre: 'Portal Norte', empresaId: 'e1', estado: 'activo', valorAproximado: 360000000 });
    const r = await proponer(FS, 'editar_registro', { entidad: 'proyecto', id: 'p1' }, PERM_FS);
    assert.equal(r.accion.etapa, 'seleccion', r.error);
    assert.equal(r.accion.id, 'p1');
  });
});

describe('lo que el chat no hace: se dice y se da el enlace', () => {
  test('editar una empresa desde el chat se explica con el enlace a su pantalla', async () => {
    env.poner('empresas', 'e1', { nombre: 'Acme' });
    const r = await proponer(FS, 'editar_registro', { entidad: 'empresa', id: 'e1' }, PERM_FS);
    assert.match(r.error, /Desde el chat no se puede editar la empresa\./);
    assert.match(r.error, /https:\/\/fullservices-crm\.web\.app\/empresas/);
  });

  test('crear un cliente desde el chat se explica con el enlace a Clientes', async () => {
    const r = await proponer(FS, 'crear_registro', { entidad: 'cliente', datos: '{"nombre":"Ana"}' }, PERM_FS);
    assert.match(r.error, /Desde el chat no se puede crear/);
    assert.match(r.error, /https:\/\/fullservices-crm\.web\.app\/clientes/);
  });

  test('cambiar el monto de una factura (un campo que el chat no cambia) da el enlace a Facturación', async () => {
    env.poner('empresas', 'e1', { nombre: 'Acme' });
    env.poner('facturas', 'f1', { numeroFactura: 'FV-1', empresaId: 'e1', empresaNombre: 'Acme', valorTotal: 1000 });
    const sel = await proponer(FS, 'editar_registro', { entidad: 'factura', id: 'f1' }, PERM_FS);
    await escrituras.avanzar(sel.accion, PERM_FS, {});
    const r = await proponer(FS, 'editar_registro', { entidad: 'factura', id: 'f1', campo: 'monto', valor: '5000' }, PERM_FS);
    assert.match(r.error, /No se puede cambiar «monto»/);
    assert.match(r.error, /https:\/\/fullservices-crm\.web\.app\/fullservice\/facturacion/);
  });

  test('el prompt de un área lleva qué no puede hacer y el enlace; un área sin límites no lleva nada', () => {
    const lineas = manual.lineasManual('fullservice');
    assert.match(lineas, /No puedes editar una empresa\. Enlace: https:\/\/fullservices-crm\.web\.app\/empresas/);
    assert.equal(manual.lineasManual('hubux'), '');
  });
});

describe('eliminar y editar localizan el registro aunque el dato venga imperfecto', () => {
  const eliminar = (id) => proponer(FS, 'eliminar_registro', { entidad: 'proyecto', id }, PERM_FS);

  test('un proyecto que guardó dentro un campo «id» distinto del real: la búsqueda devuelve el id REAL y eliminarlo funciona', async () => {
    env.poner('proyectos', 'p-real', { id: 'otro-id-viejo', nombre: 'Test Project', estado: 'activo', valorAproximado: 100000000 });
    const lista = await nucleo.ejecutarHerramienta(FS, 'buscar_proyectos', { texto: 'Test Project' }, {}, PERM_FS);
    assert.equal(lista.mostrados[0].id, 'p-real');
    const r = await eliminar(lista.mostrados[0].id);
    assert.ok(r.accion, r.error);
    assert.equal(r.accion.id, 'p-real');
  });

  test('si el modelo pasa el nombre en vez del id y hay un solo proyecto con ese nombre, se usa ese (con su id real)', async () => {
    env.poner('proyectos', 'p1', { nombre: 'Test Project', estado: 'activo' });
    const r = await eliminar('Test Project');
    assert.ok(r.accion, r.error);
    assert.equal(r.accion.id, 'p1');
    assert.equal(r.accion.etapa, 'confirmar_1');
  });

  test('si el nombre coincide con varios proyectos no elige: pide cuál, con sus ids', async () => {
    env.poner('proyectos', 'p1', { nombre: 'Test Project' });
    env.poner('proyectos', 'p2', { nombre: 'test project' });
    const r = await eliminar('Test Project');
    assert.equal(r.accion, undefined);
    assert.match(r.error, /Hay varios registros con ese nombre/);
    assert.match(r.error, /\(id: p1\)/);
  });

  test('un id que no existe y no es un nombre conocido se explica sin proponer nada', async () => {
    env.poner('proyectos', 'p1', { nombre: 'Portal' });
    const r = await eliminar('xyz-inventado');
    assert.equal(r.accion, undefined);
    assert.match(r.error, /No existe el proyecto con ese id\. Usa el id que devolvió la búsqueda/);
  });
});

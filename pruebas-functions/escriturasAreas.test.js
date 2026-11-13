// Escrituras del asistente por área (crear, editar y eliminar) de punta a punta: la herramienta del modelo propone, la persona confirma
// (con los pasos que correspondan) y el registro cambia en Firestore con sus efectos (historial, notificaciones, auditoría).
// Las reglas de negocio de cada entidad se prueban aquí con el camino real. DeepSeek no interviene: se llama a la herramienta igual que
// lo haría el modelo.
const { test, describe, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const env = require('./_entorno');

const escrituras = env.cargar('asistenteAreas/escrituras/index.js');
const nucleo = env.cargar('asistenteAreas/nucleo.js');
const { areaPorId } = env.cargar('asistenteAreas/registro.js');
const { hoyISO, sumarDias } = env.cargar('asistenteAreas/comun.js');
const tl = env.cargar('techLeapAssistant.js');

const FS = areaPorId('fullservice');
const IA = areaPorId('ia-academy');
const HUBUX = areaPorId('hubux');

const PERM_FS = { email: 'fs@campuslands.test', nombre: 'Gabriela', roles: ['fullservice'], usuario: {} };
const PERM_IA_ADMIN = { email: 'ia@campuslands.test', nombre: 'Admin IA', roles: ['ia-academy'], usuario: {} };
const PERM_IA_TRAINER = { email: 'jorge@campuslands.test', nombre: 'Jorge', roles: ['ia-academy'], usuario: {} };
const CONTEXTO_ADMIN = { restringido: false, trainerNombre: null };
const CONTEXTO_TRAINER = { restringido: true, trainerNombre: 'Jorge Cristancho' };
const PERM_HUBUX = { email: 'hubux@campuslands.test', nombre: 'Hubux', roles: ['hubux'], usuario: {} };
const PERM_LIDER = { email: 'lider@campuslands.test', nombre: 'Líder', roles: ['tech-leap'], funcion: 'Líderes' };
const PERM_COMERCIAL = { email: 'comercial@campuslands.test', nombre: 'Comercial', roles: ['tech-leap'], funcion: 'Comercial' };
const PERM_OPERATIVO = { email: 'operativo@campuslands.test', nombre: 'Operativo', roles: ['tech-leap'], funcion: 'Operativo' };

/** Lo que llama el modelo: la herramienta del área (o de Tech Leap). Devuelve { ok, accion } o { error }. */
const proponer = (area, nombre, args, permisos, contexto = {}) => nucleo.ejecutarHerramienta(area, nombre, args, contexto, permisos);
const proponerTL = (nombre, args, permisos) => tl.ejecutarHerramienta(nombre, args, permisos);

/** Lo que hace el servidor cuando la persona pulsa Confirmar en cada etapa. Devuelve el texto de éxito. */
async function confirmar(accion, permisos, contexto = {}) {
  if (accion.operacion === 'editar' && accion.etapa === 'seleccion') return (await escrituras.avanzar(accion, permisos, contexto)).texto;
  if (accion.operacion === 'eliminar' && accion.etapa === 'confirmar_1') {
    return confirmar((await escrituras.avanzar(accion, permisos, contexto)).siguiente, permisos, contexto);
  }
  return escrituras.ejecutar(accion, permisos, contexto);
}

/** El registro se elige y se confirma (paso 1 de editar). Después se propone el cambio. */
async function elegirRegistro(area, entidad, id, permisos, contexto = {}) {
  const r = await proponer(area, 'editar_registro', { entidad, id }, permisos, contexto);
  assert.equal(r.accion.etapa, 'seleccion', r.error);
  await escrituras.avanzar(r.accion, permisos, contexto);
}

/** Igual que elegirRegistro, pero por la herramienta de Tech Leap. */
async function elegirRegistroTL(entidad, id, permisos) {
  const r = await proponerTL('editar_registro', { entidad, id }, permisos);
  assert.equal(r.accion.etapa, 'seleccion', r.error);
  await escrituras.avanzar(r.accion, permisos, {});
}

beforeEach(() => {
  env.limpiarTodo();
  env.poner('empresas', 'e1', { nombre: 'Acme', razonSocial: 'Acme SAS', nit: '900123456' });
  env.poner('comerciales', 'c1', { nombre: 'Ana' });
  env.poner('lineas', 'l1', { nombre: 'Software' });
});

describe('FullService: proyectos, facturas, recaudos, empresas y clientes', () => {
  test('la herramienta de crear ofrece solo las entidades que se pueden crear, con sus campos', () => {
    const crear = FS.herramientas.find((h) => h.function.name === 'crear_registro').function.parameters.properties.entidad.enum;
    assert.deepEqual(crear.sort(), ['empresa', 'factura', 'proyecto', 'recaudo']);
    const eliminar = FS.herramientas.find((h) => h.function.name === 'eliminar_registro').function.parameters.properties.entidad.enum;
    assert.ok(eliminar.includes('cliente'));
  });

  test('crear un proyecto: propone con la vista previa, valida el porcentaje y no escribe hasta confirmar', async () => {
    const r = await proponer(FS, 'crear_registro', { entidad: 'proyecto', datos: '{"nombre":"Portal Norte","empresaId":"e1","valorAproximado":"4500000","porcentajeCierre":"25"}' }, PERM_FS);
    assert.equal(r.accion.operacion, 'crear');
    assert.equal(r.accion.datos.valorAproximado, 4500000);
    assert.equal(r.accion.datos.porcentajeCierre, 25);
    assert.match(r.accion.resumen, /Portal Norte/);
    assert.equal(env.todos('proyectos').length, 0);
    const texto = await confirmar(r.accion, PERM_FS);
    assert.match(texto, /creé el proyecto/);
    const [proyecto] = env.todos('proyectos');
    assert.equal(proyecto.etapaActual, 'START');
    assert.equal(proyecto.faseActual, 'trazabilidad');
    assert.equal(proyecto.empresaNombre, 'Acme');
    assert.equal(proyecto.valorFinal, 0, 'el valor final lo fijan las fases, no el alta');
    assert.equal(env.todos('notificaciones')[0].tipo, 'proyecto_registro');
    assert.equal(env.todos('chatbot_auditoria')[0].operacion, 'crear');
  });

  test('un proyecto sin empresa existente, o con un nombre repetido en la misma empresa, no se propone', async () => {
    const sinEmpresa = await proponer(FS, 'crear_registro', { entidad: 'proyecto', datos: '{"nombre":"X Proyecto","empresaId":"nada"}' }, PERM_FS);
    assert.match(sinEmpresa.error, /La empresa indicada no existe/);
    env.poner('proyectos', 'p1', { nombre: 'Portal Norte', empresaId: 'e1' });
    const repetido = await proponer(FS, 'crear_registro', { entidad: 'proyecto', datos: '{"nombre":"portal  norte","empresaId":"e1"}' }, PERM_FS);
    assert.match(repetido.error, /Ya existe el proyecto/);
  });

  test('una factura: el número no puede repetirse, el comercial y la línea deben existir en el catálogo, y el total es cantidad × precio', async () => {
    env.poner('facturas', 'f0', { numeroFactura: 'F-100', empresaId: 'e1' });
    const repetida = await proponer(FS, 'crear_registro', { entidad: 'factura', datos: '{"numeroFactura":"F-100","empresaId":"e1","fecha":"2026-09-01","cantidad":"2","precioUnitario":"500000"}' }, PERM_FS);
    assert.match(repetida.error, /Ya existe la factura/);
    const sinComercial = await proponer(FS, 'crear_registro', { entidad: 'factura', datos: '{"numeroFactura":"F-101","empresaId":"e1","fecha":"2026-09-01","cantidad":"2","precioUnitario":"500000","comercial":"Pedro"}' }, PERM_FS);
    assert.match(sinComercial.error, /no es un comercial del catálogo/);
    const ok = await proponer(FS, 'crear_registro', { entidad: 'factura', datos: '{"numeroFactura":"F-101","empresaId":"e1","fecha":"1 sept 2026","cantidad":"2","precioUnitario":"500000","comercial":"Ana","linea":"Software"}' }, PERM_FS);
    assert.equal(ok.accion.datos.fecha, '2026-09-01', 'la fecha se normaliza');
    await confirmar(ok.accion, PERM_FS);
    const factura = env.todos('facturas').find((f) => f.numeroFactura === 'F-101');
    assert.equal(factura.valorTotal, 1000000);
    assert.equal(factura.empresaNombre, 'Acme');
  });

  test('un recaudo solo se propone contra una factura que exista', async () => {
    const sinFactura = await proponer(FS, 'crear_registro', { entidad: 'recaudo', datos: '{"numeroRecaudo":"R-1","numeroFactura":"F-999","fecha":"2026-09-01","valor":"400000"}' }, PERM_FS);
    assert.match(sinFactura.error, /No existe una factura con el número «F-999»/);
    env.poner('facturas', 'f1', { numeroFactura: 'F-1', empresaNombre: 'Acme', comercial: 'Ana', linea: 'Software' });
    const ok = await proponer(FS, 'crear_registro', { entidad: 'recaudo', datos: '{"numeroRecaudo":"R-1","numeroFactura":"F-1","fecha":"2026-09-01","valor":"400000"}' }, PERM_FS);
    await confirmar(ok.accion, PERM_FS);
    assert.equal(env.todos('recaudos')[0].empresaNombre, 'Acme');
  });

  test('una factura se edita en dos pasos: el registro, y después el número nuevo, que no puede repetir otra', async () => {
    env.poner('facturas', 'f1', { numeroFactura: 'F-1', empresaNombre: 'Acme', fecha: new Date('2026-09-01T00:00:00Z') });
    env.poner('facturas', 'f2', { numeroFactura: 'F-2', empresaNombre: 'Acme', fecha: new Date('2026-09-02T00:00:00Z') });
    await elegirRegistro(FS, 'factura', 'f1', PERM_FS);
    const repetido = await proponer(FS, 'editar_registro', { entidad: 'factura', id: 'f1', campo: 'numeroFactura', valor: 'F-2' }, PERM_FS);
    assert.match(repetido.error, /repetiría un dato que ya existe/);
    const cambio = await proponer(FS, 'editar_registro', { entidad: 'factura', id: 'f1', campo: 'numeroFactura', valor: 'F-3' }, PERM_FS);
    assert.equal(cambio.accion.etapa, 'cambio');
    assert.match(cambio.accion.resumen, /«Número de factura»|«El número de factura»/);
    await confirmar(cambio.accion, PERM_FS);
    assert.equal(env.leer('facturas', 'f1').numeroFactura, 'F-3');
  });

  test('una empresa se crea y se elimina desde el chat, pero NO se edita', async () => {
    const editar = await proponer(FS, 'editar_registro', { entidad: 'empresa', id: 'e1' }, PERM_FS);
    assert.match(editar.error, /no se puede editar la empresa/);
    const nitRepetido = await proponer(FS, 'crear_registro', { entidad: 'empresa', datos: '{"nombre":"Otra","razonSocial":"Otra SAS","nit":"900.123.456"}' }, PERM_FS);
    assert.match(nitRepetido.error, /el NIT ya está en «Acme»/);
    const nueva = await proponer(FS, 'crear_registro', { entidad: 'empresa', datos: '{"nombre":"Beta","razonSocial":"Beta SAS","nit":"800555777"}' }, PERM_FS);
    await confirmar(nueva.accion, PERM_FS);
    assert.equal(env.todos('empresas').length, 2);
    assert.equal(env.todos('notificaciones')[0].tipo, 'empresa_registro');
  });

  test('eliminar una empresa con proyectos se bloquea: no se dejan proyectos sin empresa', async () => {
    env.poner('proyectos', 'p1', { nombre: 'Portal', empresaId: 'e1' });
    const r = await proponer(FS, 'eliminar_registro', { entidad: 'empresa', id: 'e1' }, PERM_FS);
    assert.match(r.error, /quedarían sin empresa/);
    assert.ok(env.leer('empresas', 'e1'));
  });

  test('un cliente solo se elimina (crear y editar no se ofrecen), y sin referencias', async () => {
    env.poner('clientes', 'cl1', { nombre: 'Luis', empresaId: 'e1' });
    env.poner('proyectos', 'p1', { nombre: 'Portal', empresaId: 'e1', clienteId: 'cl1' });
    assert.match((await proponer(FS, 'crear_registro', { entidad: 'cliente', datos: '{"nombre":"X","empresaId":"e1"}' }, PERM_FS)).error, /no se puede crear/i);
    assert.match((await proponer(FS, 'editar_registro', { entidad: 'cliente', id: 'cl1' }, PERM_FS)).error, /no se puede editar/);
    assert.match((await proponer(FS, 'eliminar_registro', { entidad: 'cliente', id: 'cl1' }, PERM_FS)).error, /quedaría sin cliente/);
    env.poner('clientes', 'cl2', { nombre: 'Marta', empresaId: 'e1' });
    const ultima = await escrituras.avanzar((await proponer(FS, 'eliminar_registro', { entidad: 'cliente', id: 'cl2' }, PERM_FS)).accion, PERM_FS, {});
    assert.equal(ultima.siguiente.etapa, 'confirmar_2');
    await escrituras.ejecutar(ultima.siguiente, PERM_FS, {});
    assert.equal(env.leer('clientes', 'cl2'), undefined);
  });

  test('un proyecto, con la contabilidad (costo, margen) fuera del alcance del chat, no deja cambiar esos campos', async () => {
    env.poner('proyectos', 'p1', { nombre: 'Portal', empresaId: 'e1', estado: 'activo', costo: 900000 });
    await elegirRegistro(FS, 'proyecto', 'p1', PERM_FS);
    const r = await proponer(FS, 'editar_registro', { entidad: 'proyecto', id: 'p1', campo: 'costo', valor: '1' }, PERM_FS);
    assert.match(r.error, /No se puede cambiar «costo»/);
  });

  test('sin el rol de FullService no se propone nada', async () => {
    const r = await proponer(FS, 'crear_registro', { entidad: 'empresa', datos: '{"nombre":"X","razonSocial":"X SAS","nit":"123456"}' }, { email: 'x@y.co', roles: ['hubux'] });
    assert.match(r.error, /no puede modificar empresas/);
  });
});

describe('IA Academy: formaciones, sesiones y estudiantes', () => {
  const formacion = { nombre: 'IA para gerentes', tipoOrganizacion: 'Empresa', plan: 'Booster', dinero: '9000000', personasCapacidad: '20', horasTotales: '40', sesionesTotales: '8' };
  beforeEach(() => {
    env.poner('ia_academy_formaciones', 'fo1', { nombre: 'IA para gerentes', trainer: 'Jorge Cristancho', dinero: 9000000, personasCapacidad: 20, estado: 'Programada' });
    env.poner('ia_academy_formaciones', 'fo2', { nombre: 'IA para ventas', trainer: 'Laura Gómez', dinero: 4000000 });
  });

  test('una formación nueva empieza en Pendiente, sin cupos ni fechas, y no repite el nombre', async () => {
    const repetida = await proponer(IA, 'crear_registro', { entidad: 'formacion', datos: JSON.stringify({ ...formacion, nombre: 'ia  para  GERENTES' }) }, PERM_IA_ADMIN, CONTEXTO_ADMIN);
    assert.match(repetida.error, /Ya existe la formación/);
    const ok = await proponer(IA, 'crear_registro', { entidad: 'formacion', datos: JSON.stringify({ ...formacion, nombre: 'Datos para líderes', trainer: 'Juan Florez' }) }, PERM_IA_ADMIN, CONTEXTO_ADMIN);
    await confirmar(ok.accion, PERM_IA_ADMIN, CONTEXTO_ADMIN);
    const creada = env.todos('ia_academy_formaciones').find((f) => f.nombre === 'Datos para líderes');
    assert.equal(creada.estado, 'Pendiente');
    assert.equal(creada.personasActuales, 0);
    assert.equal(creada.fechaInicio, null);
  });

  test('un trainer no cambia el valor económico de una formación; un administrador sí', async () => {
    await elegirRegistro(IA, 'formacion', 'fo1', PERM_IA_TRAINER, CONTEXTO_TRAINER);
    const trainer = await proponer(IA, 'editar_registro', { entidad: 'formacion', id: 'fo1', campo: 'dinero', valor: '5000000' }, PERM_IA_TRAINER, CONTEXTO_TRAINER);
    assert.match(trainer.error, /Solo quien administra el área puede cambiar el valor/);
    await elegirRegistro(IA, 'formacion', 'fo1', PERM_IA_ADMIN, CONTEXTO_ADMIN);
    const admin = await proponer(IA, 'editar_registro', { entidad: 'formacion', id: 'fo1', campo: 'dinero', valor: '5000000' }, PERM_IA_ADMIN, CONTEXTO_ADMIN);
    await confirmar(admin.accion, PERM_IA_ADMIN, CONTEXTO_ADMIN);
    assert.equal(env.leer('ia_academy_formaciones', 'fo1').dinero, 5000000);
  });

  test('una formación con sesiones o estudiantes no se elimina desde el chat', async () => {
    env.poner('ia_academy_sesiones', 's1', { formacionId: 'fo1', nombre: 'Sesión 1', fecha: '3 ago 2026', horaInicio: '09:00', horaFin: '11:00', responsable: 'Jorge Cristancho' });
    const r = await proponer(IA, 'eliminar_registro', { entidad: 'formacion', id: 'fo1' }, PERM_IA_ADMIN, CONTEXTO_ADMIN);
    assert.match(r.error, /tiene 1 sesión\(es\)/);
  });

  test('una sesión no se programa en domingo', async () => {
    const r = await proponer(IA, 'crear_registro', { entidad: 'sesion', datos: JSON.stringify({ formacionId: 'fo1', nombre: 'Taller', fecha: '2026-08-16', horaInicio: '09:00', horaFin: '11:00', modalidad: 'Virtual', responsable: 'Jorge Cristancho' }) }, PERM_IA_ADMIN, CONTEXTO_ADMIN);
    assert.match(r.error, /No se programan sesiones en domingo/);
  });

  test('una sesión no se cruza con otra del mismo trainer el mismo día; y se guarda con la fecha como la app', async () => {
    env.poner('ia_academy_sesiones', 's1', { formacionId: 'fo2', nombre: 'Clase', fecha: '17 ago 2026', horaInicio: '09:00', horaFin: '11:00', responsable: 'Jorge Cristancho', estado: 'Programada' });
    const choque = await proponer(IA, 'crear_registro', { entidad: 'sesion', datos: JSON.stringify({ formacionId: 'fo1', nombre: 'Taller', fecha: '2026-08-17', horaInicio: '10:00', horaFin: '12:00', modalidad: 'Virtual', responsable: 'Jorge Cristancho' }) }, PERM_IA_ADMIN, CONTEXTO_ADMIN);
    assert.match(choque.error, /ya tiene «Clase» de 09:00 a 11:00/);
    const libre = await proponer(IA, 'crear_registro', { entidad: 'sesion', datos: JSON.stringify({ formacionId: 'fo1', nombre: 'Taller', fecha: '2026-08-17', horaInicio: '11:00', horaFin: '12:00', modalidad: 'Virtual', responsable: 'Jorge Cristancho' }) }, PERM_IA_ADMIN, CONTEXTO_ADMIN);
    await confirmar(libre.accion, PERM_IA_ADMIN, CONTEXTO_ADMIN);
    const creada = env.todos('ia_academy_sesiones').find((s) => s.nombre === 'Taller');
    assert.equal(creada.fecha, '17 ago 2026');
    assert.equal(creada.outlookSincronizado, false, 'la sincronización con Outlook se hace desde la pantalla');
  });

  test('un estudiante no se crea desde el chat (sus datos personales no pasan por el modelo)', async () => {
    const r = await proponer(IA, 'crear_registro', { entidad: 'estudiante', datos: '{"nombre":"Pedro","cedula":"1098765432"}' }, PERM_IA_ADMIN, CONTEXTO_ADMIN);
    assert.match(r.error, /no se puede crear el estudiante/);
  });

  test('a un estudiante se le cambian solo datos académicos; la cédula, el teléfono y el pago no se tocan desde el chat', async () => {
    env.poner('ia_academy_estudiantes', 'e1', { nombre: 'Pedro', cedula: '1098765432', telefono: '3001234567', estado: 'Inscrito', formacionId: 'fo1' });
    await elegirRegistro(IA, 'estudiante', 'e1', PERM_IA_ADMIN, CONTEXTO_ADMIN);
    const cedula = await proponer(IA, 'editar_registro', { entidad: 'estudiante', id: 'e1', campo: 'cedula', valor: '1' }, PERM_IA_ADMIN, CONTEXTO_ADMIN);
    assert.match(cedula.error, /No se puede cambiar «cedula»/);
    const estado = await proponer(IA, 'editar_registro', { entidad: 'estudiante', id: 'e1', campo: 'estado', valor: 'formado' }, PERM_IA_ADMIN, CONTEXTO_ADMIN);
    await confirmar(estado.accion, PERM_IA_ADMIN, CONTEXTO_ADMIN);
    assert.equal(env.leer('ia_academy_estudiantes', 'e1').estado, 'Formado');
    assert.equal(env.leer('ia_academy_estudiantes', 'e1').cedula, '1098765432');
  });
});

describe('Hubux: espacios, agendamientos y oportunidades', () => {
  // Un agendamiento no puede ser en el pasado (la regla compara con la fecha de hoy en Colombia): una fecha fija vence con el calendario y
  // la prueba empieza a fallar sola. Se usa un día futuro respecto de hoy, con el mismo cálculo que usa el servidor.
  const DIA_AGENDA = sumarDias(hoyISO(), 30);

  beforeEach(() => {
    env.poner('hubux_espacios', 'sp1', { nombre: 'Sala 1', tipo: 'Sala', capacidad: 10, ubicacion: 'Piso 2', activo: true });
    env.poner('hubux_espacios', 'sp2', { nombre: 'Mesa 15', tipo: 'Sala', capacidad: 4, ubicacion: 'Piso 1', activo: false });
    env.poner('hubux_agendamientos', 'a1', { espacioId: 'sp1', fecha: DIA_AGENDA, horaInicio: '09:00', horaFin: '11:00', estado: 'Confirmado', cliente: 'Acme' });
  });

  test('un espacio no repite su nombre, aunque cambien las mayúsculas, los espacios o las tildes', async () => {
    const r = await proponer(HUBUX, 'crear_registro', { entidad: 'espacio', datos: '{"nombre":"  sala   1 ","tipo":"Sala","capacidad":"8","ubicacion":"Piso 3"}' }, PERM_HUBUX);
    assert.match(r.error, /Ya existe el espacio/);
  });

  test('un agendamiento se revalida contra choques (incluidos los bloqueos), y al crearlo queda en el historial', async () => {
    const choque = await proponer(HUBUX, 'crear_registro', { entidad: 'agendamiento', datos: JSON.stringify({ espacioId: 'sp1', fecha: DIA_AGENDA, horaInicio: '10:00', horaFin: '12:00', cliente: 'Otro' }) }, PERM_HUBUX);
    assert.match(choque.error, /ocupado en ese horario/);
    const inactivo = await proponer(HUBUX, 'crear_registro', { entidad: 'agendamiento', datos: JSON.stringify({ espacioId: 'sp2', fecha: DIA_AGENDA, horaInicio: '09:00', horaFin: '10:00' }) }, PERM_HUBUX);
    assert.match(inactivo.error, /está inactivo/);
    const libre = await proponer(HUBUX, 'crear_registro', { entidad: 'agendamiento', datos: JSON.stringify({ espacioId: 'sp1', fecha: DIA_AGENDA, horaInicio: '11:00', horaFin: '12:00', cliente: 'Beta' }) }, PERM_HUBUX);
    await confirmar(libre.accion, PERM_HUBUX);
    const historial = env.todos('hubux_agendamientos_historial');
    assert.equal(historial.length, 1);
    assert.deepEqual([historial[0].accion, historial[0].espacioNombre, historial[0].usuario], ['Creado', 'Sala 1', PERM_HUBUX.email]);
  });

  test('un agendamiento no se crea en una fecha que ya pasó, pero sí hoy', async () => {
    const datos = (fecha) => JSON.stringify({ espacioId: 'sp1', fecha, horaInicio: '14:00', horaFin: '15:00', cliente: 'Gamma' });
    const ayer = await proponer(HUBUX, 'crear_registro', { entidad: 'agendamiento', datos: datos(sumarDias(hoyISO(), -1)) }, PERM_HUBUX);
    assert.match(ayer.error, /ya pasó/);
    const hoy = await proponer(HUBUX, 'crear_registro', { entidad: 'agendamiento', datos: datos(hoyISO()) }, PERM_HUBUX);
    assert.ok(hoy.accion, 'hoy sí se puede agendar');
  });

  test('editar el estado de un agendamiento deja en el historial qué cambió y de qué valor a qué valor', async () => {
    await elegirRegistro(HUBUX, 'agendamiento', 'a1', PERM_HUBUX);
    const cambio = await proponer(HUBUX, 'editar_registro', { entidad: 'agendamiento', id: 'a1', campo: 'estado', valor: 'bloqueado' }, PERM_HUBUX);
    await confirmar(cambio.accion, PERM_HUBUX);
    assert.equal(env.leer('hubux_agendamientos', 'a1').estado, 'Bloqueado');
    const [registro] = env.todos('hubux_agendamientos_historial');
    assert.equal(registro.accion, 'Modificado');
    assert.deepEqual(registro.cambios, [{ campo: 'Estado', antes: 'Confirmado', despues: 'Bloqueado' }]);
  });

  test('eliminar un agendamiento pide dos confirmaciones y deja el historial «Eliminado»', async () => {
    const ultima = await escrituras.avanzar((await proponer(HUBUX, 'eliminar_registro', { entidad: 'agendamiento', id: 'a1' }, PERM_HUBUX)).accion, PERM_HUBUX, {});
    assert.equal(ultima.siguiente.etapa, 'confirmar_2');
    await escrituras.ejecutar(ultima.siguiente, PERM_HUBUX, {});
    assert.equal(env.leer('hubux_agendamientos', 'a1'), undefined);
    assert.equal(env.todos('hubux_agendamientos_historial')[0].accion, 'Eliminado');
  });

  test('una oportunidad solo avanza por el pipeline: Prospecto a Cotizado sí; retroceder no', async () => {
    env.poner('hubux_oportunidades', 'o1', { cliente: 'Cliente Hubux', etapa: 'Prospecto', valor: 2000000, tipoEspacio: 'Sala' });
    await elegirRegistro(HUBUX, 'oportunidad', 'o1', PERM_HUBUX);
    const ok = await proponer(HUBUX, 'editar_registro', { entidad: 'oportunidad', id: 'o1', campo: 'etapa', valor: 'Cotizado' }, PERM_HUBUX);
    await confirmar(ok.accion, PERM_HUBUX);
    assert.equal(env.leer('hubux_oportunidades', 'o1').etapa, 'Cotizado');
    const atras = await proponer(HUBUX, 'editar_registro', { entidad: 'oportunidad', id: 'o1', campo: 'etapa', valor: 'Prospecto' }, PERM_HUBUX);
    assert.match(atras.error, /No puedo hacer ese cambio: No se puede pasar de «Cotizado» a «Prospecto»/);
  });

  test('una oportunidad nueva arranca con su nota «Oportunidad creada.» y sin contacto (datos personales fuera del chat)', async () => {
    const r = await proponer(HUBUX, 'crear_registro', { entidad: 'oportunidad', datos: '{"cliente":"Nueva Cía","tipoEspacio":"Auditorio","valor":"3000000","contacto":"Luis"}' }, PERM_HUBUX);
    assert.match(r.error, /«contacto» no es un campo válido/);
    const ok = await proponer(HUBUX, 'crear_registro', { entidad: 'oportunidad', datos: '{"cliente":"Nueva Cía","tipoEspacio":"Auditorio","valor":"3000000"}' }, PERM_HUBUX);
    await confirmar(ok.accion, PERM_HUBUX);
    const creada = env.todos('hubux_oportunidades').find((o) => o.cliente === 'Nueva Cía');
    assert.equal(creada.etapa, 'Prospecto');
    assert.equal(creada.bitacora[0].comentario, 'Oportunidad creada.');
  });
});

describe('Tech Leap: escrituras y eliminaciones con dos confirmaciones', () => {
  beforeEach(() => {
    env.poner('tech_leap_oportunidades', 'o1', { nombre: 'Portal Universidad', empresaId: 'e1', empresaNombre: 'Acme', etapa: 'En gestión', responsable: 'lider@campuslands.test' });
    env.poner('tech_leap_oportunidades', 'o2', { nombre: 'Plataforma Beta', empresaId: 'e1', empresaNombre: 'Acme', etapa: 'Ganada', responsable: 'lider@campuslands.test' });
    env.poner('allowed_users', 'ana@campuslands.test', { email: 'ana@campuslands.test', nombre: 'Ana', roles: ['tech-leap'] });
  });

  test('una vacante solo se crea desde una oportunidad Ganada', async () => {
    const enGestion = await proponerTL('crear_registro', { entidad: 'vacante', datos: '{"oportunidadId":"o1","titulo":"Dev Java","perfilRequerido":"Java y SQL","modalidadTrabajo":"Remoto","tipoVinculacion":"Staffing","fechaEsperadaInicio":"2026-12-01","cantidadVacantes":"2"}' }, PERM_LIDER);
    assert.match(enGestion.error, /solo se crea cuando la oportunidad está Ganada/);
    const ganada = await proponerTL('crear_registro', { entidad: 'vacante', datos: '{"oportunidadId":"o2","titulo":"Dev Java","perfilRequerido":"Java y SQL","modalidadTrabajo":"Remoto","tipoVinculacion":"Staffing","fechaEsperadaInicio":"2026-12-01","cantidadVacantes":"2"}' }, PERM_LIDER);
    await confirmar(ganada.accion, PERM_LIDER);
    const [vacante] = env.todos('tech_leap_vacantes');
    assert.equal(vacante.empresaNombre, 'Acme');
    assert.equal(env.todos('tech_leap_historial')[0].accion, 'Creación');
  });

  test('un candidato no se crea desde el chat, y su perfil se edita sin tocar documento ni contacto', async () => {
    const alta = await proponerTL('crear_registro', { entidad: 'candidato', datos: '{"nombreCompleto":"Ana Ruiz","documento":"1020304"}' }, PERM_OPERATIVO);
    assert.match(alta.error, /no se puede crear el candidato/);
    env.sembrarCandidato('c1', { nombreCompleto: 'Ana Ruiz', documento: '1020304', ciudad: 'Bogotá' });
    await elegirRegistroTL('candidato', 'c1', PERM_OPERATIVO);
    const doc = await proponerTL('editar_registro', { entidad: 'candidato', id: 'c1', campo: 'documento', valor: '999' }, PERM_OPERATIVO);
    assert.match(doc.error, /No se puede cambiar «documento»/);
    const ciudad = await proponerTL('editar_registro', { entidad: 'candidato', id: 'c1', campo: 'ciudad', valor: 'Medellín' }, PERM_OPERATIVO);
    await confirmar(ciudad.accion, PERM_OPERATIVO);
    assert.equal(env.leer('tech_leap_candidatos', 'c1').ciudad, 'Medellín');
    assert.equal(env.todos('tech_leap_historial').find((h) => h.entidadTipo === 'Candidato').accion, 'Actualización de datos');
  });

  test('una tarea: el responsable debe existir como usuario; el cambio se propone y se confirma', async () => {
    env.poner('tech_leap_tareas', 't1', { titulo: 'Llamar a Acme', responsable: 'ana@campuslands.test', estado: 'Pendiente', prioridad: 'Media' });
    await elegirRegistroTL('tarea', 't1', PERM_COMERCIAL);
    const inexistente = await proponerTL('editar_registro', { entidad: 'tarea', id: 't1', campo: 'responsable', valor: 'nadie@x.co' }, PERM_COMERCIAL);
    assert.match(inexistente.error, /No existe un usuario con el correo nadie@x.co/);
    env.poner('allowed_users', 'luis@campuslands.test', { email: 'luis@campuslands.test', nombre: 'Luis', roles: ['tech-leap'] });
    const cambio = await proponerTL('editar_registro', { entidad: 'tarea', id: 't1', campo: 'responsable', valor: 'Luis@Campuslands.test' }, PERM_COMERCIAL);
    assert.ok(cambio.accion, cambio.error);
    await confirmar(cambio.accion, PERM_COMERCIAL);
    assert.equal(env.leer('tech_leap_tareas', 't1').responsable, 'luis@campuslands.test');
  });

  test('una postulación no se repite (misma persona, misma vacante) y se elimina con dos confirmaciones', async () => {
    env.sembrarCandidato('c1', { nombreCompleto: 'Ana Ruiz', documento: '1' });
    env.poner('tech_leap_vacantes', 'va1', { titulo: 'Dev Java', empresaNombre: 'Acme' });
    const primera = await proponerTL('crear_registro', { entidad: 'postulacion', datos: '{"candidatoId":"c1","vacanteId":"va1"}' }, PERM_OPERATIVO);
    await confirmar(primera.accion, PERM_OPERATIVO);
    const repetida = await proponerTL('crear_registro', { entidad: 'postulacion', datos: '{"candidatoId":"c1","vacanteId":"va1"}' }, PERM_OPERATIVO);
    assert.match(repetida.error, /ya está postulada a esa vacante/);
    const [postulacion] = env.todos('tech_leap_postulaciones');
    const ultima = await escrituras.avanzar((await proponerTL('eliminar_registro', { entidad: 'postulacion', id: postulacion.id }, PERM_OPERATIVO)).accion, PERM_OPERATIVO, {});
    await escrituras.ejecutar(ultima.siguiente, PERM_OPERATIVO, {});
    assert.equal(env.todos('tech_leap_postulaciones').length, 0);
  });

  test('una vinculación no se crea ni se edita desde el chat (condiciones económicas), y se elimina con dos confirmaciones', async () => {
    env.poner('tech_leap_vinculaciones', 'vi1', { candidatoNombre: 'Ana', empresaNombre: 'Acme', vacanteTitulo: 'Dev', estado: 'En validación' });
    assert.match((await proponerTL('crear_registro', { entidad: 'vinculacion', datos: '{"candidatoNombre":"X"}' }, PERM_LIDER)).error, /no se puede crear la vinculación/);
    assert.match((await proponerTL('editar_registro', { entidad: 'vinculacion', id: 'vi1' }, PERM_LIDER)).error, /no se puede editar la vinculación/);
    const ultima = await escrituras.avanzar((await proponerTL('eliminar_registro', { entidad: 'vinculacion', id: 'vi1' }, PERM_LIDER)).accion, PERM_LIDER, {});
    await escrituras.ejecutar(ultima.siguiente, PERM_LIDER, {});
    assert.equal(env.leer('tech_leap_vinculaciones', 'vi1'), undefined);
  });

  test('eliminar una oportunidad sin Líder: se rechaza en la primera confirmación', async () => {
    const r = await proponerTL('eliminar_registro', { entidad: 'oportunidad', id: 'o1' }, PERM_COMERCIAL);
    assert.match(r.error, /la función Líderes/);
    assert.ok(env.leer('tech_leap_oportunidades', 'o1'));
  });

  test('el modelo de Tech Leap ve las escrituras con sus entidades, sin candidatos para crear ni vinculaciones', () => {
    const crear = tl.HERRAMIENTAS.find((h) => h.function.name === 'crear_registro').function.parameters.properties.entidad.enum;
    assert.deepEqual(crear.sort(), ['postulacion', 'vacante']);
    const eliminar = tl.HERRAMIENTAS.find((h) => h.function.name === 'eliminar_registro').function.parameters.properties.entidad.enum;
    assert.ok(eliminar.includes('vinculacion') && eliminar.includes('candidato') && eliminar.includes('tarea'));
  });
});

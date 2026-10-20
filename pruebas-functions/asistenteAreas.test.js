// Motores de las áreas (functions/asistenteAreas/): aislamiento entre áreas, alcance de los trainers y acceso por rol. El asistente general
// (Orbit) está en orbitGeneral.test.js.
const { test, describe, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const env = require('./_entorno');

const { AREAS, areaPorId, tieneAcceso } = env.cargar('asistenteAreas/registro.js');
const { crearLector } = env.cargar('asistenteAreas/comun.js');
const { ejecutarHerramienta, resolverAcceso } = env.cargar('asistenteAreas/nucleo.js');

// Cada persona de prueba tiene su propio número de WhatsApp registrado (sin él, Orbit no responde).
let consecutivoCelular = 0;
const usuario = (email, roles, extra = {}) => {
  consecutivoCelular += 1;
  env.ponerUsuario(email, { email, nombre: 'Persona Prueba', roles, celular: `57300${String(1000000 + consecutivoCelular)}`, ...extra });
};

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

beforeEach(() => {
  env.limpiarTodo();
  sembrarDatos();
  usuario(FS, ['fullservice']);
  usuario(IA, ['ia-academy'], { nombre: 'Admin Academy', adminUsuariosIaAcademy: true });
  usuario(HUBUX, ['hubux']);
  usuario(CEO, ['ceo']);
  usuario(TRAINER, ['ia-academy'], { nombre: 'Jorge Cristancho' });
});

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

describe('FullService: la etapa, el estado o el comercial se reconocen como filtros', () => {
  const proyectosDeEtapa = () => {
    env.poner('proyectos', 'p2', { nombre: 'Web Beta', empresaNombre: 'Beta', estado: 'activo', etapaActual: 'START', comercial: 'Luis', valorFinal: 100 });
    env.poner('proyectos', 'p3', { nombre: 'Tienda Gamma', empresaNombre: 'Gamma', estado: 'pausado', etapaActual: 'START', comercial: 'Ana', valorFinal: 200 });
    env.poner('proyectos', 'p4', { nombre: 'Sin etapa', empresaNombre: 'Delta', estado: 'activo', comercial: 'Ana' });
  };

  test('buscar_proyectos filtra por etapa (sin distinguir mayúsculas) y «sin definir» trae los que no tienen etapa', async () => {
    proyectosDeEtapa();
    const start = await ejecutarHerramienta(FS_AREA, 'buscar_proyectos', { etapa: 'START' }, {});
    assert.deepEqual(start.mostrados.map((p) => p.nombre).sort(), ['Tienda Gamma', 'Web Beta']);
    assert.deepEqual((await ejecutarHerramienta(FS_AREA, 'buscar_proyectos', { etapa: 'develop' }, {})).mostrados.map((p) => p.nombre), ['Portal Acme']);
    assert.deepEqual((await ejecutarHerramienta(FS_AREA, 'buscar_proyectos', { etapa: 'sin definir' }, {})).mostrados.map((p) => p.nombre), ['Sin etapa']);
  });

  test('una palabra que es una etapa, escrita como nombre de proyecto, no da «no encontré»: trae el aviso con el filtro correcto', async () => {
    proyectosDeEtapa();
    const r = await ejecutarHerramienta(FS_AREA, 'buscar_proyectos', { texto: 'START' }, {});
    assert.equal(r.total, 0);
    assert.match(r.aviso, /valor de etapa/);
    assert.match(r.aviso, /etapa="START"/);
    // Repetida con ese filtro, la búsqueda sí devuelve los proyectos de esa etapa.
    assert.equal((await ejecutarHerramienta(FS_AREA, 'buscar_proyectos', { etapa: 'START' }, {})).total, 2);
  });

  test('lo mismo con un estado o un comercial: el aviso indica el parámetro que corresponde', async () => {
    proyectosDeEtapa();
    assert.match((await ejecutarHerramienta(FS_AREA, 'buscar_proyectos', { texto: 'pausado' }, {})).aviso, /estado="pausado"/);
    assert.match((await ejecutarHerramienta(FS_AREA, 'buscar_proyectos', { texto: 'Luis' }, {})).aviso, /comercial="Luis"/);
  });

  test('un texto que es el nombre de un proyecto no lleva aviso; uno que no es nada tampoco', async () => {
    proyectosDeEtapa();
    assert.equal((await ejecutarHerramienta(FS_AREA, 'buscar_proyectos', { texto: 'Gamma' }, {})).aviso, undefined);
    assert.equal((await ejecutarHerramienta(FS_AREA, 'buscar_proyectos', { texto: 'zzzz' }, {})).aviso, undefined);
  });

  test('el área expone sus valores reales (etapas, estados y comerciales), leídos de los datos', async () => {
    proyectosDeEtapa();
    const vocabulario = await FS_AREA.vocabulario(crearLector('fullservice', FS_AREA.colecciones, () => env.bd));
    assert.deepEqual(vocabulario.find((v) => v.descripcion.includes('etapa')).valores, ['DEVELOP', 'START', 'Sin definir']);
    assert.deepEqual(vocabulario.find((v) => v.descripcion.includes('estado')).valores, ['activo', 'pausado']);
    assert.deepEqual(vocabulario.find((v) => v.descripcion.includes('comercial')).valores, ['Ana', 'Luis']);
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

// Rangos de valor y de fecha, y orden de los resultados, en las herramientas de FullService, IA Academy y Hubux
// (functions/asistenteAreas/). Las utilidades compartidas (montos, fechas que guarda el CRM, ordenar) se prueban aparte.
const { test, describe, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const env = require('./_entorno');

const C = env.cargar('asistenteAreas/comun.js');
const { areaPorId } = env.cargar('asistenteAreas/registro.js');
const { ejecutarHerramienta } = env.cargar('asistenteAreas/nucleo.js');

const FS_AREA = areaPorId('fullservice');
const IA_AREA = areaPorId('ia-academy');
const HUBUX_AREA = areaPorId('hubux');

// Contextos de quien pregunta en IA Academy: administrador (ve todo) y trainer (solo sus formaciones).
const ADMIN = { restringido: false, trainerNombre: null };
const JORGE = { restringido: true, trainerNombre: 'Jorge Cristancho' };

const nombres = (mostrados, campo = 'nombre') => mostrados.map((x) => x[campo]);
const propiedades = (area, herramienta) => area.herramientas.find((h) => h.function.name === herramienta).function.parameters.properties;

beforeEach(() => {
  env.limpiarTodo();
});

describe('utilidades de montos, fechas y orden', () => {
  test('numeroDeMonto lee montos con o sin puntos, comas o signo de pesos, y rechaza lo que no es un monto', () => {
    assert.equal(C.numeroDeMonto('4500000'), 4500000);
    assert.equal(C.numeroDeMonto('4.500.000'), 4500000);
    assert.equal(C.numeroDeMonto('$4.500.000'), 4500000);
    assert.equal(C.numeroDeMonto('$ 1,500,000'), 1500000);
    assert.equal(C.numeroDeMonto(2000000), 2000000);
    assert.equal(C.numeroDeMonto('4 millones'), null);
    assert.equal(C.numeroDeMonto('4.5'), null);
    assert.equal(C.numeroDeMonto(''), null);
  });

  test('limiteDeMonto: vacío significa que no se pidió; texto lanza un error que la persona puede entender', () => {
    assert.equal(C.limiteDeMonto(undefined), null);
    assert.equal(C.limiteDeMonto(''), null);
    assert.throws(() => C.limiteDeMonto('cuatro millones'), /Indica el valor como número/);
  });

  test('fechaDeTexto entiende las fechas tal como las guarda el CRM', () => {
    assert.deepEqual(C.fechaDeTexto('2026-08-01'), { inicio: '2026-08-01', fin: '2026-08-01' });
    assert.deepEqual(C.fechaDeTexto('2026-08-01T10:00:00Z'), { inicio: '2026-08-01', fin: '2026-08-01' });
    assert.deepEqual(C.fechaDeTexto('5/8/2026'), { inicio: '2026-08-05', fin: '2026-08-05' }, 'día/mes/año, como las inscripciones');
    assert.deepEqual(C.fechaDeTexto('1 sept 2026'), { inicio: '2026-09-01', fin: '2026-09-01' });
    assert.deepEqual(C.fechaDeTexto('15 de septiembre de 2026'), { inicio: '2026-09-15', fin: '2026-09-15' });
    assert.deepEqual(C.fechaDeTexto('sept 2026'), { inicio: '2026-09-01', fin: '2026-09-30' }, 'un mes entero');
    assert.deepEqual(C.fechaDeTexto('febrero de 2028'), { inicio: '2028-02-01', fin: '2028-02-29' }, 'año bisiesto');
    assert.equal(C.fechaDeTexto('31 feb 2026'), null, 'un día que no existe');
    assert.equal(C.fechaDeTexto('mañana'), null);
    assert.equal(C.fechaDeTexto(''), null);
  });

  test('rangoDeFecha entiende Timestamps de Firestore, además de texto', () => {
    const timestamp = { toDate: () => new Date('2026-08-01T12:00:00Z') };
    assert.deepEqual(C.rangoDeFecha(timestamp), { inicio: '2026-08-01', fin: '2026-08-01' });
    assert.equal(C.rangoDeFecha(null), null);
    assert.equal(C.rangoDeFecha(undefined), null);
  });

  test('enRangoFechas: un mes entra si se cruza con el filtro; sin filtro todo entra, con filtro lo que no tiene fecha no entra', () => {
    assert.equal(C.enRangoFechas(C.fechaDeTexto('sept 2026'), '2026-09-15', '2026-09-20'), true);
    assert.equal(C.enRangoFechas(C.fechaDeTexto('1 sept 2026'), '2026-09-15', '2026-09-20'), false);
    assert.equal(C.enRangoFechas(null, null, null), true);
    assert.equal(C.enRangoFechas(null, '2026-09-01', null), false);
  });

  test('limitesDeFecha: un mes como desde empieza el día 1 y como hasta termina el último; un texto que no es fecha lanza error', () => {
    assert.deepEqual(C.limitesDeFecha('sept 2026', 'sept 2026'), { desde: '2026-09-01', hasta: '2026-09-30' });
    assert.deepEqual(C.limitesDeFecha(undefined, ''), { desde: null, hasta: null });
    assert.throws(() => C.limitesDeFecha('ayer', undefined), /Indica las fechas como AAAA-MM-DD/);
  });

  test('ordenarLista: por fecha o por valor; lo que no tiene el dato va al final; sin orden no cambia nada', () => {
    const filas = [{ n: 'a', f: '2026-01-10', v: 500 }, { n: 'b', f: null, v: 900 }, { n: 'c', f: '2026-03-10', v: 100 }];
    const criterios = { fecha: (x) => x.f, valor: (x) => x.v };
    const orden = (o) => C.ordenarLista(filas, o, criterios).map((x) => x.n);
    assert.deepEqual(orden('mas_reciente'), ['c', 'a', 'b']);
    assert.deepEqual(orden('mas_antiguo'), ['a', 'c', 'b']);
    assert.deepEqual(orden('mayor_valor'), ['b', 'a', 'c']);
    assert.deepEqual(orden('menor_valor'), ['c', 'a', 'b']);
    assert.equal(C.ordenarLista(filas, undefined, criterios), filas);
    assert.deepEqual(filas.map((x) => x.n), ['a', 'b', 'c'], 'no reordena la lista original');
  });

  test('ordenarLista rechaza un orden desconocido y un orden por un dato que la consulta no tiene', () => {
    assert.throws(() => C.ordenarLista([{ f: '2026-01-10' }], 'al_azar', {}), /Orden no válido: al_azar/);
    assert.throws(() => C.ordenarLista([{ f: '2026-01-10' }], 'mayor_valor', { fecha: (x) => x.f }), /no se puede ordenar por valor/);
  });

  test('parametroOrden es un enum: el modelo solo puede escribir una de sus opciones', () => {
    assert.deepEqual(C.parametroOrden('x').enum, ['mas_reciente', 'mas_antiguo', 'mayor_valor', 'menor_valor']);
    assert.deepEqual(C.parametroOrden('x', ['mas_antiguo']).enum, ['mas_antiguo']);
  });
});

describe('FullService: rangos de valor, de fecha y orden', () => {
  function sembrarProyectos() {
    env.poner('proyectos', 'p1', { nombre: 'Portal Acme', empresaNombre: 'Acme', estado: 'activo', etapaActual: 'DEVELOP', comercial: 'Ana', valorFinal: 5000000 });
    env.poner('proyectos', 'p2', { nombre: 'Web Chica', empresaNombre: 'Beta', estado: 'activo', etapaActual: 'START', comercial: 'Luis', valorAproximado: 2000000 });
    env.poner('proyectos', 'p3', { nombre: 'Tienda Grande', empresaNombre: 'Gamma', estado: 'activo', etapaActual: 'DEVELOP', comercial: 'Ana', valorFinal: 9000000, fechaInicio: '2026-03-01' });
  }

  function sembrarFacturas() {
    env.poner('facturas', 'f1', { numeroFactura: 'F-001', empresaNombre: 'Acme', valorTotal: 1000000, fecha: '2026-01-10', linea: 'Software', comercial: 'Ana' });
    env.poner('facturas', 'f2', { numeroFactura: 'F-002', empresaNombre: 'Acme', valorTotal: 500000, fecha: '2026-02-10', linea: 'Software', comercial: 'Ana' });
    env.poner('facturas', 'f3', { numeroFactura: 'F-003', empresaNombre: 'Acme', valorTotal: 3000000, fecha: '2026-03-10', linea: 'Software', comercial: 'Ana' });
  }

  test('buscar_proyectos filtra por valor usando el valor final o, si no hay, el aproximado', async () => {
    sembrarProyectos();
    const buscar = async (args) => nombres((await ejecutarHerramienta(FS_AREA, 'buscar_proyectos', args, {})).mostrados).sort();
    assert.deepEqual(await buscar({ valor_min: '4.000.000' }), ['Portal Acme', 'Tienda Grande']);
    assert.deepEqual(await buscar({ valor_max: '2000000' }), ['Web Chica']);
    assert.deepEqual(await buscar({ valor_min: '2000000', valor_max: '5000000' }), ['Portal Acme', 'Web Chica']);
  });

  test('buscar_proyectos ordena por valor y por fecha de inicio; lo que no tiene la fecha va al final', async () => {
    sembrarProyectos();
    const en = async (orden) => nombres((await ejecutarHerramienta(FS_AREA, 'buscar_proyectos', { orden }, {})).mostrados);
    assert.deepEqual(await en('mayor_valor'), ['Tienda Grande', 'Portal Acme', 'Web Chica']);
    assert.deepEqual(await en('menor_valor'), ['Web Chica', 'Portal Acme', 'Tienda Grande']);
    assert.equal((await en('mas_reciente'))[0], 'Tienda Grande', 'el único con fecha de inicio va primero');
    assert.equal((await en('mas_antiguo'))[0], 'Tienda Grande');
  });

  test('buscar_proyectos filtra por rango de fecha de inicio, también con un mes escrito en texto', async () => {
    sembrarProyectos();
    const buscar = async (args) => nombres((await ejecutarHerramienta(FS_AREA, 'buscar_proyectos', args, {})).mostrados);
    assert.deepEqual(await buscar({ desde: '2026-02-01', hasta: '2026-12-31' }), ['Tienda Grande']);
    assert.deepEqual(await buscar({ desde: 'marzo 2026' }), ['Tienda Grande']);
    assert.deepEqual(await buscar({ hasta: '2026-02-28' }), [], 'los que no tienen fecha no entran en un rango de fechas');
  });

  test('buscar_facturas: rango de valor, orden por valor o fecha, y la suma de TODO lo encontrado', async () => {
    sembrarFacturas();
    const numeros = async (args) => nombres((await ejecutarHerramienta(FS_AREA, 'buscar_facturas', args, {})).mostrados, 'numeroFactura');
    assert.deepEqual(await numeros({}), ['F-003', 'F-002', 'F-001'], 'por defecto, las más recientes primero');
    assert.deepEqual(await numeros({ valor_min: '600000' }), ['F-003', 'F-001']);
    assert.deepEqual(await numeros({ orden: 'mayor_valor' }), ['F-003', 'F-001', 'F-002']);
    assert.deepEqual(await numeros({ orden: 'mas_antiguo' }), ['F-001', 'F-002', 'F-003']);
    const r = await ejecutarHerramienta(FS_AREA, 'buscar_facturas', { valor_min: '600000' }, {});
    assert.match(r.suma_valor_total_de_todos_los_resultados, /^\$4[.,]000[.,]000$/);
  });

  test('buscar_recaudos: rango de valor y orden por valor', async () => {
    env.poner('recaudos', 'r1', { numeroRecaudo: 'R-1', numeroFactura: 'F-001', empresaNombre: 'Acme', valor: 400000, fecha: '2026-02-01' });
    env.poner('recaudos', 'r2', { numeroRecaudo: 'R-2', numeroFactura: 'F-003', empresaNombre: 'Acme', valor: 900000, fecha: '2026-03-01' });
    const numeros = async (args) => nombres((await ejecutarHerramienta(FS_AREA, 'buscar_recaudos', args, {})).mostrados, 'numeroRecaudo');
    assert.deepEqual(await numeros({ valor_max: '500000' }), ['R-1']);
    assert.deepEqual(await numeros({ orden: 'mayor_valor' }), ['R-2', 'R-1']);
  });

  test('un monto o una fecha que no se entiende devuelve error, no un resultado vacío que parezca real', async () => {
    sembrarFacturas();
    await assert.rejects(ejecutarHerramienta(FS_AREA, 'buscar_facturas', { valor_min: 'mucho' }, {}), /Indica el valor como número/);
    await assert.rejects(ejecutarHerramienta(FS_AREA, 'buscar_facturas', { desde: 'ayer' }, {}), /Indica las fechas como AAAA-MM-DD/);
    await assert.rejects(ejecutarHerramienta(FS_AREA, 'buscar_facturas', { orden: 'al_azar' }, {}), /Orden no válido/);
  });

  test('los parámetros de orden de FullService son un enum; los de valor son texto (así llegan del modelo)', () => {
    assert.deepEqual(propiedades(FS_AREA, 'buscar_facturas').orden.enum, C.ORDENES);
    assert.equal(propiedades(FS_AREA, 'buscar_facturas').valor_min.type, 'string');
    assert.equal(propiedades(FS_AREA, 'buscar_proyectos').desde.type, 'string');
  });
});

describe('IA Academy: rangos y orden dentro del alcance de cada persona', () => {
  function sembrarAcademia() {
    env.poner('ia_academy_formaciones', 'fo1', { nombre: 'IA para gerentes', estado: 'Programada', trainer: 'Jorge Cristancho', dinero: 9000000, empresa: 'Acme', fechaInicio: '05/09/2026' });
    env.poner('ia_academy_formaciones', 'fo2', { nombre: 'IA para ventas', estado: 'En curso', trainer: 'Laura Gómez', dinero: 4000000, fechaInicio: '20/08/2026' });
    env.poner('ia_academy_sesiones', 's1', { formacionId: 'fo1', nombre: 'Sesión 1', estado: 'Programada', fecha: '1 sept 2026', responsable: 'Jorge Cristancho' });
    env.poner('ia_academy_sesiones', 's2', { formacionId: 'fo2', nombre: 'Sesión de ventas', estado: 'Realizada', fecha: '2 sept 2026', responsable: 'Laura Gómez' });
    env.poner('ia_academy_estudiantes', 'e1', { nombre: 'Pedro Pérez', estado: 'Inscrito', formacionId: 'fo1', formacionNombre: 'IA para gerentes', inscritoDesde: '5/8/2026' });
    env.poner('ia_academy_estudiantes', 'e2', { nombre: 'Marta Ruiz', estado: 'En formación', formacionId: 'fo2', formacionNombre: 'IA para ventas', inscritoDesde: '2026-08-20' });
  }

  test('formaciones: el administrador filtra por valor y por fecha de inicio (dd/mm/aaaa) y ordena', async () => {
    sembrarAcademia();
    const nombresDe = async (args) => nombres((await ejecutarHerramienta(IA_AREA, 'buscar_formaciones', args, ADMIN)).mostrados);
    assert.deepEqual(await nombresDe({ valor_min: '5000000' }), ['IA para gerentes']);
    assert.deepEqual(await nombresDe({ desde: '2026-09-01' }), ['IA para gerentes']);
    assert.deepEqual(await nombresDe({ orden: 'mas_antiguo' }), ['IA para ventas', 'IA para gerentes']);
    assert.deepEqual(await nombresDe({ orden: 'mayor_valor' }), ['IA para gerentes', 'IA para ventas']);
  });

  test('formaciones: un trainer no puede filtrar ni ordenar por valor económico, y el rango de fechas solo ve lo suyo', async () => {
    sembrarAcademia();
    await assert.rejects(ejecutarHerramienta(IA_AREA, 'buscar_formaciones', { valor_min: '1' }, JORGE), /Solo quien administra el área/);
    await assert.rejects(ejecutarHerramienta(IA_AREA, 'buscar_formaciones', { orden: 'menor_valor' }, JORGE), /Solo quien administra el área/);
    assert.equal((await ejecutarHerramienta(IA_AREA, 'buscar_formaciones', { hasta: '2026-08-31' }, JORGE)).total, 0, 'su formación es de septiembre');
    assert.deepEqual(nombres((await ejecutarHerramienta(IA_AREA, 'buscar_formaciones', { desde: '2026-09-01' }, JORGE)).mostrados), ['IA para gerentes']);
  });

  test('sesiones: un rango de fecha compara la fecha escrita como texto ("2 sept 2026") y un mes entero; se ordena por fecha', async () => {
    sembrarAcademia();
    const nombresDe = async (args) => nombres((await ejecutarHerramienta(IA_AREA, 'buscar_sesiones', args, ADMIN)).mostrados);
    assert.deepEqual(await nombresDe({ desde: '2026-09-02' }), ['Sesión de ventas']);
    assert.deepEqual((await nombresDe({ desde: 'sept 2026', hasta: 'sept 2026' })).sort(), ['Sesión 1', 'Sesión de ventas']);
    assert.deepEqual(await nombresDe({ orden: 'mas_reciente' }), ['Sesión de ventas', 'Sesión 1']);
    await assert.rejects(ejecutarHerramienta(IA_AREA, 'buscar_sesiones', { orden: 'mayor_valor' }, ADMIN), /no se puede ordenar por valor/);
  });

  test('sesiones: un trainer solo recibe el rango dentro de sus propias sesiones', async () => {
    sembrarAcademia();
    assert.deepEqual(nombres((await ejecutarHerramienta(IA_AREA, 'buscar_sesiones', { desde: 'sept 2026' }, JORGE)).mostrados), ['Sesión 1']);
  });

  test('estudiantes: rango de fecha de inscripción (también dd/mm/aaaa) y orden; el trainer solo ve sus estudiantes', async () => {
    sembrarAcademia();
    const nombresDe = async (args, contexto = ADMIN) => nombres((await ejecutarHerramienta(IA_AREA, 'buscar_estudiantes', args, contexto)).mostrados);
    assert.deepEqual(await nombresDe({ desde: '2026-08-10' }), ['Marta Ruiz']);
    assert.deepEqual(await nombresDe({ orden: 'mas_reciente' }), ['Marta Ruiz', 'Pedro Pérez']);
    assert.deepEqual(await nombresDe({ desde: '2026-08-01' }, JORGE), ['Pedro Pérez']);
  });

  test('los parámetros de orden de IA Academy solo ofrecen las opciones que su área puede usar', () => {
    assert.deepEqual(propiedades(IA_AREA, 'buscar_sesiones').orden.enum, ['mas_reciente', 'mas_antiguo']);
    assert.deepEqual(propiedades(IA_AREA, 'buscar_estudiantes').orden.enum, ['mas_reciente', 'mas_antiguo']);
  });
});

describe('Hubux: rangos de valor, de fecha del evento y orden', () => {
  function sembrarOportunidades() {
    env.poner('hubux_oportunidades', 'o1', { cliente: 'Cliente Hubux', etapa: 'Cotizado', valor: 2000000, tipoEspacio: 'Sala', fechaEvento: '2026-11-10' });
    env.poner('hubux_oportunidades', 'o2', { cliente: 'Otro', etapa: 'Cotizado', valor: 5000000, tipoEspacio: 'Sala', fechaEvento: '2026-12-01' });
  }

  test('buscar_oportunidades: rango de valor, rango de fecha del evento y orden', async () => {
    sembrarOportunidades();
    const clientes = async (args) => nombres((await ejecutarHerramienta(HUBUX_AREA, 'buscar_oportunidades', args, {})).mostrados, 'cliente');
    assert.deepEqual(await clientes({ valor_min: '3000000' }), ['Otro']);
    assert.deepEqual(await clientes({ fecha_evento_desde: '2026-11-01', fecha_evento_hasta: '2026-11-30' }), ['Cliente Hubux']);
    assert.deepEqual(await clientes({ orden: 'mayor_valor' }), ['Otro', 'Cliente Hubux']);
    assert.deepEqual(await clientes({ orden: 'mas_antiguo' }), ['Cliente Hubux', 'Otro'], 'por fecha del evento');
  });

  test('buscar_oportunidades suma el valor de TODO lo que cumple el rango', async () => {
    sembrarOportunidades();
    const r = await ejecutarHerramienta(HUBUX_AREA, 'buscar_oportunidades', { valor_min: '1000000' }, {});
    assert.match(r.suma_valor_de_todos_los_resultados, /^\$7[.,]000[.,]000$/);
  });

  test('buscar_oportunidades: un valor o una fecha que no se entiende devuelve error', async () => {
    sembrarOportunidades();
    await assert.rejects(ejecutarHerramienta(HUBUX_AREA, 'buscar_oportunidades', { valor_max: 'dos millones' }, {}), /Indica el valor como número/);
    await assert.rejects(ejecutarHerramienta(HUBUX_AREA, 'buscar_oportunidades', { fecha_evento_desde: 'pronto' }, {}), /Indica las fechas/);
  });
});

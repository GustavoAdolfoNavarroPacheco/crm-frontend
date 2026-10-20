// Rangos de fecha y de valor, y orden de los resultados, en las herramientas de Tech Leap (functions/techLeapAssistant.js).
// Los valores comerciales y de vinculación solo se filtran u ordenan para quien tiene el permiso: si no, la herramienta devuelve error.
const { test, describe, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const env = require('./_entorno');

const { ejecutarHerramienta } = env.cargar('techLeapAssistant.js');

const persona = (funcion) => ({ email: `${funcion}@campuslands.test`.toLowerCase(), nombre: 'Persona Prueba', roles: ['tech-leap'], funcion });
const COMERCIAL = persona('Comercial');
const OPERATIVO = persona('Operativo');
const FINANCIERA = persona('Financiera');

const nombres = (mostrados, campo) => mostrados.map((x) => x[campo]);

beforeEach(() => {
  env.limpiarTodo();
});

describe('Tech Leap: oportunidades (fecha estimada de cierre, valor y orden)', () => {
  function sembrarOportunidades() {
    env.poner('tech_leap_oportunidades', 'o1', { nombre: 'Op Uno', empresaNombre: 'Acme', etapa: 'Identificada', modalidad: 'Staffing', fechaEstimadaCierre: '2026-11-15' });
    env.poner('tech_leap_oportunidades_valores', 'o1', { valorEstimado: 1500000 });
    env.poner('tech_leap_oportunidades', 'o2', { nombre: 'Op Dos', empresaNombre: 'Beta', etapa: 'En gestión', modalidad: 'Staffing', fechaEstimadaCierre: '2027-01-10' });
    env.poner('tech_leap_oportunidades_valores', 'o2', { valorEstimado: 9000000 });
    env.poner('tech_leap_oportunidades', 'o3', { nombre: 'Op Tres', empresaNombre: 'Gama', etapa: 'Identificada', modalidad: 'Talent Pool' });
  }

  test('filtra por rango de fecha estimada de cierre y por rango de valor (con permiso comercial)', async () => {
    sembrarOportunidades();
    const buscar = async (args) => nombres((await ejecutarHerramienta('buscar_oportunidades', args, COMERCIAL)).mostrados, 'nombre');
    assert.deepEqual(await buscar({ cierre_desde: '2026-12-01' }), ['Op Dos']);
    assert.deepEqual(await buscar({ cierre_hasta: 'nov 2026' }), ['Op Uno']);
    assert.deepEqual(await buscar({ valor_min: '5000000' }), ['Op Dos']);
    assert.deepEqual(await buscar({ valor_min: '1.000.000', valor_max: '2000000' }), ['Op Uno']);
  });

  test('ordena por valor (mayor o menor) y por fecha de cierre; lo que no tiene el dato va al final', async () => {
    sembrarOportunidades();
    const en = async (orden) => nombres((await ejecutarHerramienta('buscar_oportunidades', { orden }, COMERCIAL)).mostrados, 'nombre');
    assert.deepEqual(await en('mayor_valor'), ['Op Dos', 'Op Uno', 'Op Tres']);
    assert.deepEqual(await en('menor_valor'), ['Op Uno', 'Op Dos', 'Op Tres']);
    assert.deepEqual(await en('mas_antiguo'), ['Op Uno', 'Op Dos', 'Op Tres'], 'por fecha estimada de cierre');
  });

  test('quien no ve valores comerciales puede filtrar por fecha, pero no por valor ni ordenar por valor', async () => {
    sembrarOportunidades();
    assert.deepEqual(nombres((await ejecutarHerramienta('buscar_oportunidades', { cierre_desde: '2026-12-01' }, OPERATIVO)).mostrados, 'nombre'), ['Op Dos']);
    await assert.rejects(ejecutarHerramienta('buscar_oportunidades', { valor_min: '1' }, OPERATIVO), /No tienes permiso para ver valores comerciales/);
    await assert.rejects(ejecutarHerramienta('buscar_oportunidades', { orden: 'mayor_valor' }, OPERATIVO), /No tienes permiso para ver valores comerciales/);
  });

  test('una fecha de cierre que no se entiende devuelve error', async () => {
    sembrarOportunidades();
    await assert.rejects(ejecutarHerramienta('buscar_oportunidades', { cierre_desde: 'pronto' }, COMERCIAL), /Indica las fechas como AAAA-MM-DD/);
  });
});

describe('Tech Leap: vacantes, candidatos y postulaciones (rangos de fecha)', () => {
  test('vacantes: rango de fecha esperada de inicio', async () => {
    env.poner('tech_leap_vacantes', 'v1', { titulo: 'Dev A', empresaNombre: 'Acme', estado: 'Abierta', fechaEsperadaInicio: '2026-10-01' });
    env.poner('tech_leap_vacantes', 'v2', { titulo: 'Dev B', empresaNombre: 'Acme', estado: 'Abierta', fechaEsperadaInicio: '2026-12-01' });
    env.poner('tech_leap_vacantes', 'v3', { titulo: 'Dev C', empresaNombre: 'Acme', estado: 'Abierta' });
    const buscar = async (args) => nombres((await ejecutarHerramienta('buscar_vacantes', args, COMERCIAL)).mostrados, 'titulo');
    assert.deepEqual(await buscar({ inicio_desde: '2026-11-01' }), ['Dev B']);
    assert.deepEqual(await buscar({ inicio_hasta: '2026-10-31' }), ['Dev A']);
  });

  test('candidatos: rango de fecha de registro (createdAt)', async () => {
    env.sembrarCandidato('c1', { nombreCompleto: 'Ana Ruiz', createdAt: '2026-03-10T12:00:00Z' });
    env.sembrarCandidato('c2', { nombreCompleto: 'Luis Pérez', createdAt: '2026-09-05T12:00:00Z' });
    const buscar = async (args) => nombres((await ejecutarHerramienta('buscar_candidatos', args, COMERCIAL)).mostrados, 'nombre');
    assert.deepEqual(await buscar({ registrado_desde: '2026-06-01' }), ['Luis Pérez']);
    assert.deepEqual(await buscar({ registrado_desde: 'marzo 2026', registrado_hasta: 'marzo 2026' }), ['Ana Ruiz']);
  });

  test('postulaciones: rango de fecha de entrevista; quien no tiene entrevista agendada no entra en el rango', async () => {
    env.poner('tech_leap_postulaciones', 'p1', { candidatoNombre: 'Ana Ruiz', vacanteTitulo: 'Dev A', empresaNombre: 'Acme', estado: 'En entrevista', fechaEntrevista: '2026-10-02' });
    env.poner('tech_leap_postulaciones', 'p2', { candidatoNombre: 'Luis Pérez', vacanteTitulo: 'Dev B', empresaNombre: 'Acme', estado: 'En entrevista', fechaEntrevista: '2026-11-20' });
    env.poner('tech_leap_postulaciones', 'p3', { candidatoNombre: 'Eva Gómez', vacanteTitulo: 'Dev C', empresaNombre: 'Acme', estado: 'Postulado' });
    const buscar = async (args) => nombres((await ejecutarHerramienta('buscar_postulaciones', args, COMERCIAL)).mostrados, 'candidato');
    assert.deepEqual(await buscar({ entrevista_desde: '2026-11-01' }), ['Luis Pérez']);
    assert.deepEqual(await buscar({ entrevista_desde: '2026-10-01', entrevista_hasta: '2026-10-31' }), ['Ana Ruiz']);
  });
});

describe('Tech Leap: vinculaciones (valor acordado, solo Staffing y solo con permiso)', () => {
  function sembrarVinculaciones() {
    env.poner('tech_leap_vinculaciones', 'v1', { candidatoNombre: 'Ana', empresaNombre: 'Acme', modalidad: 'Staffing' });
    env.poner('tech_leap_vinculaciones_valores', 'v1', { valorAcordado: 8500000 });
    env.poner('tech_leap_vinculaciones', 'v2', { candidatoNombre: 'Luis', empresaNombre: 'Acme', modalidad: 'Aprendiz SENA' });
    env.poner('tech_leap_vinculaciones_valores', 'v2', { valorAcordado: 99 });
    env.poner('tech_leap_vinculaciones', 'v3', { candidatoNombre: 'Eva', empresaNombre: 'Acme', modalidad: 'Staffing' });
    env.poner('tech_leap_vinculaciones_valores', 'v3', { valorAcordado: 3000000 });
  }

  test('filtra por rango de valor acordado; las que no son Staffing no tienen valor y no entran', async () => {
    sembrarVinculaciones();
    const buscar = async (args) => nombres((await ejecutarHerramienta('buscar_vinculaciones', args, FINANCIERA)).mostrados, 'candidato').sort();
    assert.deepEqual(await buscar({ valor_min: '1' }), ['Ana', 'Eva']);
    assert.deepEqual(await buscar({ valor_min: '5000000' }), ['Ana']);
  });

  test('ordena por valor acordado; las que no tienen valor van al final', async () => {
    sembrarVinculaciones();
    const en = async (orden) => nombres((await ejecutarHerramienta('buscar_vinculaciones', { orden }, FINANCIERA)).mostrados, 'candidato');
    assert.deepEqual(await en('mayor_valor'), ['Ana', 'Eva', 'Luis']);
    assert.deepEqual(await en('menor_valor'), ['Eva', 'Ana', 'Luis']);
  });

  test('quien no ve valores de vinculaciones no puede filtrar ni ordenar por ellos', async () => {
    sembrarVinculaciones();
    await assert.rejects(ejecutarHerramienta('buscar_vinculaciones', { valor_min: '1' }, OPERATIVO), /No tienes permiso para ver valores de vinculaciones/);
    await assert.rejects(ejecutarHerramienta('buscar_vinculaciones', { orden: 'menor_valor' }, OPERATIVO), /No tienes permiso para ver valores de vinculaciones/);
  });
});

describe('Tech Leap: tareas (orden por fecha de vencimiento)', () => {
  function sembrarTareas() {
    env.poner('tech_leap_tareas', 't1', { titulo: 'Pagar factura', estado: 'Pendiente', prioridad: 'Alta', responsable: 'ana@campuslands.test', fechaVencimiento: '2026-12-01' });
    env.poner('tech_leap_tareas', 't2', { titulo: 'Revisar contrato', estado: 'Pendiente', prioridad: 'Media', responsable: 'ana@campuslands.test', fechaVencimiento: '2026-10-05' });
    env.poner('tech_leap_tareas', 't3', { titulo: 'Llamar a la empresa', estado: 'Pendiente', prioridad: 'Baja', responsable: 'ana@campuslands.test' });
  }

  test('mas_antiguo: la que vence antes primero; mas_reciente: la que vence después primero; sin fecha al final', async () => {
    sembrarTareas();
    const en = async (orden) => nombres((await ejecutarHerramienta('buscar_tareas', { orden }, COMERCIAL)).mostrados, 'titulo');
    assert.deepEqual(await en('mas_antiguo'), ['Revisar contrato', 'Pagar factura', 'Llamar a la empresa']);
    assert.deepEqual(await en('mas_reciente'), ['Pagar factura', 'Revisar contrato', 'Llamar a la empresa']);
  });

  test('ordenar tareas por valor no tiene sentido: devuelve error', async () => {
    sembrarTareas();
    await assert.rejects(ejecutarHerramienta('buscar_tareas', { orden: 'mayor_valor' }, COMERCIAL), /no se puede ordenar por valor/);
  });
});

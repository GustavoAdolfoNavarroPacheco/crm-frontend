// Grupo 2 del asistente: historial de cambios (Tech Leap y agendamientos de Hubux) y estado de los documentos de formalización.
// El historial y los documentos son texto libre que puede traer datos personales: el motivo, las observaciones y los nombres de documento
// pasan por la misma redacción que el resto de Tech Leap (G-04), y los documentos no entregan sus archivos.
const { test, describe, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const env = require('./_entorno');

const { ejecutarHerramienta: ejecutarTechLeap, HERRAMIENTAS: HERRAMIENTAS_TECH_LEAP } = env.cargar('techLeapAssistant.js');
const { areaPorId } = env.cargar('asistenteAreas/registro.js');
const { ejecutarHerramienta } = env.cargar('asistenteAreas/nucleo.js');

const HUBUX_AREA = areaPorId('hubux');
const COMERCIAL = { email: 'comercial@campuslands.test', nombre: 'Persona Prueba', roles: ['tech-leap'], funcion: 'Comercial' };
const nombres = (mostrados, campo) => mostrados.map((x) => x[campo]);

beforeEach(() => {
  env.limpiarTodo();
});

describe('Tech Leap: historial de cambios', () => {
  function sembrarHistorial() {
    env.poner('tech_leap_oportunidades', 'o1', { nombre: 'Portal Universidad', empresaNombre: 'Acme', etapa: 'En gestión', estado: 'Activa' });
    env.poner('tech_leap_oportunidades', 'o2', { nombre: 'Plataforma Beta', empresaNombre: 'Beta', etapa: 'Identificada' });
    env.poner('tech_leap_candidatos', 'c1', { nombreCompleto: 'Ana Ruiz' });
    env.poner('tech_leap_historial', 'h1', {
      entidadTipo: 'Oportunidad', entidadId: 'o1', accion: 'Cambio de etapa', campo: 'etapa', valorAnterior: 'Identificada', valorNuevo: 'En gestión',
      responsable: 'ana@campuslands.test', motivo: 'Reunión con el cliente, cel 3001234567', createdAt: '2026-09-01T15:00:00Z',
    });
    env.poner('tech_leap_historial', 'h2', {
      entidadTipo: 'Oportunidad', entidadId: 'o1', accion: 'Cambio de estado', campo: 'estado', valorAnterior: 'Activa', valorNuevo: 'Ganada',
      responsable: 'luis@campuslands.test', createdAt: '2026-09-10T15:00:00Z',
    });
    env.poner('tech_leap_historial', 'h3', { entidadTipo: 'Oportunidad', entidadId: 'o2', accion: 'Creación', valorNuevo: 'Plataforma Beta', responsable: 'ana@campuslands.test', createdAt: '2026-08-01T10:00:00Z' });
    // La oportunidad o9 ya no existe: su historial se conserva, pero solo aparece si no se busca por nombre.
    env.poner('tech_leap_historial', 'h4', {
      entidadTipo: 'Oportunidad', entidadId: 'o9', accion: 'Cambio de etapa', campo: 'etapa', valorAnterior: 'Identificada', valorNuevo: 'Perdida',
      responsable: 'ana@campuslands.test', createdAt: '2026-09-05T10:00:00Z',
    });
    env.poner('tech_leap_historial', 'h5', { entidadTipo: 'Candidato', entidadId: 'c1', accion: 'Creación', valorNuevo: 'Ana Ruiz', responsable: 'ana@campuslands.test', createdAt: '2026-07-01T10:00:00Z' });
  }
  const historial = (args) => ejecutarTechLeap('buscar_historial', args, COMERCIAL);

  test('por nombre de la oportunidad, el más reciente primero', async () => {
    sembrarHistorial();
    const r = await historial({ texto: 'Portal' });
    assert.deepEqual(nombres(r.mostrados, 'accion'), ['Cambio de estado', 'Cambio de etapa']);
    assert.deepEqual(nombres(r.mostrados, 'nombre'), ['Portal Universidad', 'Portal Universidad']);
    assert.equal(r.mostrados[0].valor_anterior, 'Activa');
    assert.equal(r.mostrados[0].valor_nuevo, 'Ganada');
    assert.equal(r.mostrados[0].responsable, 'luis@campuslands.test', 'quién hizo el cambio');
    assert.equal(r.mostrados[0].fecha, '2026-09-10', 'cuándo');
  });

  test('orden mas_antiguo primero', async () => {
    sembrarHistorial();
    assert.deepEqual(nombres((await historial({ texto: 'Portal', orden: 'mas_antiguo' })).mostrados, 'accion'), ['Cambio de etapa', 'Cambio de estado']);
  });

  test('filtra por tipo y por campo; un registro borrado aparece como «(ya no existe)» si no se busca por nombre', async () => {
    sembrarHistorial();
    const r = await historial({ entidad_tipo: 'Oportunidad', campo: 'etapa' });
    assert.deepEqual(nombres(r.mostrados, 'nombre'), ['(ya no existe)', 'Portal Universidad']);
    assert.equal(r.mostrados[0].valor_nuevo, 'Perdida');
  });

  test('filtra por quién hizo el cambio y por rango de fechas', async () => {
    sembrarHistorial();
    assert.equal((await historial({ responsable: 'luis' })).total, 1);
    assert.equal((await historial({ desde: '2026-09-05', hasta: '2026-09-30' })).total, 2, 'el 5 y el 10 de septiembre');
  });

  test('busca historial de candidatos por nombre', async () => {
    sembrarHistorial();
    const r = await historial({ entidad_tipo: 'Candidato', texto: 'Ana' });
    assert.equal(r.total, 1);
    assert.equal(r.mostrados[0].valor_nuevo, 'Ana Ruiz');
  });

  test('el motivo es texto libre: un teléfono escrito en él no llega a la conversación', async () => {
    sembrarHistorial();
    const primero = (await historial({ texto: 'Portal', orden: 'mas_antiguo' })).mostrados[0];
    assert.equal(primero.motivo.includes('3001234567'), false);
    assert.match(primero.motivo, /\[dato omitido\]/);
    assert.match(primero.motivo, /Reunión con el cliente/, 'el resto del motivo se conserva');
  });

  test('un tipo que no existe devuelve error', async () => {
    await assert.rejects(historial({ entidad_tipo: 'Empresa' }), /debe ser Oportunidad, Vacante o Candidato/);
  });

  test('la descripción dice que no registra reasignaciones de responsable, para no inventarlas', () => {
    const herramienta = HERRAMIENTAS_TECH_LEAP.find((h) => h.function.name === 'buscar_historial');
    assert.match(herramienta.function.description, /NO registra quién reasignó un responsable/);
  });
});

describe('Tech Leap: estado de los documentos de formalización', () => {
  function sembrarDocumentos() {
    env.poner('tech_leap_documentos_formalizacion', 'd1', {
      entidadTipo: 'Oportunidad', entidadId: 'o1', entidadNombre: 'Portal Universidad', nombre: 'Cotización v2 - ajuste de tarifas, contacto 3001234567',
      tipo: 'Cotización', estado: 'En revisión', actualizadoPor: 'luis@campuslands.test', observaciones: 'Falta firma del gerente',
      versiones: [
        { version: 2, url: 'https://storage.test/c2.pdf', nombreArchivo: 'c2.pdf', subidoPor: 'ana', fecha: '2026-09-20' },
        { version: 1, url: 'https://storage.test/c1.pdf', nombreArchivo: 'c1.pdf', subidoPor: 'ana', fecha: '2026-09-01' },
      ],
    });
    env.poner('tech_leap_documentos_formalizacion', 'd2', {
      entidadTipo: 'Vinculacion', entidadId: 'v1', entidadNombre: 'Ana Ruiz - Acme', nombre: 'Formato de vinculación', tipo: 'Formato de vinculación',
      estado: 'Firmado', actualizadoPor: 'ana@campuslands.test',
      versiones: [{ version: 1, url: 'https://storage.test/f.pdf', nombreArchivo: 'f.pdf', subidoPor: 'ana', fecha: '2026-08-15' }],
    });
    env.poner('tech_leap_documentos_formalizacion', 'd3', {
      entidadTipo: 'Oportunidad', entidadId: 'o2', entidadNombre: 'Plataforma Beta', nombre: 'Contrato marco', tipo: 'Contrato', estado: 'Borrador', versiones: [],
    });
  }
  const documentos = (args) => ejecutarTechLeap('buscar_documentos_formalizacion', args, COMERCIAL);

  test('por nombre de la oportunidad: estado, tipo, cantidad de versiones, última versión y quién la actualizó', async () => {
    sembrarDocumentos();
    const [fila] = (await documentos({ texto: 'Portal' })).mostrados;
    assert.equal(fila.estado, 'En revisión');
    assert.equal(fila.tipo, 'Cotización');
    assert.equal(fila.versiones, 2);
    assert.equal(fila.ultima_version, '2026-09-20');
    assert.equal(fila.actualizado_por, 'luis@campuslands.test');
  });

  test('no entrega los archivos ni sus direcciones, solo cuántas versiones hay', async () => {
    sembrarDocumentos();
    const [fila] = (await documentos({ texto: 'Portal' })).mostrados;
    assert.equal(Object.keys(fila).includes('url'), false);
    assert.equal(Object.values(fila).some((v) => Array.isArray(v)), false, 'versiones se cuenta, no se lista');
    assert.equal(JSON.stringify(fila).includes('storage.test'), false);
  });

  test('el nombre del documento es texto libre: un teléfono escrito en él no llega a la conversación', async () => {
    sembrarDocumentos();
    const [fila] = (await documentos({ texto: 'Portal' })).mostrados;
    assert.equal(fila.nombre_documento.includes('3001234567'), false);
    assert.match(fila.nombre_documento, /\[dato omitido\]/);
  });

  test('filtra por estado, tipo de entidad y tipo de documento; una vinculación se busca por su nombre', async () => {
    sembrarDocumentos();
    assert.deepEqual(nombres((await documentos({ estado: 'Firmado' })).mostrados, 'entidad'), ['Ana Ruiz - Acme']);
    const contrato = (await documentos({ entidad_tipo: 'Oportunidad', tipo_documento: 'Contrato' })).mostrados[0];
    assert.equal(contrato.entidad, 'Plataforma Beta');
    assert.equal(contrato.ultima_version, null, 'sin versiones no hay fecha');
  });

  test('los conteos cubren todos los documentos, no la muestra', async () => {
    sembrarDocumentos();
    const r = await documentos({});
    assert.deepEqual(r.conteos_sobre_todos_los_resultados.estado, { 'En revisión': 1, Firmado: 1, Borrador: 1 });
  });

  test('un tipo de entidad que no existe devuelve error', async () => {
    await assert.rejects(documentos({ entidad_tipo: 'Empresa' }), /debe ser Oportunidad o Vinculacion/);
  });
});

describe('Hubux: historial de cambios de agendamientos', () => {
  function sembrarHistorialHubux() {
    env.poner('hubux_agendamientos_historial', 'e1', {
      accion: 'Modificado', usuario: 'ana@campuslands.test', espacioId: 'sp1', espacioNombre: 'Sala 1', fecha: '2026-11-03',
      horaInicio: '09:00', horaFin: '11:00', cliente: 'Acme', estado: 'Confirmado',
      cambios: [{ campo: 'Estado', antes: 'Reservado', despues: 'Confirmado' }], createdAt: '2026-10-15T14:00:00Z',
    });
    env.poner('hubux_agendamientos_historial', 'e2', {
      accion: 'Eliminado', usuario: 'luis@campuslands.test', espacioId: 'sp2', espacioNombre: 'Sala 2', fecha: '2026-11-04',
      horaInicio: '10:00', horaFin: '12:00', cliente: 'Otro', estado: 'Reservado', createdAt: '2026-10-16T14:00:00Z',
    });
    env.poner('hubux_agendamientos_historial', 'e3', {
      accion: 'Creado', usuario: 'ana@campuslands.test', espacioId: 'sp1', espacioNombre: 'Sala 1', fecha: '2026-11-03',
      horaInicio: '09:00', horaFin: '11:00', cliente: 'Acme', estado: 'Reservado', createdAt: '2026-10-01T10:00:00Z',
    });
  }
  const historial = (args) => ejecutarHerramienta(HUBUX_AREA, 'buscar_historial_agendamientos', args, {});

  test('sin filtros, el cambio más reciente primero, con quién, cuándo y el horario', async () => {
    sembrarHistorialHubux();
    const r = await historial({});
    assert.deepEqual(nombres(r.mostrados, 'accion'), ['Eliminado', 'Modificado', 'Creado']);
    assert.equal(r.mostrados[0].quien, 'luis@campuslands.test');
    assert.equal(r.mostrados[0].cuando, '2026-10-16');
    assert.equal(r.mostrados[1].horario, '09:00 a 11:00');
  });

  test('qué cambió: de qué valor a qué valor', async () => {
    sembrarHistorialHubux();
    const modificado = (await historial({ accion: 'Modificado' })).mostrados[0];
    assert.deepEqual(modificado.cambios, [{ campo: 'Estado', antes: 'Reservado', despues: 'Confirmado' }]);
  });

  test('filtra por quién hizo el cambio, por espacio con la fecha de la reserva, y por rango de cambios', async () => {
    sembrarHistorialHubux();
    assert.deepEqual(nombres((await historial({ usuario: 'ana' })).mostrados, 'espacio'), ['Sala 1', 'Sala 1']);
    assert.equal((await historial({ espacio: 'Sala 1', fecha_agendada: '2026-11-03' })).total, 2);
    assert.equal((await historial({ cambio_desde: '2026-10-10', cambio_hasta: '2026-10-15' })).total, 1);
  });

  test('una acción que no existe no se acepta: el parámetro solo admite Creado, Modificado o Eliminado', () => {
    const herramienta = HUBUX_AREA.herramientas.find((h) => h.function.name === 'buscar_historial_agendamientos');
    assert.deepEqual(herramienta.function.parameters.properties.accion.enum, ['Creado', 'Modificado', 'Eliminado']);
  });
});

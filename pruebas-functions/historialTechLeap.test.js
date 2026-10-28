// Historial de Tech Leap desde el chat (G-05): los cambios y borrados que propone el asistente dejan el mismo rastro que los de la app: un evento
// por campo auditado que cambió, escrito en el MISMO lote que el cambio. Los datos personales y los valores económicos no se copian.
const { test, describe, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const env = require('./_entorno');

const escrituras = env.cargar('asistenteAreas/escrituras/index.js');
const tl = env.cargar('techLeapAssistant.js');

const LIDER = { email: 'lider@campuslands.test', nombre: 'Líder', roles: ['tech-leap'], funcion: 'Líderes' };

const proponer = (nombre, args) => tl.ejecutarHerramienta(nombre, args, LIDER);

async function editar(entidad, id, campo, valor) {
  const seleccion = await proponer('editar_registro', { entidad, id });
  assert.ok(seleccion.accion, seleccion.error);
  await escrituras.avanzar(seleccion.accion, LIDER, {});
  const cambio = await proponer('editar_registro', { entidad, id, campo, valor });
  assert.ok(cambio.accion, cambio.error);
  return escrituras.ejecutar(cambio.accion, LIDER, {});
}

async function eliminar(entidad, id) {
  const primera = await proponer('eliminar_registro', { entidad, id });
  assert.ok(primera.accion, primera.error);
  const ultima = (await escrituras.avanzar(primera.accion, LIDER, {})).siguiente;
  return escrituras.ejecutar(ultima, LIDER, {});
}

const eventos = () => env.todos('tech_leap_historial');

beforeEach(() => {
  env.limpiarTodo();
});

describe('editar desde el chat deja el evento por campo, en el mismo lote', () => {
  test('el título de una vacante: quién, de qué a qué y cuándo', async () => {
    env.poner('tech_leap_vacantes', 'v1', { titulo: 'Dev React', empresaNombre: 'Acme', estado: 'Abierta', oportunidadId: 'o1' });
    await editar('vacante', 'v1', 'titulo', 'Dev React Senior');

    const lista = eventos();
    assert.equal(lista.length, 1);
    assert.deepEqual(
      { entidadTipo: lista[0].entidadTipo, entidadId: lista[0].entidadId, accion: lista[0].accion, campo: lista[0].campo, valorAnterior: lista[0].valorAnterior, valorNuevo: lista[0].valorNuevo, responsable: lista[0].responsable },
      { entidadTipo: 'Vacante', entidadId: 'v1', accion: 'Edición de datos', campo: 'titulo', valorAnterior: 'Dev React', valorNuevo: 'Dev React Senior', responsable: LIDER.email },
    );
    assert.ok(lista[0].createdAt, 'lleva su fecha');
    const lote = env.operacionesLotes.at(-1);
    assert.ok(lote.some((o) => o.startsWith('cambiar:tech_leap_vacantes/')) && lote.some((o) => o.startsWith('crear:tech_leap_historial/')), 'el cambio y su evento viajan en el mismo lote');
  });

  test('el perfil de un candidato deja un evento por el campo que cambió (y ninguno si no cambió)', async () => {
    env.sembrarCandidato('c1', { nombreCompleto: 'Ana Ruiz', ciudad: 'Cali' });
    await editar('candidato', 'c1', 'ciudad', 'Medellín');
    assert.equal(eventos().length, 1);
    assert.deepEqual(
      { campo: eventos()[0].campo, valorAnterior: eventos()[0].valorAnterior, valorNuevo: eventos()[0].valorNuevo, accion: eventos()[0].accion },
      { campo: 'ciudad', valorAnterior: 'Cali', valorNuevo: 'Medellín', accion: 'Actualización de datos' },
    );
  });
});

describe('eliminar desde el chat deja el evento de borrado, en el mismo lote', () => {
  test('una vacante: queda quién la borró y qué era', async () => {
    env.poner('tech_leap_vacantes', 'v1', { titulo: 'Dev React', empresaNombre: 'Acme', estado: 'Abierta', oportunidadId: 'o1' });
    await eliminar('vacante', 'v1');

    assert.equal(env.leer('tech_leap_vacantes', 'v1'), undefined);
    const evento = eventos().find((e) => e.accion === 'Eliminación');
    assert.ok(evento, 'hay evento de eliminación');
    assert.equal(evento.entidadTipo, 'Vacante');
    assert.equal(evento.entidadId, 'v1');
    assert.equal(evento.valorAnterior, 'Dev React (Acme)');
    assert.equal(evento.responsable, LIDER.email);
    const lote = env.operacionesLotes.at(-1);
    assert.ok(lote.some((o) => o.startsWith('borrar:tech_leap_vacantes/')) && lote.some((o) => o.startsWith('crear:tech_leap_historial/')));
  });

  test('una oportunidad y una postulación también', async () => {
    env.poner('tech_leap_oportunidades', 'o1', { nombre: 'Portal', empresaNombre: 'Acme', etapa: 'Prospecto' });
    await eliminar('oportunidad', 'o1');
    env.poner('tech_leap_postulaciones', 'p1', { candidatoNombre: 'Ana', vacanteTitulo: 'Dev', empresaNombre: 'Acme', estado: 'Identificado' });
    await eliminar('postulacion', 'p1');

    const borrados = eventos().filter((e) => e.accion === 'Eliminación');
    assert.deepEqual(borrados.map((e) => [e.entidadTipo, e.valorAnterior]).sort(), [['Oportunidad', 'Portal (Acme)'], ['Postulacion', 'Ana → Dev (Acme)']]);
  });
});

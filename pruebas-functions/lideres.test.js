// Líderes de área (usuariosAsignarLiderArea): quién los nombra, el tope de 3 por área y que una área no toque a otra.
const { test, describe, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const env = require('./_entorno');

const fn = env.cargar('index.js');
const { MAX_LIDERES_POR_AREA, AREAS_USUARIOS } = env.cargar('usuarios/areas.js');

const solicitud = (email, data) => ({ auth: email ? { token: { email } } : undefined, data });
const persona = (email, roles, extra = {}) => env.poner('allowed_users', email, { email, nombre: email.split('@')[0], roles, ...extra });
const asignar = (quien, email, area, esLider = true) => fn.usuariosAsignarLiderArea(solicitud(quien, { email, area, esLider }));
const marca = (email, campo) => env.leer('allowed_users', email)[campo];
const codigo = (esperado) => (err) => { assert.equal(err.code, esperado, err.message); return true; };
const conMarca = (campo) => env.todos('allowed_users').filter((u) => u[campo] === true).length;

const CEO = 'ceo@campuslands.test';
const DEV = 'dev@campuslands.test';
const CO = 'co@campuslands.test';
const IA = (n) => `ia${n}@campuslands.test`;
const MARCA_IA = 'adminUsuariosIaAcademy';

beforeEach(() => {
  env.limpiarTodo();
  persona(CEO, ['ceo']);
  persona(DEV, ['dev']);
  persona(CO, ['coordinador-operaciones']);
  for (let n = 1; n <= 5; n += 1) persona(IA(n), ['ia-academy']);
});

describe('quién puede nombrar líderes', () => {
  for (const [rol, correo] of [['CEO', CEO], ['DEV', DEV], ['Coordinador de Operaciones', CO]]) {
    test(`${rol} nombra a un líder`, async () => {
      const r = await asignar(correo, IA(1), 'ia-academy');
      assert.equal(marca(IA(1), MARCA_IA), true);
      assert.deepEqual(r.lideres, [IA(1)]);
      assert.equal(r.max, 3);
    });
  }

  test('un líder no puede nombrar a otro (ni quitarse a sí mismo)', async () => {
    await asignar(CEO, IA(1), 'ia-academy');
    await assert.rejects(asignar(IA(1), IA(2), 'ia-academy'), codigo('permission-denied'));
    await assert.rejects(asignar(IA(1), IA(1), 'ia-academy', false), codigo('permission-denied'));
    assert.equal(marca(IA(2), MARCA_IA), undefined);
    assert.equal(marca(IA(1), MARCA_IA), true);
  });

  test('quien no tiene documento en allowed_users no puede', async () => {
    await assert.rejects(asignar('intruso@campuslands.test', IA(1), 'ia-academy'), codigo('permission-denied'));
  });

  test('sin sesión se rechaza', async () => {
    await assert.rejects(asignar(null, IA(1), 'ia-academy'), codigo('unauthenticated'));
  });

  test('un Coordinador de Operaciones puro no toca a un CEO, aunque el CEO tenga el rol del área', async () => {
    persona('ceo-ia@campuslands.test', ['ceo', 'ia-academy']);
    await assert.rejects(asignar(CO, 'ceo-ia@campuslands.test', 'ia-academy'), codigo('permission-denied'));
  });
});

describe('tope de líderes por área', () => {
  test('el tope es de 3', () => assert.equal(MAX_LIDERES_POR_AREA, 3));

  test('el cuarto líder se rechaza y no queda marcado', async () => {
    for (let n = 1; n <= 3; n += 1) await asignar(CEO, IA(n), 'ia-academy');
    await assert.rejects(asignar(CEO, IA(4), 'ia-academy'), codigo('failed-precondition'));
    assert.equal(marca(IA(4), MARCA_IA), undefined);
    assert.equal(conMarca(MARCA_IA), 3);
  });

  test('quitar a un líder libera su lugar', async () => {
    for (let n = 1; n <= 3; n += 1) await asignar(CEO, IA(n), 'ia-academy');
    const r = await asignar(CEO, IA(2), 'ia-academy', false);
    assert.deepEqual([...r.lideres].sort(), [IA(1), IA(3)]);
    assert.equal(marca(IA(2), MARCA_IA), false);
    await asignar(DEV, IA(4), 'ia-academy');
    assert.equal(marca(IA(4), MARCA_IA), true);
  });

  test('nombrar de nuevo a quien ya es líder no gasta un lugar ni falla con el tope lleno', async () => {
    for (let n = 1; n <= 3; n += 1) await asignar(CEO, IA(n), 'ia-academy');
    const r = await asignar(CEO, IA(1), 'ia-academy');
    assert.equal(r.lideres.length, 3);
  });

  test('dos nombramientos a la vez con un solo lugar libre: solo uno entra', async () => {
    await asignar(CEO, IA(1), 'ia-academy');
    await asignar(CEO, IA(2), 'ia-academy');
    const resultados = await Promise.allSettled([asignar(CEO, IA(3), 'ia-academy'), asignar(DEV, IA(4), 'ia-academy')]);
    assert.equal(resultados.filter((r) => r.status === 'fulfilled').length, 1);
    assert.equal(conMarca(MARCA_IA), 3);
  });

  test('una marca que quedó en alguien que ya no tiene el rol del área no ocupa un lugar', async () => {
    persona('exlider@campuslands.test', ['hubux'], { [MARCA_IA]: true });
    for (let n = 1; n <= 3; n += 1) await asignar(CEO, IA(n), 'ia-academy');
    assert.equal(conMarca(MARCA_IA), 4);
    await assert.rejects(asignar(CEO, IA(4), 'ia-academy'), codigo('failed-precondition'));
  });

  test('cada área tiene su propio cupo', async () => {
    for (let n = 1; n <= 3; n += 1) await asignar(CEO, IA(n), 'ia-academy');
    persona('hub@campuslands.test', ['hubux']);
    await asignar(CEO, 'hub@campuslands.test', 'hubux');
    assert.equal(marca('hub@campuslands.test', 'adminUsuariosHubux'), true);
  });
});

describe('a quién y de qué área', () => {
  test('la persona debe tener el rol del área', async () => {
    persona('hub@campuslands.test', ['hubux']);
    await assert.rejects(asignar(CEO, 'hub@campuslands.test', 'ia-academy'), codigo('failed-precondition'));
    assert.equal(marca('hub@campuslands.test', MARCA_IA), undefined);
  });

  test('quitar el liderazgo no exige el rol: la marca que quedó de un rol anterior se puede limpiar', async () => {
    persona('ex@campuslands.test', ['hubux'], { [MARCA_IA]: true });
    await asignar(CEO, 'ex@campuslands.test', 'ia-academy', false);
    assert.equal(marca('ex@campuslands.test', MARCA_IA), false);
  });

  test('una persona que no existe se rechaza', async () => {
    await assert.rejects(asignar(CEO, 'nadie@campuslands.test', 'ia-academy'), codigo('not-found'));
  });

  test('el área y los datos se validan', async () => {
    await assert.rejects(asignar(CEO, IA(1), 'otra-area'), codigo('invalid-argument'));
    await assert.rejects(asignar(CEO, IA(1), '__proto__'), codigo('invalid-argument'));
    await assert.rejects(asignar(CEO, '', 'ia-academy'), codigo('invalid-argument'));
    await assert.rejects(fn.usuariosAsignarLiderArea(solicitud(CEO, { email: IA(1), area: 'ia-academy', esLider: 'si' })), codigo('invalid-argument'));
    await assert.rejects(fn.usuariosAsignarLiderArea(solicitud(CEO, undefined)), codigo('invalid-argument'));
  });

  test('el correo se compara en minúsculas', async () => {
    await asignar(CEO, IA(1).toUpperCase(), 'ia-academy');
    assert.equal(marca(IA(1), MARCA_IA), true);
  });

  test('las cuatro áreas funcionan con su propia marca', async () => {
    for (const area of Object.values(AREAS_USUARIOS)) {
      const correo = `lider-${area.id}@campuslands.test`;
      persona(correo, [area.rol]);
      await asignar(CEO, correo, area.id);
      assert.equal(marca(correo, area.marca), true, area.id);
    }
  });
});

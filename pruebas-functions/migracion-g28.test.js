// Migración G-28: qué se mueve de allowed_users a allowed_users_privado. La planificación es pura; la CLI solo la ejecuta.
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { CAMPOS_PRIVADOS, planificarMigracion } = require('../functions/migraciones/g28-planificacion.js');
const { leerArgumentos, dentroDelRepositorio } = require('../functions/migraciones/g28-separar-celular-y-funcion.js');

const cuenta = (id, data) => ({ id, data });

describe('planificarMigracion (G-28)', () => {
  test('solo mueve celular y funcionTechLeap', () => {
    assert.deepEqual(CAMPOS_PRIVADOS, ['celular', 'funcionTechLeap']);
    const plan = planificarMigracion([
      cuenta('ana@campuslands.test', { email: 'ana@campuslands.test', nombre: 'Ana', roles: ['tech-leap'], celular: '573001112233', funcionTechLeap: 'Comercial', isCotizador: false }),
    ]);
    assert.deepEqual(plan.copiar, [{ id: 'ana@campuslands.test', campos: { celular: '573001112233', funcionTechLeap: 'Comercial' } }]);
    assert.deepEqual(plan.quitar, [{ id: 'ana@campuslands.test', campos: ['celular', 'funcionTechLeap'] }]);
  });

  test('una cuenta sin celular ni función no se toca', () => {
    const plan = planificarMigracion([cuenta('luis@campuslands.test', { email: 'luis@campuslands.test', roles: ['hubux'] })]);
    assert.deepEqual(plan, { copiar: [], quitar: [] });
  });

  test('si solo tiene uno de los dos campos, solo se mueve ese', () => {
    const plan = planificarMigracion([
      cuenta('solo-celular@campuslands.test', { celular: '3001234567', roles: ['ia-academy'] }),
      cuenta('solo-funcion@campuslands.test', { funcionTechLeap: 'Operativo', roles: ['tech-leap'] }),
    ]);
    assert.deepEqual(plan.quitar, [
      { id: 'solo-celular@campuslands.test', campos: ['celular'] },
      { id: 'solo-funcion@campuslands.test', campos: ['funcionTechLeap'] },
    ]);
    assert.deepEqual(plan.copiar[0].campos, { celular: '3001234567' });
    assert.deepEqual(plan.copiar[1].campos, { funcionTechLeap: 'Operativo' });
  });

  test('una función en null cuenta: significa «sin función» y se copia tal cual', () => {
    const plan = planificarMigracion([cuenta('nula@campuslands.test', { funcionTechLeap: null, roles: ['tech-leap'] })]);
    assert.deepEqual(plan.copiar, [{ id: 'nula@campuslands.test', campos: { funcionTechLeap: null } }]);
  });

  test('no copia nombre, correo, roles ni marcas: solo los dos campos privados', () => {
    const plan = planificarMigracion([
      cuenta('x@campuslands.test', { email: 'x@campuslands.test', nombre: 'X', roles: ['dev'], adminUsuariosTechLeap: true, celular: '3000000000' }),
    ]);
    assert.deepEqual(Object.keys(plan.copiar[0].campos), ['celular']);
    assert.deepEqual(plan.quitar[0].campos, ['celular']);
  });

  test('conserva el orden de los documentos', () => {
    const ids = ['c@x.test', 'a@x.test', 'b@x.test'];
    const plan = planificarMigracion(ids.map((id) => cuenta(id, { celular: '3000000001' })));
    assert.deepEqual(plan.copiar.map((c) => c.id), ids);
  });

  test('es idempotente: una segunda pasada sobre lo ya movido no encuentra nada', () => {
    const primera = planificarMigracion([cuenta('ana@x.test', { celular: '3001112222', roles: ['tech-leap'] })]);
    assert.equal(primera.copiar.length, 1);
    const segunda = planificarMigracion([cuenta('ana@x.test', { roles: ['tech-leap'] })]);
    assert.deepEqual(segunda, { copiar: [], quitar: [] });
  });
});

describe('leerArgumentos y respaldo (G-28)', () => {
  test('sin argumentos es un dry-run que no escribe', () => {
    assert.deepEqual(leerArgumentos([]), { ejecutar: false, respaldo: null, proyecto: null });
  });

  test('ejecutar exige proyecto y respaldo', () => {
    assert.throws(() => leerArgumentos(['--ejecutar']), /exige --proyecto/);
    assert.throws(() => leerArgumentos(['--ejecutar', '--proyecto', 'p']), /exige --proyecto/);
    assert.throws(() => leerArgumentos(['--ejecutar', '--respaldo', '/tmp/x']), /exige --proyecto/);
    assert.deepEqual(leerArgumentos(['--ejecutar', '--proyecto', 'p', '--respaldo', '/tmp/x']), { ejecutar: true, respaldo: '/tmp/x', proyecto: 'p' });
  });

  test('respaldo sin ejecutar y argumentos desconocidos se rechazan', () => {
    assert.throws(() => leerArgumentos(['--respaldo', '/tmp/x']), /solo se usa con --ejecutar/);
    assert.throws(() => leerArgumentos(['--todo']), /no reconocido/);
    assert.throws(() => leerArgumentos(['--proyecto']), /necesita un valor/);
  });

  test('una carpeta dentro del repositorio cuenta como dentro (datos personales)', () => {
    assert.equal(dentroDelRepositorio('.'), true);
    assert.equal(dentroDelRepositorio('functions/migraciones'), true);
    assert.equal(dentroDelRepositorio('../carpeta-fuera-del-repo'), false);
  });
});

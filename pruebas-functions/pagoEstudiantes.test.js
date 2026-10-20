// Estado de pago de los estudiantes en el asistente de IA Academy (decisión de política, grupo 3). Solo el ESTADO (Pagado, Pendiente,
// Parcial, Vencido) se entrega, y solo a quien administra el área. El valor pagado, el método y la referencia NUNCA salen, ni para un
// administrador; la cédula, el teléfono y el correo tampoco.
const { test, describe, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const env = require('./_entorno');

const { areaPorId } = env.cargar('asistenteAreas/registro.js');
const { ejecutarHerramienta } = env.cargar('asistenteAreas/nucleo.js');

const IA_AREA = areaPorId('ia-academy');
const ADMIN = { restringido: false, trainerNombre: null };
const JORGE = { restringido: true, trainerNombre: 'Jorge Cristancho' };

// Nada de esto puede aparecer en lo que recibe el modelo, para ningún contexto.
const DATOS_QUE_NUNCA_SALEN = ['700000', '400000', 'Transferencia', 'PSE', 'REF-998877', '1098765432', '3001234567', 'pedro@privado.test', 'valorPago', 'metodoPago', 'referenciaPago', 'cedula', 'telefono', 'correo'];

function sembrar() {
  env.poner('ia_academy_formaciones', 'fo1', { nombre: 'IA para gerentes', estado: 'Programada', trainer: 'Jorge Cristancho', dinero: 9000000 });
  env.poner('ia_academy_formaciones', 'fo2', { nombre: 'IA para ventas', estado: 'En curso', trainer: 'Laura Gómez', dinero: 4000000 });
  env.poner('ia_academy_estudiantes', 'e1', {
    nombre: 'Pedro Pérez', estado: 'Inscrito', formacionId: 'fo1', formacionNombre: 'IA para gerentes', inscritoDesde: '5/8/2026',
    cedula: '1098765432', telefono: '3001234567', correo: 'pedro@privado.test',
    estadoPago: 'Pendiente', valorPago: 700000, metodoPago: 'Transferencia', referenciaPago: 'REF-998877',
  });
  env.poner('ia_academy_estudiantes', 'e2', {
    nombre: 'Marta Ruiz', estado: 'En formación', formacionId: 'fo2', formacionNombre: 'IA para ventas', inscritoDesde: '2026-08-20',
    cedula: '1011', telefono: '3110000000', correo: 'marta@privado.test',
    estadoPago: 'Pagado', valorPago: 400000, metodoPago: 'PSE', referenciaPago: 'REF-112233',
  });
  // Sin estado de pago registrado: aparece como «Sin definir» en los conteos.
  env.poner('ia_academy_estudiantes', 'e3', { nombre: 'Luis Gómez', estado: 'Inscrito', formacionId: 'fo1', formacionNombre: 'IA para gerentes', inscritoDesde: '2026-08-10' });
}

beforeEach(() => {
  env.limpiarTodo();
  sembrar();
});

const estudiantes = (args, contexto) => ejecutarHerramienta(IA_AREA, 'buscar_estudiantes', args, contexto);

describe('IA Academy: estado de pago de los estudiantes (solo administradores)', () => {
  test('el administrador ve el estado de pago de cada estudiante', async () => {
    const r = await estudiantes({}, ADMIN);
    const porNombre = Object.fromEntries(r.mostrados.map((e) => [e.nombre, e.estado_pago]));
    assert.equal(porNombre['Pedro Pérez'], 'Pendiente');
    assert.equal(porNombre['Marta Ruiz'], 'Pagado');
    assert.equal(porNombre['Luis Gómez'], null);
  });

  test('el administrador puede filtrar por estado de pago', async () => {
    assert.deepEqual((await estudiantes({ estado_pago: 'Pendiente' }, ADMIN)).mostrados.map((e) => e.nombre), ['Pedro Pérez']);
    assert.deepEqual((await estudiantes({ estado_pago: 'Pagado' }, ADMIN)).mostrados.map((e) => e.nombre), ['Marta Ruiz']);
  });

  test('los conteos por estado de pago cubren todos los estudiantes, incluidos los que no tienen estado', async () => {
    const r = await estudiantes({}, ADMIN);
    assert.deepEqual(r.conteos_sobre_todos_los_resultados.estado_pago, { Pendiente: 1, Pagado: 1, 'Sin definir': 1 });
  });

  test('el valor pagado, el método, la referencia y los datos personales NUNCA llegan, ni al administrador', async () => {
    const r = JSON.stringify(await estudiantes({}, ADMIN));
    for (const dato of DATOS_QUE_NUNCA_SALEN) assert.equal(r.includes(dato), false, `no debe aparecer «${dato}»`);
  });

  test('un trainer no recibe el estado de pago de sus estudiantes, ni los datos de pago en ninguna forma', async () => {
    const r = await estudiantes({}, JORGE);
    assert.deepEqual(r.mostrados.map((e) => e.nombre).sort(), ['Luis Gómez', 'Pedro Pérez'], 'solo los de su formación');
    assert.equal(r.mostrados.some((e) => 'estado_pago' in e), false);
    assert.equal(r.conteos_sobre_todos_los_resultados.estado_pago, undefined, 'ni siquiera en los conteos');
    const texto = JSON.stringify(r);
    for (const dato of DATOS_QUE_NUNCA_SALEN) assert.equal(texto.includes(dato), false, `no debe aparecer «${dato}»`);
  });

  test('un trainer que filtra por estado de pago recibe error, sin una sola cifra', async () => {
    await assert.rejects(estudiantes({ estado_pago: 'Pendiente' }, JORGE), /Solo quien administra el área puede consultar el estado de pago/);
  });

  test('el parámetro de estado de pago solo admite los valores que existen en el CRM', () => {
    const propiedad = IA_AREA.herramientas.find((h) => h.function.name === 'buscar_estudiantes').function.parameters.properties.estado_pago;
    assert.deepEqual(propiedad.enum, ['Pendiente', 'Pagado', 'Parcial', 'Vencido']);
  });
});

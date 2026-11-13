// Cartera de FullService para el asistente (functions/asistenteAreas/cartera.js y la herramienta consultar_cartera).
// Los casos de calcularCartera son los de src/features/finanzas/hooks/useCartera.test.ts, con las mismas fechas y las mismas cifras:
// si la pantalla cambia su cálculo, este archivo debe cambiar igual.
const { test, describe, beforeEach, afterEach, mock } = require('node:test');
const assert = require('node:assert/strict');
const env = require('./_entorno');

const { calcularCartera, PLAZO_PAGO_DIAS } = env.cargar('asistenteAreas/cartera.js');
const { areaPorId } = env.cargar('asistenteAreas/registro.js');
const { ejecutarHerramienta } = env.cargar('asistenteAreas/nucleo.js');
const { hoyISO, sumarDias } = env.cargar('asistenteAreas/comun.js');

const FS_AREA = areaPorId('fullservice');
const HOY = '2026-08-11'; // mismo día que el test de la pantalla

const factura = (datos) => ({
  id: 'f-default', empresaId: 'emp-1', fecha: '2026-01-15', comercial: 'Test', linea: 'Test', nit: '900000000',
  empresaNombre: 'Empresa Test', descripcion: '', valorTotal: 0, numeroFactura: '1000', ...datos,
});
const cartera = (facturas, recaudos) => calcularCartera(facturas, recaudos, { hoy: HOY, anio: 2026 });

beforeEach(() => {
  env.limpiarTodo();
});

describe('calcularCartera: mismos casos que la pantalla de Cartera', () => {
  test('agrupa por empresaId y suma facturado, recaudado y pendiente a nivel de empresa', () => {
    const facturas = [
      factura({ id: 'f1', numeroFactura: '3000', valorTotal: 1_000_000 }),
      factura({ id: 'f2', numeroFactura: '3001', valorTotal: 2_000_000 }),
    ];
    const [emp] = cartera(facturas, [{ numeroFactura: '3000', valor: 1_000_000 }]);
    assert.equal(emp.empresaId, 'emp-1');
    assert.equal(emp.valorFacturadoTotal, 3_000_000);
    assert.equal(emp.valorRecaudadoTotal, 1_000_000);
    assert.equal(emp.carteraPendienteTotal, 2_000_000);
    assert.equal(emp.facturas.length, 2);
    assert.equal(emp.estadoFinal, 'En mora', 'la factura 3001 venció el 14 de febrero');
  });

  test('reparte un recaudo en partes iguales entre facturas con el mismo número (caso COLBEEF)', () => {
    const facturas = [
      factura({ id: 'f1', empresaId: 'emp-colbeef', numeroFactura: '3224', valorTotal: 40_000_000, fecha: '2026-01-15' }),
      factura({ id: 'f2', empresaId: 'emp-colbeef', numeroFactura: '3224', valorTotal: 40_000_000, fecha: '2026-02-15' }),
      factura({ id: 'f3', empresaId: 'emp-colbeef', numeroFactura: '3224', valorTotal: 40_000_000, fecha: '2026-03-15' }),
    ];
    const [emp] = cartera(facturas, [{ numeroFactura: '3224', valor: 60_000_000 }]);
    emp.facturas.forEach((f) => {
      assert.equal(f.recaudo, 20_000_000);
      assert.equal(f.montoTotal, 40_000_000);
      assert.equal(f.saldoPendiente, 20_000_000);
      assert.equal(f.estadoPago, 'Pendiente');
    });
    assert.equal(emp.valorRecaudadoTotal, 60_000_000);
    assert.equal(emp.carteraPendienteTotal, 60_000_000, '120M facturado menos 60M recaudado');
  });

  test('un recaudo cuyo número no existe en ninguna empresa no se atribuye a nadie', () => {
    const [emp] = cartera([factura({ id: 'f1', numeroFactura: '3000', valorTotal: 1_000_000 })], [{ numeroFactura: '9999-NO-EXISTE', valor: 500_000 }]);
    assert.equal(emp.valorRecaudadoTotal, 0);
    assert.equal(emp.carteraPendienteTotal, 1_000_000);
  });

  test('vence a 30 días de la emisión y solo tiene días de mora si está vencida y pendiente', () => {
    assert.equal(PLAZO_PAGO_DIAS, 30);
    const [emp] = cartera([
      factura({ id: 'f1', numeroFactura: 'A', valorTotal: 1_000_000, fecha: '2026-06-27' }), // vencida hace 15 días
      factura({ id: 'f2', numeroFactura: 'B', valorTotal: 1_000_000, fecha: '2026-08-01' }), // vence el 31 de agosto
    ], []);
    const f1 = emp.facturas.find((f) => f.numeroFactura === 'A');
    const f2 = emp.facturas.find((f) => f.numeroFactura === 'B');
    assert.equal(f1.fechaVencimiento, '2026-07-27');
    assert.equal(f1.diasMora, 15);
    assert.equal(f1.estadoPago, 'Pendiente');
    assert.equal(f2.fechaVencimiento, '2026-08-31');
    assert.equal(f2.diasMora, 0);
    assert.equal(f2.estadoPago, 'Pendiente');
  });

  test('estadoFinal: Pagado sin saldo, En mora si alguna factura venció, Al día si hay saldo y nada venció', () => {
    const [pagada] = cartera([factura({ id: 'f1', empresaId: 'emp-a', numeroFactura: 'X', valorTotal: 1_000_000, fecha: '2026-08-01' })], [{ numeroFactura: 'X', valor: 1_000_000 }]);
    const [enMora] = cartera([factura({ id: 'f2', empresaId: 'emp-b', numeroFactura: 'Y', valorTotal: 1_000_000, fecha: '2026-06-01' })], []);
    const [alDia] = cartera([factura({ id: 'f3', empresaId: 'emp-c', numeroFactura: 'Z', valorTotal: 1_000_000, fecha: '2026-08-05' })], []);
    assert.equal(pagada.estadoFinal, 'Pagado');
    assert.equal(enMora.estadoFinal, 'En mora');
    assert.equal(alDia.estadoFinal, 'Al día');
  });

  test('solo cuenta las facturas del año pedido y las que tienen empresa', () => {
    const facturas = [
      factura({ id: 'f1', empresaId: 'emp-1', fecha: '2025-12-31', valorTotal: 1_000_000 }),
      factura({ id: 'f2', empresaId: '', fecha: '2026-05-01', valorTotal: 1_000_000 }),
      factura({ id: 'f3', empresaId: 'emp-1', numeroFactura: 'F3', fecha: '2026-05-01', valorTotal: 1_000_000 }),
    ];
    const resultado = cartera(facturas, []);
    assert.equal(resultado.length, 1);
    assert.deepEqual(resultado[0].facturas.map((f) => f.numeroFactura), ['F3']);
  });

  test('ordena las empresas por saldo pendiente, de mayor a menor', () => {
    const resultado = cartera([
      factura({ id: 'a', empresaId: 'e1', empresaNombre: 'Chica', numeroFactura: '1', valorTotal: 100 }),
      factura({ id: 'b', empresaId: 'e2', empresaNombre: 'Grande', numeroFactura: '2', valorTotal: 900 }),
    ], []);
    assert.deepEqual(resultado.map((e) => e.empresaNombre), ['Grande', 'Chica']);
  });
});

describe('consultar_cartera (FullService)', () => {
  // El servicio usa la fecha de hoy y solo cuenta las facturas del año en curso. Con el reloj real, entre enero y febrero la factura «de hace
  // 60 días» cae en el año anterior y la prueba falla sola. Se fija el reloj a mitad de año: las fechas relativas a hoy quedan siempre dentro
  // del mismo año y con el mismo estado (vencida, al día o pagada), sin importar cuándo se corra.
  beforeEach(() => mock.timers.enable({ apis: ['Date'], now: new Date('2026-08-11T17:00:00Z') }));
  afterEach(() => mock.timers.reset());

  function sembrarCartera() {
    const hoy = hoyISO();
    env.poner('facturas', 'a1', { empresaId: 'e-acme', empresaNombre: 'Acme', numeroFactura: 'F-001', valorTotal: 1_000_000, fecha: sumarDias(hoy, -60) });
    env.poner('facturas', 'a2', { empresaId: 'e-acme', empresaNombre: 'Acme', numeroFactura: 'F-002', valorTotal: 500_000, fecha: sumarDias(hoy, -3) });
    env.poner('facturas', 'b1', { empresaId: 'e-beta', empresaNombre: 'Beta', numeroFactura: 'F-010', valorTotal: 300_000, fecha: sumarDias(hoy, -5) });
    env.poner('facturas', 'g1', { empresaId: 'e-gamma', empresaNombre: 'Gamma', numeroFactura: 'F-020', valorTotal: 100_000, fecha: sumarDias(hoy, -10) });
    env.poner('recaudos', 'r1', { numeroFactura: 'F-002', valor: 500_000, empresaNombre: 'Acme' });
    env.poner('recaudos', 'r2', { numeroFactura: 'F-020', valor: 100_000, empresaNombre: 'Gamma' });
  }
  const cartera = (args) => ejecutarHerramienta(FS_AREA, 'consultar_cartera', args, {});
  const empresas = (r) => r.mostrados.map((e) => e.empresa);

  test('sin filtros: una fila por empresa con cifras, estado y suma del saldo de TODAS', async () => {
    sembrarCartera();
    const r = await cartera({});
    assert.equal(r.total, 3);
    assert.deepEqual(empresas(r), ['Acme', 'Beta', 'Gamma'], 'ordenadas por saldo, de mayor a menor');
    assert.equal(r.mostrados[0].estado, 'En mora');
    assert.equal(r.mostrados[1].estado, 'Al día');
    assert.equal(r.mostrados[2].estado, 'Pagado');
    assert.match(r.suma_saldo_pendiente_de_todos_los_resultados, /^\$1[.,]300[.,]000$/);
    assert.equal(r.plazo_de_pago_dias, 30);
  });

  test('el detalle de una empresa en mora dice qué factura venció y cuántos días lleva de mora', async () => {
    sembrarCartera();
    const acme = (await cartera({ empresa: 'acme' })).mostrados[0];
    assert.equal(acme.facturas_con_saldo, 1);
    assert.equal(acme.facturas_vencidas, 1);
    assert.equal(acme.dias_de_mora_maximos, 30, 'vencida hace 30 días: emitida hace 60 con plazo de 30');
    assert.match(acme.saldo_pendiente_de_la_empresa, /^\$1[.,]000[.,]000$/, 'F-002 está pagada; el saldo de Acme es el de F-001');
    assert.equal(acme.detalle_pendientes.length, 1);
    assert.equal(acme.detalle_pendientes[0].numeroFactura, 'F-001');
    assert.equal(acme.detalle_pendientes[0].diasMora, 30);
  });

  test('filtra por estado y por nombre de empresa (sin distinguir mayúsculas ni tildes)', async () => {
    sembrarCartera();
    assert.deepEqual(empresas(await cartera({ estado: 'En mora' })), ['Acme']);
    assert.deepEqual(empresas(await cartera({ estado: 'Pagado' })), ['Gamma']);
    assert.deepEqual(empresas(await cartera({ empresa: 'BETA' })), ['Beta']);
  });

  test('dias_mora_min: solo empresas con al menos una factura con esos días de mora o más', async () => {
    sembrarCartera();
    assert.deepEqual(empresas(await cartera({ dias_mora_min: '30' })), ['Acme']);
    assert.equal((await cartera({ dias_mora_min: '31' })).total, 0);
  });

  test('por defecto usa el año en curso, como la pantalla; otro año sin facturas no trae nada', async () => {
    sembrarCartera();
    assert.equal((await cartera({})).anio, Number(hoyISO().slice(0, 4)));
    assert.equal((await cartera({ anio: '2019' })).total, 0);
  });

  test('un año o unos días de mora que no son números devuelven error', async () => {
    sembrarCartera();
    await assert.rejects(cartera({ anio: 'veinte' }), /Indica el año con cuatro cifras/);
    await assert.rejects(cartera({ dias_mora_min: 'treinta' }), /Indica los días de mora como número entero/);
  });
});

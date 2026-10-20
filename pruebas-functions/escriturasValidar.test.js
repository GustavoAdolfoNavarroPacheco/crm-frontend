// Validación de los datos que el asistente quiere escribir (functions/asistenteAreas/escrituras/validar.js). Es la puerta de todas las
// escrituras: un dato que no pasa aquí no llega a Firestore. Estas pruebas no dependen de ninguna entidad concreta.
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const env = require('./_entorno');

const { validarValor, validarRegistro, limpiarTexto } = env.cargar('asistenteAreas/escrituras/validar.js');

describe('texto', () => {
  test('quita caracteres de control y de marcado, colapsa espacios y recorta', () => {
    assert.equal(limpiarTexto('  Proyecto\t<b>X</b>\u0000  nuevo '), 'Proyecto b X /b nuevo');
  });

  test('respeta el mínimo y el máximo del campo, y rechaza lo vacío', () => {
    const def = { tipo: 'texto', etiqueta: 'El nombre', min: 3, max: 10 };
    assert.equal(validarValor(def, '  Ana  ').valor, 'Ana');
    assert.equal(validarValor(def, 'Ab').ok, false);
    assert.match(validarValor(def, 'Ab').error, /muy corto/);
    assert.match(validarValor(def, 'x'.repeat(11)).error, /muy largo/);
    assert.match(validarValor(def, '   ').error, /no puede quedar vacío/);
  });
});

describe('enum', () => {
  const def = { tipo: 'enum', etiqueta: 'El estado', valores: ['Activo', 'Pausado', 'Cerrado'] };

  test('acepta el valor exacto y también sin mayúsculas ni tildes, pero guarda el valor del CRM', () => {
    assert.equal(validarValor(def, 'Pausado').valor, 'Pausado');
    assert.equal(validarValor(def, 'pausado').valor, 'Pausado');
    assert.equal(validarValor(def, '  ACTIVO ').valor, 'Activo');
  });

  test('un valor que no existe devuelve las opciones válidas, para que el modelo pregunte', () => {
    const r = validarValor(def, 'Suspendido');
    assert.equal(r.ok, false);
    assert.equal(r.error, 'El estado debe ser uno de: Activo, Pausado, Cerrado.');
  });
});

describe('montos, enteros y booleanos', () => {
  test('un monto acepta 4500000, 4.500.000 y $4.500.000, y rechaza el texto y los negativos', () => {
    const def = { tipo: 'monto', etiqueta: 'El valor' };
    assert.equal(validarValor(def, '4.500.000').valor, 4500000);
    assert.equal(validarValor(def, '$4500000').valor, 4500000);
    assert.match(validarValor(def, 'cuatro millones').error, /número en pesos/);
    assert.match(validarValor(def, '-5').error, /no puede ser negativo/);
  });

  test('un entero respeta su rango', () => {
    const def = { tipo: 'entero', etiqueta: 'La capacidad', min: 1, max: 500 };
    assert.equal(validarValor(def, '12').valor, 12);
    assert.match(validarValor(def, '0').error, /entero entre 1 y 500/);
    assert.match(validarValor(def, '2.5').error, /entero/);
  });

  test('un booleano solo acepta sí o no', () => {
    const def = { tipo: 'booleano', etiqueta: 'Activo' };
    assert.equal(validarValor(def, 'sí').valor, true);
    assert.equal(validarValor(def, 'No').valor, false);
    assert.match(validarValor(def, 'quizás').error, /sí o no/);
  });
});

describe('fecha', () => {
  const def = { tipo: 'fecha', etiqueta: 'La fecha de inicio' };

  test('una fecha concreta se guarda como YYYY-MM-DD, aunque la escriba la persona de otra forma', () => {
    assert.equal(validarValor(def, '2026-09-01').valor, '2026-09-01');
    assert.equal(validarValor(def, '1 sept 2026').valor, '2026-09-01');
    assert.equal(validarValor(def, '5/8/2026').valor, '2026-08-05');
  });

  test('un mes, un rango o una fecha que no existe no sirven para guardar', () => {
    assert.match(validarValor(def, 'sept 2026').error, /fecha concreta/);
    assert.match(validarValor(def, '31 feb 2026').error, /fecha concreta/);
    assert.match(validarValor(def, 'mañana').error, /fecha concreta/);
  });
});

describe('correo, teléfono y NIT', () => {
  test('el correo se guarda en minúsculas y un correo mal formado se rechaza', () => {
    const def = { tipo: 'correo', etiqueta: 'El correo' };
    assert.equal(validarValor(def, '  Ana@Campuslands.com ').valor, 'ana@campuslands.com');
    assert.match(validarValor(def, 'ana@campuslands').error, /correo válido/);
  });

  test('el teléfono guarda solo dígitos y exige entre 7 y 15', () => {
    const def = { tipo: 'telefono', etiqueta: 'El teléfono' };
    assert.equal(validarValor(def, '+57 300 123 4567').valor, '573001234567');
    assert.match(validarValor(def, '12345').error, /entre 7 y 15 dígitos/);
  });

  test('el NIT conserva dígitos y guion; un NIT demasiado corto se rechaza', () => {
    const def = { tipo: 'nit', etiqueta: 'El NIT' };
    assert.equal(validarValor(def, ' 900.123.456-7 ').valor, '900123456-7');
    assert.match(validarValor(def, '123').error, /al menos 6 dígitos/);
  });
});

describe('registro completo', () => {
  const campos = {
    nombre: { tipo: 'texto', etiqueta: 'El nombre', obligatorio: true },
    estado: { tipo: 'enum', etiqueta: 'El estado', valores: ['Activo', 'Pausado'], obligatorio: false },
    valor: { tipo: 'monto', etiqueta: 'El valor', obligatorio: false },
  };

  test('devuelve solo los campos validados y avisa de todo lo que falta, de una vez', () => {
    const r = validarRegistro(campos, { estado: 'pausado', valor: 'mucho' });
    assert.deepEqual(r.valores, { estado: 'Pausado' });
    assert.deepEqual(r.errores, ['Falta El nombre.', 'El valor debe ser un número en pesos, sin texto (p. ej. 4500000).']);
  });

  test('un campo que no existe en la entidad se rechaza: nunca se escribe un dato fuera del esquema', () => {
    const r = validarRegistro(campos, { nombre: 'X', creadoPor: 'alguien' });
    assert.equal(r.errores.length, 1);
    assert.match(r.errores[0], /«creadoPor» no es un campo válido/);
    assert.equal('creadoPor' in r.valores, false);
  });

  test('en un cambio parcial (parcial: true) no se exigen los obligatorios que no se tocan', () => {
    const r = validarRegistro(campos, { valor: '900000' }, { parcial: true });
    assert.deepEqual(r, { valores: { valor: 900000 }, errores: [] });
  });

  test('un dato que no es un objeto no se acepta como registro', () => {
    assert.equal(validarRegistro(campos, 'texto').errores[0], 'Falta El nombre.');
  });
});

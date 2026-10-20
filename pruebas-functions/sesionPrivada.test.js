// WhatsApp Login y Sesión Privada (asistenteAreas/sesionPrivada.js): usuario por defecto, contraseña de seguridad máxima con hash,
// bloqueo tras 5 intentos, sesión que se cierra a los 20 minutos sin escribir y restablecimiento por un administrador.
const { test, describe, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const env = require('./_entorno');

const sp = env.cargar('asistenteAreas/sesionPrivada.js');

const EMAIL = 'gabriela.pedraza@campuslands.com';
const CLAVE = 'Segura#2026';

beforeEach(() => {
  env.limpiarTodo();
});

const configurar = (extra = {}) => sp.configurar({ email: EMAIL, usuario: 'GabrielaPedraza', contrasena: CLAVE, ...extra });
const codigoDe = async (promesa) => { try { await promesa; } catch (err) { return err.codigo; } return null; };

describe('usuario y contraseña', () => {
  test('el usuario por defecto sale del correo: gabriela.pedraza@… → GabrielaPedraza', () => {
    assert.equal(sp.usuarioPorDefecto('gabriela.pedraza@campuslands.com'), 'GabrielaPedraza');
    assert.equal(sp.usuarioPorDefecto('ANA@x.com'), 'Ana');
    assert.equal(sp.usuarioPorDefecto('juan_perez-ruiz@x.com'), 'JuanPerezRuiz');
  });

  test('la contraseña debe cumplir los cuatro requisitos: 8 caracteres, mayúscula, número y símbolo', () => {
    assert.deepEqual(sp.requisitosContrasena('abc'), { longitud: false, mayuscula: false, numero: false, simbolo: false });
    assert.deepEqual(sp.requisitosContrasena('Segura#2026'), { longitud: true, mayuscula: true, numero: true, simbolo: true });
    assert.equal(sp.contrasenaFuerte('Segura2026'), false, 'sin símbolo no llega al máximo');
    assert.equal(sp.contrasenaFuerte('Segura#2026'), true);
  });

  test('una contraseña débil o un usuario inválido no se aceptan', async () => {
    assert.equal(await codigoDe(configurar({ contrasena: 'segura2026' })), 'invalido');
    assert.equal(await codigoDe(configurar({ usuario: 'ab' })), 'invalido');
    assert.equal(await codigoDe(configurar({ usuario: 'con espacio' })), 'invalido');
    assert.equal((await sp.estado(EMAIL)).configurado, false);
  });
});

describe('credenciales', () => {
  test('la primera vez se configuran sin pedir nada, y la contraseña se guarda con hash (nunca en claro)', async () => {
    await configurar();
    const guardado = env.leer('whatsapp_login', EMAIL);
    assert.equal(guardado.usuario, 'GabrielaPedraza');
    assert.equal(guardado.alg, 'scrypt');
    assert.ok(!JSON.stringify(guardado).includes(CLAVE), 'la contraseña no aparece en el documento');
    assert.equal((await sp.estado(EMAIL)).configurado, true);
  });

  test('verificar acepta el usuario sin distinguir mayúsculas y rechaza una contraseña distinta', async () => {
    await configurar();
    await sp.verificar({ email: EMAIL, usuario: 'gabrielapedraza', contrasena: CLAVE });
    assert.equal(await codigoDe(sp.verificar({ email: EMAIL, usuario: 'GabrielaPedraza', contrasena: 'Otra#2026' })), 'credenciales');
  });

  test('sin configurar, verificar lo dice', async () => {
    assert.equal(await codigoDe(sp.verificar({ email: EMAIL, usuario: 'x', contrasena: 'y' })), 'sin_configurar');
  });

  test('una vez configuradas, cambiarlas exige las actuales; con ellas se cambian y las sesiones abiertas se cierran', async () => {
    await configurar();
    await sp.iniciarSesion({ email: EMAIL, canal: 'web', usuario: 'GabrielaPedraza', contrasena: CLAVE });
    assert.equal(await codigoDe(configurar({ contrasena: 'Nueva#2026x' })), 'credenciales');
    assert.equal(await codigoDe(configurar({ contrasena: 'Nueva#2026x', actual: { usuario: 'GabrielaPedraza', contrasena: 'mal' } })), 'credenciales');
    await configurar({ contrasena: 'Nueva#2026x', actual: { usuario: 'GabrielaPedraza', contrasena: CLAVE } });
    await sp.verificar({ email: EMAIL, usuario: 'GabrielaPedraza', contrasena: 'Nueva#2026x' });
    assert.equal((await sp.estadoSesion(EMAIL, 'web')).activa, false);
  });

  test('5 intentos fallidos bloquean 15 minutos, incluso con la contraseña correcta; un administrador lo desbloquea', async () => {
    await configurar();
    for (let i = 0; i < 4; i += 1) assert.equal(await codigoDe(sp.verificar({ email: EMAIL, usuario: 'GabrielaPedraza', contrasena: 'mal' })), 'credenciales');
    assert.equal(await codigoDe(sp.verificar({ email: EMAIL, usuario: 'GabrielaPedraza', contrasena: 'mal' })), 'bloqueado');
    assert.equal(await codigoDe(sp.verificar({ email: EMAIL, usuario: 'GabrielaPedraza', contrasena: CLAVE })), 'bloqueado');
    assert.ok((await sp.estado(EMAIL)).bloqueadoHasta);
    await sp.desbloquear({ email: EMAIL, actor: 'ceo@campuslands.com' });
    await sp.verificar({ email: EMAIL, usuario: 'GabrielaPedraza', contrasena: CLAVE });
  });
});

describe('sesión privada', () => {
  beforeEach(configurar);

  test('se abre con las credenciales y se cierra a los 20 minutos sin escribir', async () => {
    assert.equal((await sp.estadoSesion(EMAIL, 'web')).activa, false);
    await sp.iniciarSesion({ email: EMAIL, canal: 'web', usuario: 'GabrielaPedraza', contrasena: CLAVE });
    assert.equal((await sp.estadoSesion(EMAIL, 'web')).activa, true);
    assert.equal((await sp.estadoSesion(EMAIL, 'web', Date.now() + 19 * 60_000)).activa, true);
    assert.equal((await sp.estadoSesion(EMAIL, 'web', Date.now() + 21 * 60_000)).activa, false);
  });

  test('cada canal tiene su propia sesión', async () => {
    await sp.iniciarSesion({ email: EMAIL, canal: 'whatsapp', usuario: 'GabrielaPedraza', contrasena: CLAVE });
    assert.equal((await sp.estadoSesion(EMAIL, 'whatsapp')).activa, true);
    assert.equal((await sp.estadoSesion(EMAIL, 'web')).activa, false);
  });

  test('con credenciales incorrectas no se abre', async () => {
    assert.equal(await codigoDe(sp.iniciarSesion({ email: EMAIL, canal: 'web', usuario: 'GabrielaPedraza', contrasena: 'mal' })), 'credenciales');
    assert.equal((await sp.estadoSesion(EMAIL, 'web')).activa, false);
  });

  test('escribir mantiene viva la sesión; cerrarInactivas cierra solo las vencidas y dice cuáles', async () => {
    await sp.iniciarSesion({ email: EMAIL, canal: 'whatsapp', usuario: 'GabrielaPedraza', contrasena: CLAVE });
    await sp.iniciarSesion({ email: EMAIL, canal: 'web', usuario: 'GabrielaPedraza', contrasena: CLAVE });
    assert.deepEqual(await sp.cerrarInactivas(Date.now() + 10 * 60_000), []);
    assert.equal(await sp.tocarSesion(EMAIL, 'web'), true);
    const cerradas = await sp.cerrarInactivas(Date.now() + 25 * 60_000);
    assert.deepEqual(cerradas.map((c) => c.canal).sort(), ['web', 'whatsapp']);
    assert.equal((await sp.estadoSesion(EMAIL, 'whatsapp')).activa, false);
    assert.equal(await sp.tocarSesion(EMAIL, 'whatsapp'), false);
  });

  test('un canal inválido se rechaza', async () => {
    assert.equal(await codigoDe(sp.estadoSesion(EMAIL, 'sms')), 'invalido');
  });
});

describe('administración', () => {
  test('listar no trae el hash ni la sal; restablecer deja a la persona como la primera vez y cierra sus sesiones', async () => {
    await configurar();
    await sp.iniciarSesion({ email: EMAIL, canal: 'web', usuario: 'GabrielaPedraza', contrasena: CLAVE });
    const lista = await sp.listarAdmin();
    assert.equal(lista.length, 1);
    assert.equal(lista[0].usuario, 'GabrielaPedraza');
    assert.ok(!JSON.stringify(lista).match(/hash|sal"/), 'no se expone el hash');
    await sp.restablecer({ email: EMAIL, actor: 'ceo@campuslands.com' });
    assert.equal((await sp.estado(EMAIL)).configurado, false);
    assert.equal((await sp.estadoSesion(EMAIL, 'web')).activa, false);
    assert.ok(env.todos('whatsapp_login_auditoria').some((a) => a.accion === 'restablecer' && a.actor === 'ceo@campuslands.com'));
  });
});

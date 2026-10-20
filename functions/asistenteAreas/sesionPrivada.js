// WhatsApp Login y Sesión Privada de Orbit.
//
// Orbit tiene dos tipos de sesión, uno por canal (web y WhatsApp):
//   · Sesión Segura: siempre está. Solo consulta (leer). No pide nada.
//   · Sesión Privada: la única que puede crear, editar o eliminar. Se abre con el usuario y la contraseña de WhatsApp Login y se cierra
//     sola tras 10 minutos sin que la persona escriba.
//
// Las credenciales las pone la persona. La contraseña se guarda con hash (scrypt, con sal propia): nadie puede verla, ni el equipo de
// desarrollo. Si se olvida, un DEV, CEO o Coordinador de Operaciones restablece las credenciales y la persona pone unas nuevas.
// Tras 5 intentos fallidos las credenciales se bloquean 15 minutos (o hasta que alguien de esos roles las desbloquee).
// Todo vive solo en el servidor (Admin SDK): firestore.rules cierra estas colecciones al cliente.

const crypto = require('node:crypto');
const { getFirestore } = require('firebase-admin/firestore');

const COLECCION_LOGIN = 'whatsapp_login';
const COLECCION_SESIONES = 'orbit_sesiones_privadas';
const COLECCION_AUDITORIA = 'whatsapp_login_auditoria';
const MINUTOS_INACTIVIDAD = 10;
const MAX_FALLOS = 5;
const MINUTOS_BLOQUEO = 15;
const CANALES = ['web', 'whatsapp'];
const SCRYPT = { N: 16384, r: 8, p: 1, keylen: 64 };
const MAX_CONTRASENA = 128;

const db = () => getFirestore();
const MS_MINUTO = 60_000;

/** Un error con un código que la pantalla y el bot saben explicar. */
class ErrorLogin extends Error {
  constructor(codigo, mensaje, extra = {}) {
    super(mensaje);
    this.name = 'ErrorLogin';
    this.codigo = codigo;
    Object.assign(this, extra);
  }
}

// ---------------------------------------------------------------------------------------------
// Usuario y contraseña: reglas (la pantalla tiene un espejo en src/features/orbit/data/contrasena.ts)
// ---------------------------------------------------------------------------------------------

/** Usuario por defecto: el nombre que sale del correo. gabriela.pedraza@campuslands.com → GabrielaPedraza. */
function usuarioPorDefecto(email) {
  const local = String(email || '').split('@')[0];
  const partes = local.split(/[._\-+]+/).filter(Boolean);
  const nombre = partes.map((p) => p.charAt(0).toUpperCase() + p.slice(1).toLowerCase()).join('');
  return nombre || 'Usuario';
}

const claveUsuario = (usuario) => String(usuario || '').trim().toLowerCase();

/** Devuelve el usuario limpio o lanza ErrorLogin('invalido'). */
function validarUsuario(usuario) {
  const limpio = String(usuario || '').trim();
  if (limpio.length < 3 || limpio.length > 40) throw new ErrorLogin('invalido', 'El usuario debe tener entre 3 y 40 caracteres.');
  if (!/^[\p{L}\p{N}._-]+$/u.test(limpio)) throw new ErrorLogin('invalido', 'El usuario solo puede tener letras, números, punto, guion y guion bajo.');
  return limpio;
}

/** Los cuatro requisitos de una contraseña. Para ser aceptada debe cumplir todos (seguridad máxima). */
function requisitosContrasena(contrasena) {
  const texto = String(contrasena || '');
  return {
    longitud: texto.length >= 8,
    mayuscula: /\p{Lu}/u.test(texto),
    numero: /\p{N}/u.test(texto),
    simbolo: /[^\p{L}\p{N}\s]/u.test(texto),
  };
}

const contrasenaFuerte = (contrasena) => Object.values(requisitosContrasena(contrasena)).every(Boolean);

function validarContrasenaNueva(contrasena) {
  const texto = String(contrasena || '');
  if (texto.length > MAX_CONTRASENA) throw new ErrorLogin('invalido', `La contraseña es muy larga (máximo ${MAX_CONTRASENA} caracteres).`);
  if (!contrasenaFuerte(texto)) {
    throw new ErrorLogin('invalido', 'La contraseña debe tener 8 o más caracteres, una mayúscula, un número y un símbolo.');
  }
  return texto;
}

// ---------------------------------------------------------------------------------------------
// Hash de la contraseña
// ---------------------------------------------------------------------------------------------

function hashear(contrasena) {
  const sal = crypto.randomBytes(16);
  const hash = crypto.scryptSync(String(contrasena).normalize('NFKC'), sal, SCRYPT.keylen, { N: SCRYPT.N, r: SCRYPT.r, p: SCRYPT.p });
  return { alg: 'scrypt', N: SCRYPT.N, r: SCRYPT.r, p: SCRYPT.p, sal: sal.toString('hex'), hash: hash.toString('hex') };
}

function coincideContrasena(contrasena, registro) {
  const calculado = crypto.scryptSync(String(contrasena || '').normalize('NFKC'), Buffer.from(registro.sal, 'hex'), Buffer.from(registro.hash, 'hex').length, { N: registro.N, r: registro.r, p: registro.p });
  const esperado = Buffer.from(registro.hash, 'hex');
  return calculado.length === esperado.length && crypto.timingSafeEqual(calculado, esperado);
}

// ---------------------------------------------------------------------------------------------
// Credenciales
// ---------------------------------------------------------------------------------------------

const refLogin = (email) => db().collection(COLECCION_LOGIN).doc(String(email).toLowerCase());

async function auditar(accion, { email, actor, detalle }) {
  await db().collection(COLECCION_AUDITORIA).add({ accion, email: String(email).toLowerCase(), actor: String(actor || email).toLowerCase(), detalle: detalle || null, en: Date.now() });
}

/** Lo que la persona puede saber de su configuración (nunca el hash ni el usuario guardado: el apartado está bloqueado). */
async function estado(email) {
  const snap = await refLogin(email).get();
  const datos = snap.exists ? snap.data() : null;
  const configurado = !!(datos && datos.hash);
  return {
    configurado,
    usuarioSugerido: usuarioPorDefecto(email),
    bloqueadoHasta: configurado && datos.bloqueadoHasta && datos.bloqueadoHasta > Date.now() ? datos.bloqueadoHasta : null,
  };
}

/**
 * Comprueba usuario y contraseña. Cuenta los intentos fallidos: al llegar a 5 bloquea 15 minutos. Lanza ErrorLogin con
 * `sin_configurar`, `bloqueado` o `credenciales` (y los intentos que quedan).
 */
async function verificar({ email, usuario, contrasena }) {
  const ref = refLogin(email);
  const resultado = await db().runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const datos = snap.exists ? snap.data() : null;
    if (!datos || !datos.hash) return { tipo: 'sin_configurar' };
    const ahora = Date.now();
    if (datos.bloqueadoHasta && datos.bloqueadoHasta > ahora) return { tipo: 'bloqueado', hasta: datos.bloqueadoHasta };
    // Se calculan las dos comparaciones siempre, para que el tiempo no delate cuál falló.
    const usuarioOk = claveUsuario(usuario) === datos.usuarioClave;
    const contrasenaOk = coincideContrasena(contrasena, datos);
    if (usuarioOk && contrasenaOk) {
      if (datos.fallos || datos.bloqueadoHasta) tx.update(ref, { fallos: 0, bloqueadoHasta: null });
      return { tipo: 'ok' };
    }
    const fallos = (datos.fallos || 0) + 1;
    if (fallos >= MAX_FALLOS) {
      const hasta = ahora + MINUTOS_BLOQUEO * MS_MINUTO;
      tx.update(ref, { fallos: 0, bloqueadoHasta: hasta });
      return { tipo: 'bloqueado', hasta, recienBloqueado: true };
    }
    tx.update(ref, { fallos });
    return { tipo: 'credenciales', restantes: MAX_FALLOS - fallos };
  });
  if (resultado.tipo === 'ok') return;
  if (resultado.tipo === 'sin_configurar') throw new ErrorLogin('sin_configurar', 'Todavía no configuraste tu WhatsApp Login. Hazlo en Orbit → Ajustes.');
  if (resultado.tipo === 'bloqueado') {
    const minutos = Math.max(1, Math.ceil((resultado.hasta - Date.now()) / MS_MINUTO));
    if (resultado.recienBloqueado) await auditar('bloqueo_por_intentos', { email, detalle: `${MAX_FALLOS} intentos fallidos` }).catch(() => {});
    throw new ErrorLogin('bloqueado', `Demasiados intentos fallidos. Tu WhatsApp Login está bloqueado ${minutos} min más. Un DEV, CEO o Coordinador de Operaciones puede desbloquearlo.`, { hasta: resultado.hasta });
  }
  throw new ErrorLogin('credenciales', `Usuario o contraseña incorrectos. Te quedan ${resultado.restantes} intento${resultado.restantes === 1 ? '' : 's'}.`, { restantes: resultado.restantes });
}

/**
 * Pone o cambia las credenciales de la persona. La primera vez no pide nada; después exige las credenciales actuales (el apartado
 * está bloqueado). La contraseña nueva debe ser de seguridad máxima.
 */
async function configurar({ email, usuario, contrasena, actual }) {
  const usuarioLimpio = validarUsuario(usuario);
  const contrasenaValida = validarContrasenaNueva(contrasena);
  const ref = refLogin(email);
  const previo = await ref.get();
  const existente = previo.exists ? previo.data() : null;
  const yaConfigurado = !!(existente && existente.hash);
  if (yaConfigurado) {
    if (!actual) throw new ErrorLogin('credenciales', 'Para cambiar tu WhatsApp Login debes ingresar el usuario y la contraseña actuales.');
    await verificar({ email, usuario: actual.usuario, contrasena: actual.contrasena });
  }
  const ahora = Date.now();
  await ref.set({
    usuario: usuarioLimpio,
    usuarioClave: claveUsuario(usuarioLimpio),
    ...hashear(contrasenaValida),
    fallos: 0,
    bloqueadoHasta: null,
    creadoEn: (existente && existente.creadoEn) || ahora,
    actualizadoEn: ahora,
  });
  await auditar(yaConfigurado ? 'cambio' : 'alta', { email });
  // Con credenciales nuevas, las sesiones privadas abiertas se cierran: quien las abrió conocía las anteriores.
  if (yaConfigurado) await cerrarSesiones(email, 'credenciales_cambiadas');
  return { configurado: true };
}

// ---------------------------------------------------------------------------------------------
// Sesión Privada
// ---------------------------------------------------------------------------------------------

const refSesion = (email, canal) => db().collection(COLECCION_SESIONES).doc(`${String(email).toLowerCase()}__${canal}`);

function validarCanal(canal) {
  if (!CANALES.includes(canal)) throw new ErrorLogin('invalido', 'El canal de la sesión no es válido.');
  return canal;
}

/** Abre la Sesión Privada de un canal (exige usuario y contraseña correctos). */
async function iniciarSesion({ email, canal, usuario, contrasena }) {
  validarCanal(canal);
  await verificar({ email, usuario, contrasena });
  const ahora = Date.now();
  await refSesion(email, canal).set({ email: String(email).toLowerCase(), canal, activa: true, inicio: ahora, ultimaActividad: ahora });
  await auditar('sesion_privada_iniciada', { email, detalle: canal }).catch(() => {});
  return { activa: true, expiraEn: ahora + MINUTOS_INACTIVIDAD * MS_MINUTO };
}

/** La sesión del canal está abierta y la persona escribió en los últimos 10 minutos. */
async function estadoSesion(email, canal, ahora = Date.now()) {
  validarCanal(canal);
  const snap = await refSesion(email, canal).get();
  const datos = snap.exists ? snap.data() : null;
  const activa = !!(datos && datos.activa && ahora - datos.ultimaActividad < MINUTOS_INACTIVIDAD * MS_MINUTO);
  return { activa, expiraEn: activa ? datos.ultimaActividad + MINUTOS_INACTIVIDAD * MS_MINUTO : null };
}

/** Cada mensaje de la persona en una sesión abierta la mantiene viva otros 10 minutos. */
async function tocarSesion(email, canal) {
  const { activa } = await estadoSesion(email, canal);
  if (activa) await refSesion(email, canal).update({ ultimaActividad: Date.now() });
  return activa;
}

async function cerrarSesion(email, canal, motivo = 'manual') {
  const snap = await refSesion(email, canal).get();
  if (snap.exists && snap.data().activa) await refSesion(email, canal).update({ activa: false, cerradaPor: motivo, cerradaEn: Date.now() });
}

async function cerrarSesiones(email, motivo) {
  await Promise.all(CANALES.map((canal) => cerrarSesion(email, canal, motivo)));
}

/** Cierra las sesiones sin actividad de más de 10 minutos y devuelve cuáles se cerraron (para avisar a quien escribía por WhatsApp). */
async function cerrarInactivas(ahora = Date.now()) {
  const snap = await db().collection(COLECCION_SESIONES).where('activa', '==', true).get();
  const cerradas = [];
  for (const doc of snap.docs) {
    const datos = doc.data();
    if (ahora - datos.ultimaActividad >= MINUTOS_INACTIVIDAD * MS_MINUTO) {
      await doc.ref.update({ activa: false, cerradaPor: 'inactividad', cerradaEn: ahora });
      cerradas.push({ email: datos.email, canal: datos.canal });
    }
  }
  return cerradas;
}

// ---------------------------------------------------------------------------------------------
// Administración (solo DEV, CEO y Coordinador de Operaciones; el permiso lo comprueba quien llama)
// ---------------------------------------------------------------------------------------------

/** Las credenciales de todas las personas, sin el hash. Las contraseñas no se pueden ver: solo se restablecen. */
async function listarAdmin() {
  const snap = await db().collection(COLECCION_LOGIN).get();
  const ahora = Date.now();
  return snap.docs.map((d) => {
    const datos = d.data();
    return {
      email: d.id,
      usuario: datos.usuario,
      actualizadoEn: datos.actualizadoEn || null,
      bloqueadoHasta: datos.bloqueadoHasta && datos.bloqueadoHasta > ahora ? datos.bloqueadoHasta : null,
    };
  });
}

/** Borra las credenciales de la persona y cierra sus sesiones privadas: queda como la primera vez y pone unas nuevas. */
async function restablecer({ email, actor }) {
  await refLogin(email).delete();
  await cerrarSesiones(email, 'restablecida');
  await auditar('restablecer', { email, actor });
}

async function desbloquear({ email, actor }) {
  const snap = await refLogin(email).get();
  if (!snap.exists) throw new ErrorLogin('sin_configurar', 'Esa persona todavía no configuró su WhatsApp Login.');
  await refLogin(email).update({ fallos: 0, bloqueadoHasta: null });
  await auditar('desbloquear', { email, actor });
}

module.exports = {
  ErrorLogin,
  MINUTOS_INACTIVIDAD,
  MAX_FALLOS,
  MINUTOS_BLOQUEO,
  usuarioPorDefecto,
  validarUsuario,
  requisitosContrasena,
  contrasenaFuerte,
  estado,
  verificar,
  configurar,
  iniciarSesion,
  estadoSesion,
  tocarSesion,
  cerrarSesion,
  cerrarInactivas,
  listarAdmin,
  restablecer,
  desbloquear,
};

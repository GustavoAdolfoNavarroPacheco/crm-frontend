// Entorno de pruebas de las Cloud Functions de Tech Leap: un Firestore EN MEMORIA y stubs de
// firebase-admin / firebase-functions, instalados en `require.cache` ANTES de cargar el código de
// `functions/`. Así se prueban de verdad index.js, techLeapAcciones.js y techLeapAssistant.js
// (permisos, transacciones, propuestas, webhook) sin emulador, sin red y sin tocar datos reales.
//
// Uso: `const { bd, cargar } = require('./_entorno');` y luego `cargar('index.js')`.

const path = require('node:path');
const Module = require('node:module');

const FUNCIONES = path.resolve(__dirname, '..', 'functions');

/** Registra `exportaciones` como el módulo `especificador`, tal como lo resolvería `functions/`. */
function instalarStub(especificador, exportaciones) {
  const archivo = require.resolve(especificador, { paths: [FUNCIONES] });
  const m = new Module(archivo);
  m.filename = archivo;
  m.loaded = true;
  m.exports = exportaciones;
  require.cache[archivo] = m;
}

// ---------------------------------------------------------------------------------------------
// Firestore en memoria
// ---------------------------------------------------------------------------------------------

const BORRAR = { __borrar: true };

/** Campos personales de un candidato: viven en `tech_leap_candidatos_datos`, nunca en el principal (ver reglas/candidatos.ts). */
const CAMPOS_DATOS_PERSONALES_CANDIDATO = ['documento', 'email', 'telefono', 'hojaVidaUrl', 'hojaVidaNombre', 'soportes', 'resultadosEvaluacion', 'observaciones'];

class Timestamp {
  constructor(ms) { this.ms = ms; }
  static now() { return new Timestamp(Date.now()); }
  static fromDate(d) { return new Timestamp(d.getTime()); }
  static fromMillis(ms) { return new Timestamp(ms); }
  toDate() { return new Date(this.ms); }
  toMillis() { return this.ms; }
}

const FieldValue = { delete: () => BORRAR };

/** Fallos a propósito para las pruebas: `lecturas` son colecciones cuya lectura falla; `retraso` hace que una lectura
 * tarde (`{ coleccion, ms }`, una sola vez), para forzar el orden en que terminan las búsquedas. */
const fallos = { lecturas: new Set(), escrituras: new Set(), retraso: null };
/** Cada lote confirmado (`batch().commit()`), como lista de rutas de documentos. */
const lotes = [];
/** Cada lote confirmado con TODAS sus operaciones («borrar:ruta», «crear:ruta», «cambiar:ruta»), para comprobar que un cambio y su evento de historial viajan juntos. */
const operacionesLotes = [];
const fallarEscritura = (coleccion) => { if (fallos.escrituras.has(coleccion)) throw Object.assign(new Error('Firestore no disponible'), { code: 14 }); };

/** Firestore rechaza `undefined` en cualquier campo, igual que el Admin SDK (salvo ignoreUndefinedProperties, que el proyecto no usa). */
function sinIndefinidos(valor, ruta = 'datos') {
  if (valor === undefined) throw new Error(`Cannot use "undefined" as a Firestore value (${ruta}).`);
  if (valor === null || typeof valor !== 'object') return;
  if (valor instanceof Timestamp || valor === BORRAR || valor instanceof Date) return;
  for (const [clave, v] of Object.entries(valor)) sinIndefinidos(v, `${ruta}.${clave}`);
}

/** Copia profunda que conserva Timestamps y el marcador de borrado. */
function clonar(valor) {
  if (valor === null || typeof valor !== 'object') return valor;
  if (valor instanceof Timestamp || valor === BORRAR || valor instanceof Date) return valor;
  if (Array.isArray(valor)) return valor.map(clonar);
  return Object.fromEntries(Object.entries(valor).map(([k, v]) => [k, clonar(v)]));
}

/** Aplica un `update()` de Firestore: claves con punto (`accion.estado`) y FieldValue.delete(). */
function aplicarUpdate(actual, cambios) {
  const resultado = clonar(actual);
  for (const [clave, valor] of Object.entries(cambios)) {
    const partes = clave.split('.');
    let nodo = resultado;
    for (let i = 0; i < partes.length - 1; i += 1) {
      if (typeof nodo[partes[i]] !== 'object' || nodo[partes[i]] === null) nodo[partes[i]] = {};
      nodo = nodo[partes[i]];
    }
    const ultima = partes[partes.length - 1];
    if (valor === BORRAR) delete nodo[ultima];
    else nodo[ultima] = clonar(valor);
  }
  return resultado;
}

function crearBd() {
  /** @type {Map<string, Record<string, unknown>>} clave `coleccion/id` → datos */
  const docs = new Map();
  let secuencia = 0;
  let colaTransacciones = Promise.resolve();

  const refDe = (coleccion, id) => ({
    id,
    path: `${coleccion}/${id}`,
    coleccion,
    async get() {
      if (fallos.lecturas.has(coleccion)) throw Object.assign(new Error('Firestore no disponible'), { code: 14 });
      const datos = docs.get(`${coleccion}/${id}`);
      return { id, exists: datos !== undefined, data: () => (datos === undefined ? undefined : clonar(datos)), ref: refDe(coleccion, id) };
    },
    /** Como en Firestore: con `{ merge: true }` conserva los campos que no vienen en `datos`. */
    async set(datos, opciones) {
      fallarEscritura(coleccion);
      sinIndefinidos(datos);
      const previo = docs.get(`${coleccion}/${id}`);
      const combinado = opciones && opciones.merge && previo !== undefined ? { ...previo, ...clonar(datos) } : clonar(datos);
      docs.set(`${coleccion}/${id}`, combinado);
    },
    /** Como en Firestore: falla con ALREADY_EXISTS (código 6) si el documento ya está. */
    async create(datos) {
      if (docs.has(`${coleccion}/${id}`)) throw Object.assign(new Error(`ALREADY_EXISTS: ${coleccion}/${id}`), { code: 6 });
      fallarEscritura(coleccion);
      sinIndefinidos(datos);
      docs.set(`${coleccion}/${id}`, clonar(datos));
    },
    async update(cambios) {
      const actual = docs.get(`${coleccion}/${id}`);
      if (actual === undefined) throw new Error(`NOT_FOUND: ${coleccion}/${id}`);
      sinIndefinidos(cambios);
      docs.set(`${coleccion}/${id}`, aplicarUpdate(actual, cambios));
    },
    async delete() { docs.delete(`${coleccion}/${id}`); },
  });

  const valorEn = (datos, campo) => campo.split('.').reduce((n, k) => (n == null ? undefined : n[k]), datos);
  const cumple = (datos, [campo, op, esperado]) => {
    const v = valorEn(datos, campo);
    switch (op) {
      case '==': return v === esperado;
      case 'in': return esperado.includes(v);
      case 'array-contains': return Array.isArray(v) && v.includes(esperado);
      case 'array-contains-any': return Array.isArray(v) && v.some((x) => esperado.includes(x));
      default: throw new Error(`Operador no soportado en el Firestore de prueba: ${op}`);
    }
  };

  const consulta = (coleccion, filtros) => ({
    where: (campo, op, valor) => consulta(coleccion, [...filtros, [campo, op, valor]]),
    async get() {
      if (fallos.lecturas.has(coleccion)) throw Object.assign(new Error('Firestore no disponible'), { code: 14 });
      if (fallos.retraso && fallos.retraso.coleccion === coleccion) {
        const { ms } = fallos.retraso;
        fallos.retraso = null;
        await new Promise((resolver) => setTimeout(resolver, ms));
      }
      const lista = [...docs.entries()]
        .filter(([clave]) => clave.startsWith(`${coleccion}/`))
        .filter(([, datos]) => filtros.every((f) => cumple(datos, f)))
        .map(([clave, datos]) => {
          const id = clave.slice(coleccion.length + 1);
          return { id, exists: true, data: () => clonar(datos), ref: refDe(coleccion, id) };
        });
      return { docs: lista, size: lista.length, empty: lista.length === 0 };
    },
    count: () => ({ get: async () => ({ data: () => ({ count: [...docs.keys()].filter((k) => k.startsWith(`${coleccion}/`)).length }) }) }),
  });

  const bd = {
    collection: (coleccion) => ({
      ...consulta(coleccion, []),
      // Sin argumento, `doc()` genera un id nuevo, como Firestore.
      doc: (id) => refDe(coleccion, id === undefined ? `auto_${++secuencia}` : String(id)),
      async add(datos) {
        secuencia += 1;
        const id = `auto_${secuencia}`;
        fallarEscritura(coleccion);
        sinIndefinidos(datos);
        docs.set(`${coleccion}/${id}`, clonar(datos));
        return refDe(coleccion, id);
      },
    }),
    /** Lote: las operaciones se aplican juntas al confirmar, y cada confirmación queda registrada en `lotes` (rutas de los documentos). */
    batch() {
      const operaciones = [];
      return {
        delete: (ref) => { operaciones.push({ tipo: 'borrar', ref }); },
        set: (ref, datos) => { operaciones.push({ tipo: 'crear', ref, datos }); },
        update: (ref, cambios) => { operaciones.push({ tipo: 'cambiar', ref, cambios }); },
        commit: async () => {
          // `lotes` conserva su sentido original: las rutas BORRADAS en cada lote.
          lotes.push(operaciones.filter((o) => o.tipo === 'borrar').map((o) => o.ref.path));
          operacionesLotes.push(operaciones.map((o) => `${o.tipo}:${o.ref.path.replace(/\/[^/]+$/, o.tipo === 'crear' ? '/*' : '$&')}`));
          for (const o of operaciones) {
            if (o.tipo === 'borrar') await o.ref.delete();
            else if (o.tipo === 'crear') await o.ref.set(o.datos);
            else await o.ref.update(o.cambios);
          }
        },
      };
    },
    /** Transacción: las escrituras se aplican al terminar `fn`, como en Firestore. Se ejecutan de una en una:
     * es el resultado práctico del reintento optimista de Firestore (la segunda ve lo que dejó la primera). */
    runTransaction(fn) {
      const ejecutar = async () => {
        const escrituras = [];
        const tx = {
          get: (ref) => ref.get(),
          update: (ref, cambios) => escrituras.push(() => ref.update(cambios)),
          set: (ref, datos) => escrituras.push(() => ref.set(datos)),
          delete: (ref) => escrituras.push(() => ref.delete()),
        };
        const resultado = await fn(tx);
        for (const aplicar of escrituras) await aplicar();
        return resultado;
      };
      const turno = colaTransacciones.then(ejecutar);
      colaTransacciones = turno.catch(() => {});
      return turno;
    },
  };

  return {
    bd,
    /** Siembra un documento (con id explícito). */
    poner(coleccion, id, datos) { docs.set(`${coleccion}/${id}`, clonar(datos)); },
    /** Un usuario como lo guarda el CRM: la cuenta va en allowed_users y el celular y la función en allowed_users_privado. */
    ponerUsuario(email, datos) {
      const { celular, funcionTechLeap, ...cuenta } = datos;
      const correo = String(email).toLowerCase();
      docs.set(`allowed_users/${correo}`, clonar(cuenta));
      const privado = {};
      if (celular !== undefined) privado.celular = celular;
      if (funcionTechLeap !== undefined) privado.funcionTechLeap = funcionTechLeap;
      // Como `poner`: reemplaza lo anterior. Sin celular ni función, el documento privado no existe.
      if (Object.keys(privado).length) docs.set(`allowed_users_privado/${correo}`, clonar(privado));
      else docs.delete(`allowed_users_privado/${correo}`);
    },
    /** Siembra un candidato como lo deja el modelo de G-01: el principal sin datos personales, los datos personales en
     * `tech_leap_candidatos_datos` (mismo id) y el índice por cédula normalizada en `tech_leap_candidatos_cedulas`. */
    sembrarCandidato(id, datos) {
      const principal = {};
      const personales = {};
      for (const [clave, valor] of Object.entries(datos)) {
        (CAMPOS_DATOS_PERSONALES_CANDIDATO.includes(clave) ? personales : principal)[clave] = valor;
      }
      docs.set(`tech_leap_candidatos/${id}`, clonar(principal));
      docs.set(`tech_leap_candidatos_datos/${id}`, clonar(personales));
      if (personales.documento) {
        docs.set(`tech_leap_candidatos_cedulas/${String(personales.documento).replace(/\s+/g, '')}`, { candidatoId: id });
      }
    },
    /** Datos actuales de un documento, o undefined. */
    leer(coleccion, id) { const d = docs.get(`${coleccion}/${id}`); return d === undefined ? undefined : clonar(d); },
    /** Todos los documentos de una colección como `{ id, ...datos }`. */
    todos(coleccion) {
      return [...docs.entries()].filter(([k]) => k.startsWith(`${coleccion}/`)).map(([k, d]) => ({ id: k.slice(coleccion.length + 1), ...clonar(d) }));
    },
    limpiar() { docs.clear(); secuencia = 0; },
  };
}

const almacen = crearBd();

// ---------------------------------------------------------------------------------------------
// Stubs de firebase-admin y firebase-functions
// ---------------------------------------------------------------------------------------------

/** Archivos de Storage borrados (`{ bucket, ruta }`), para comprobar la limpieza de la hoja de vida. */
const archivosBorrados = [];
/** Secretos que verán las funciones (`defineSecret('X').value()`). */
const secretos = {
  DEEPSEEK_API_KEY: 'clave-deepseek-de-prueba',
  WHATSAPP_ACCESS_TOKEN: 'token-whatsapp-de-prueba',
  WHATSAPP_PHONE_NUMBER_ID: '555000111',
  WHATSAPP_APP_SECRET: 'secreto-de-la-app',
  WHATSAPP_VERIFY_TOKEN: 'token-de-verificacion',
};
/** Registro de logs (`{ nivel, args }`). */
const logs = [];

class HttpsError extends Error {
  constructor(code, message) { super(message); this.code = code; }
}

instalarStub('firebase-admin/app', { initializeApp: () => ({}) });
instalarStub('firebase-admin/firestore', { getFirestore: () => almacen.bd, Timestamp, FieldValue });
instalarStub('firebase-admin/storage', {
  getStorage: () => ({
    bucket: (bucket) => ({ file: (ruta) => ({ delete: async () => { archivosBorrados.push({ bucket, ruta }); } }) }),
  }),
});
instalarStub('firebase-functions/v2/scheduler', { onSchedule: (_programa, manejador) => manejador });
instalarStub('firebase-functions/v2/https', { onCall: (_opciones, manejador) => manejador, onRequest: (_opciones, manejador) => manejador, HttpsError });
instalarStub('firebase-functions/params', { defineSecret: (nombre) => ({ value: () => secretos[nombre] }) });
instalarStub('firebase-functions/logger', {
  info: (...args) => logs.push({ nivel: 'info', args }),
  warn: (...args) => logs.push({ nivel: 'warn', args }),
  error: (...args) => logs.push({ nivel: 'error', args }),
});

// Cloud Tasks: la cola guarda las tareas encoladas y el id de cada una, para simular el rechazo de duplicados. Las pruebas
// despachan las tareas al worker (ver index.test.js); `fallar` simula una cola caída.
const colaTareas = { encoladas: [], ids: new Set(), fallar: false };
instalarStub('firebase-functions/v2/tasks', { onTaskDispatched: (_opciones, manejador) => manejador });
instalarStub('firebase-admin/functions', {
  getFunctions: () => ({
    taskQueue: (nombre) => ({
      enqueue: async (datos, opciones = {}) => {
        if (colaTareas.fallar) throw Object.assign(new Error('Cloud Tasks no disponible'), { code: 'functions/unavailable' });
        if (opciones.id && colaTareas.ids.has(opciones.id)) {
          throw Object.assign(new Error(`A task with ID ${opciones.id} already exists`), { code: 'functions/task-already-exists' });
        }
        if (opciones.id) colaTareas.ids.add(opciones.id);
        colaTareas.encoladas.push({ nombre, datos, opciones });
      },
    }),
  }),
});

/** Carga un módulo de `functions/` con los stubs ya instalados. */
function cargar(archivo) {
  return require(path.join(FUNCIONES, archivo));
}

module.exports = {
  ...almacen,
  Timestamp,
  HttpsError,
  archivosBorrados,
  secretos,
  logs,
  lotes,
  operacionesLotes,
  colaTareas,
  fallos,
  cargar,
  /** Abre la Sesión Privada de una persona en un canal (lo que hace WhatsApp Login), para probar crear, editar y eliminar. */
  abrirSesionPrivada(email, canal = 'web') {
    const ahora = Date.now();
    almacen.poner('orbit_sesiones_privadas', `${email.toLowerCase()}__${canal}`, { email: email.toLowerCase(), canal, activa: true, inicio: ahora, ultimaActividad: ahora });
  },
  limpiarTodo() {
    almacen.limpiar();
    archivosBorrados.length = 0;
    logs.length = 0;
    lotes.length = 0;
    operacionesLotes.length = 0;
    colaTareas.encoladas.length = 0;
    colaTareas.ids.clear();
    colaTareas.fallar = false;
    fallos.lecturas.clear();
    fallos.escrituras.clear();
    fallos.retraso = null;
  },
};

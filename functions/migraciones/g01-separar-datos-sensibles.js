#!/usr/bin/env node
// CLI de la migración G-01: separa los datos sensibles de Tech Leap del documento principal (§8 del contrato).
//
// Uso (desde crm-frontend/functions):
//   node migraciones/g01-separar-datos-sensibles.js                                  dry-run: solo lee y reporta
//   node migraciones/g01-separar-datos-sensibles.js --ejecutar --respaldo <carpeta>  aplica la migración
//   Opcional: --proyecto <id> (por defecto, el proyecto de .firebaserc).
//
// Reglas de seguridad:
// - Por defecto no escribe nada. --ejecutar exige --respaldo, y la carpeta no puede estar dentro del repositorio ni
//   contener ya archivos: el respaldo incluye datos personales y no se sobrescribe nunca.
// - El respaldo se escribe antes de la primera escritura, con todas las colecciones afectadas.
// - Cada paso es idempotente y se replanifica desde el estado actual de Firestore: si la ejecución se interrumpe, basta
//   con relanzarla en una carpeta de respaldo nueva.
// - Los logs solo muestran conteos e ids enmascarados (los 4 primeros caracteres hex del SHA-256). Nunca documentos,
//   nombres, correos ni teléfonos.

'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { initializeApp } = require('firebase-admin/app');
const { getFirestore, FieldValue, Timestamp, DocumentReference } = require('firebase-admin/firestore');
const { COLECCIONES, COLECCIONES_LIMPIEZA, planificarMigracion, agruparEnLotes } = require('./g01-planificacion.js');

/** Raíz del repositorio (crm-frontend): functions/migraciones/ está dos niveles por debajo. */
const RAIZ_REPOSITORIO = path.resolve(__dirname, '..', '..');

/** Todas las colecciones que se leen, se respaldan y se planifican: las de datos y las de limpieza. */
const TODAS_LAS_COLECCIONES = Object.freeze({ ...COLECCIONES, ...COLECCIONES_LIMPIEZA });

/** Orden de ejecución de las fases de la planificación (paso 1, luego paso 2 en sus cuatro sub-fases, y paso 3). */
const FASES_ORDEN = ['valores', 'candidatos', 'referencias', 'legados', 'limpieza'];

/** Error cuyo mensaje es seguro para mostrar (no contiene datos). Cualquier otro error solo muestra su código. */
class ErrorMigracion extends Error {
  constructor(mensaje) {
    super(mensaje);
    this.name = 'ErrorMigracion';
  }
}

/** Id enmascarado para logs: primeros 4 caracteres hexadecimales del SHA-256. */
function enmascarar(id) {
  return crypto.createHash('sha256').update(String(id)).digest('hex').slice(0, 4);
}

/** Ruta real de una ruta aunque no exista todavía: resuelve enlaces del ancestro existente más cercano. */
function rutaReal(ruta) {
  let actual = ruta;
  const resto = [];
  while (!fs.existsSync(actual)) {
    const padre = path.dirname(actual);
    if (padre === actual) break;
    resto.unshift(path.basename(actual));
    actual = padre;
  }
  const base = fs.existsSync(actual) ? fs.realpathSync.native(actual) : actual;
  return path.join(base, ...resto);
}

/** true si `carpeta` es el repositorio o está dentro de él (en Windows, sin distinguir mayúsculas). */
function dentroDelRepositorio(carpeta, raiz = RAIZ_REPOSITORIO) {
  const normalizar = (p) => (process.platform === 'win32' ? p.toLowerCase() : p);
  const destino = normalizar(rutaReal(path.resolve(carpeta)));
  const base = normalizar(rutaReal(path.resolve(raiz)));
  const relativa = path.relative(base, destino);
  return relativa === '' || (relativa !== '..' && !relativa.startsWith(`..${path.sep}`) && !path.isAbsolute(relativa));
}

/** Lee los argumentos y rechaza combinaciones peligrosas antes de conectar con Firestore. */
function analizarArgumentos(argv) {
  const opciones = { ejecutar: false, respaldo: null, proyecto: null };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--ejecutar') {
      opciones.ejecutar = true;
    } else if (arg === '--respaldo' || arg === '--proyecto') {
      const valor = argv[i + 1];
      if (valor === undefined || valor.startsWith('--')) throw new ErrorMigracion(`${arg} necesita un valor.`);
      if (arg === '--respaldo') opciones.respaldo = valor;
      else opciones.proyecto = valor;
      i += 1;
    } else {
      throw new ErrorMigracion(`Argumento no reconocido: ${arg}. Uso: [--ejecutar --respaldo <carpeta>] [--proyecto <id>].`);
    }
  }
  if (opciones.ejecutar && !opciones.respaldo) {
    throw new ErrorMigracion('--ejecutar exige --respaldo <carpeta fuera del repositorio>.');
  }
  // Escribir en producción exige nombrar el proyecto: el de .firebaserc no es necesariamente el de datos.
  if (opciones.ejecutar && !opciones.proyecto && !process.env.FIRESTORE_EMULATOR_HOST) {
    throw new ErrorMigracion('--ejecutar exige --proyecto <id> explícito (no se usa el de .firebaserc para escribir).');
  }
  if (!opciones.ejecutar && opciones.respaldo) {
    throw new ErrorMigracion('--respaldo solo se usa con --ejecutar.');
  }
  if (opciones.respaldo && dentroDelRepositorio(opciones.respaldo)) {
    throw new ErrorMigracion('La carpeta de respaldo está dentro del repositorio. Elija una fuera: contiene datos personales.');
  }
  return opciones;
}

/** Valor de Firestore a JSON conservando tipos: Timestamp, Date y referencias. Sirve para el respaldo y la verificación. */
function aSerializable(valor) {
  if (valor instanceof Timestamp) return { $timestamp: [valor.seconds, valor.nanoseconds] };
  if (valor instanceof Date) return { $date: valor.toISOString() };
  if (valor instanceof DocumentReference) return { $ref: valor.path };
  if (Array.isArray(valor)) return valor.map(aSerializable);
  if (valor !== null && typeof valor === 'object') {
    return Object.fromEntries(Object.entries(valor).map(([clave, v]) => [clave, aSerializable(v)]));
  }
  return valor;
}

function proyectoPorDefecto() {
  try {
    const rc = JSON.parse(fs.readFileSync(path.join(RAIZ_REPOSITORIO, '.firebaserc'), 'utf8'));
    if (rc.projects && rc.projects.default) return rc.projects.default;
  } catch {
    return null;
  }
  return null;
}

/** Lee las colecciones de la migración completas (datos y limpieza). Devuelve { clave: [{ id, datos }] }. */
async function leerColecciones(db) {
  const resultado = {};
  for (const clave of Object.keys(TODAS_LAS_COLECCIONES)) {
    const snapshot = await db.collection(TODAS_LAS_COLECCIONES[clave]).get();
    resultado[clave] = snapshot.docs.map((documento) => ({ id: documento.id, datos: documento.data() }));
  }
  return resultado;
}

function entradaDePlan(colecciones) {
  return Object.fromEntries(
    Object.entries(colecciones).map(([clave, documentos]) => [clave, documentos.map(({ id, datos }) => ({ id, ...datos }))]),
  );
}

function planificar(colecciones, db) {
  return planificarMigracion({
    ...entradaDePlan(colecciones),
    nuevoId: () => db.collection(COLECCIONES.candidatos).doc().id,
  });
}

/** Escribe `<carpeta>/<coleccion>.json` con todas las colecciones leídas. La carpeta debe estar vacía o no existir. */
function respaldar(carpeta, colecciones) {
  const destino = path.resolve(carpeta);
  if (fs.existsSync(destino)) {
    if (!fs.statSync(destino).isDirectory() || fs.readdirSync(destino).length > 0) {
      throw new ErrorMigracion('La carpeta de respaldo debe estar vacía o no existir: cada ejecución necesita la suya.');
    }
  } else {
    fs.mkdirSync(destino, { recursive: true });
  }
  for (const [clave, documentos] of Object.entries(colecciones)) {
    const nombre = TODAS_LAS_COLECCIONES[clave];
    const contenido = {
      coleccion: nombre,
      exportadoEn: new Date().toISOString(),
      documentos: documentos.map(({ id, datos }) => ({ id, datos: aSerializable(datos) })),
    };
    fs.writeFileSync(path.join(destino, `${nombre}.json`), JSON.stringify(contenido), { flag: 'wx' });
  }
}

/** true si todavía apunta a `idLegado` alguna postulación, vinculación, historial, actividad o tarea de candidato. */
async function quedanReferencias(db, idLegado) {
  const consultas = [
    db.collection(COLECCIONES.postulaciones).where('candidatoId', '==', idLegado).limit(1),
    db.collection(COLECCIONES.vinculaciones).where('candidatoId', '==', idLegado).limit(1),
    db.collection(COLECCIONES.historial).where('entidadTipo', '==', 'Candidato').where('entidadId', '==', idLegado).limit(1),
    db.collection(COLECCIONES.actividades).where('entidadTipo', '==', 'Candidato').where('entidadId', '==', idLegado).limit(1),
    db.collection(COLECCIONES.tareas).where('entidadTipo', '==', 'Candidato').where('entidadId', '==', idLegado).limit(1),
  ];
  const instantaneas = await Promise.all(consultas.map((consulta) => consulta.get()));
  return instantaneas.some((instantanea) => !instantanea.empty);
}

function aplicarOperacion(db, batch, op) {
  const ref = db.collection(op.coleccion).doc(op.id);
  switch (op.tipo) {
    case 'crear':
      batch.create(ref, op.datos);
      return;
    case 'fusionar':
      batch.set(ref, op.datos, { merge: true });
      return;
    case 'actualizar': {
      const borrados = Object.fromEntries((op.borrar ?? []).map((campo) => [campo, FieldValue.delete()]));
      batch.update(ref, { ...(op.datos ?? {}), ...borrados });
      return;
    }
    case 'eliminar':
      batch.delete(ref);
      return;
    default:
      throw new ErrorMigracion(`Tipo de operación desconocido: ${op.tipo}.`);
  }
}

/**
 * Aplica el plan fase a fase, en lotes de como máximo 500 operaciones. En la fase de legados borra solo los candidatos
 * legados que ya no tienen ninguna referencia: si quedara alguna, el legado se conserva y la siguiente ejecución lo
 * reintenta.
 */
async function ejecutarPlan(db, plan) {
  const fases = {};
  let legadosPendientes = 0;
  for (const fase of FASES_ORDEN) {
    let operaciones = plan.operaciones.filter((op) => op.fase === fase);
    if (fase === 'legados') {
      // Un legado puede tener dos operaciones (su documento de datos también): sus referencias se consultan una vez por id.
      const conReferencias = new Map();
      for (const op of operaciones) {
        if (!conReferencias.has(op.id)) conReferencias.set(op.id, await quedanReferencias(db, op.id));
      }
      legadosPendientes += [...conReferencias.values()].filter(Boolean).length;
      operaciones = operaciones.filter((op) => !conReferencias.get(op.id));
    }
    const lotes = agruparEnLotes(operaciones);
    for (let n = 0; n < lotes.length; n += 1) {
      const batch = db.batch();
      for (const op of lotes[n]) aplicarOperacion(db, batch, op);
      try {
        await batch.commit();
      } catch (error) {
        throw new ErrorMigracion(
          `La fase «${fase}» falló en el lote ${n + 1} (código ${error.code ?? 'desconocido'}). `
          + 'Los lotes anteriores quedaron aplicados; relance la migración con una carpeta de respaldo nueva para reanudar.',
        );
      }
    }
    fases[fase] = { operaciones: operaciones.length, lotes: lotes.length };
  }
  return { fases, legadosPendientes };
}

function imprimirLecturas(colecciones) {
  console.log('Documentos leídos:');
  for (const clave of Object.keys(colecciones)) {
    console.log(`  ${TODAS_LAS_COLECCIONES[clave]}: ${colecciones[clave].length}`);
  }
}

function imprimirPlan(plan) {
  const r = plan.resumen;
  console.log('Plan:');
  console.log(`  valores migrables: oportunidades ${r.valores.oportunidades}, vacantes ${r.valores.vacantes}, vinculaciones ${r.valores.vinculaciones}`);
  console.log(`  candidatos legados migrables: ${r.candidatos.legadosMigrables} (nuevos ${r.candidatos.nuevos}, reutilizados ${r.candidatos.reutilizados})`);
  console.log(`  referencias a re-apuntar: ${Object.entries(r.referencias).map(([k, n]) => `${k} ${n}`).join(', ')}`);
  console.log(`  legados a borrar: ${r.legadosAEliminar}; candidatoDocumento a limpiar: ${r.candidatoDocumentoALimpiar}`);
  console.log(`  limpieza: notificaciones con fecha ${r.notificacionesLegadas}; listas del chat ${r.listasChatbot}; soportes del historial ${r.soportesHistorial}`);
  console.log(`  operaciones: ${r.operaciones}`);
  if (plan.conflictos.length > 0) {
    console.log(`Conflictos, no se migran (${plan.conflictos.length}; ids enmascarados):`);
    for (const c of plan.conflictos) console.log(`  ${c.motivo} · ${c.coleccion} · #${enmascarar(c.id)}`);
  } else {
    console.log('Conflictos: ninguno.');
  }
}

function emitirResumen(resumen) {
  console.log(`RESUMEN ${JSON.stringify(resumen)}`);
}

async function main(argv) {
  const opciones = analizarArgumentos(argv);
  const proyecto = opciones.proyecto ?? proyectoPorDefecto();
  if (!proyecto) throw new ErrorMigracion('No hay proyecto por defecto en .firebaserc: indíquelo con --proyecto <id>.');
  initializeApp({ projectId: proyecto });
  const db = getFirestore();
  const emulador = process.env.FIRESTORE_EMULATOR_HOST ? ' (emulador)' : '';
  console.log(`Proyecto ${proyecto}${emulador}. Modo: ${opciones.ejecutar ? 'ejecutar' : 'dry-run (solo lectura)'}.`);

  const colecciones = await leerColecciones(db);
  imprimirLecturas(colecciones);
  const plan = planificar(colecciones, db);
  imprimirPlan(plan);
  const lecturas = Object.fromEntries(Object.entries(colecciones).map(([k, d]) => [TODAS_LAS_COLECCIONES[k], d.length]));

  if (!opciones.ejecutar) {
    console.log('Dry-run: no se ha escrito nada. Para aplicar: --ejecutar --respaldo <carpeta fuera del repositorio>.');
    emitirResumen({ modo: 'dry-run', proyecto, lecturas, plan: plan.resumen, conflictos: plan.conflictos.length });
    return;
  }

  respaldar(opciones.respaldo, colecciones);
  console.log(`Respaldo escrito (${Object.keys(colecciones).length} colecciones) en la carpeta indicada.`);

  const ejecucion = await ejecutarPlan(db, plan);
  const trasEjecutar = planificar(await leerColecciones(db), db);
  console.log(`Tras ejecutar: ${trasEjecutar.resumen.operaciones} operaciones pendientes y ${trasEjecutar.conflictos.length} conflictos.`);
  emitirResumen({
    modo: 'ejecutar',
    proyecto,
    lecturas,
    plan: plan.resumen,
    conflictos: plan.conflictos.length,
    ejecucion: { fases: ejecucion.fases, legadosPendientes: ejecucion.legadosPendientes },
    pendientesTrasEjecutar: trasEjecutar.resumen.operaciones,
    conflictosTrasEjecutar: trasEjecutar.conflictos.length,
  });
}

if (require.main === module) {
  main(process.argv.slice(2)).catch((error) => {
    if (error instanceof ErrorMigracion) {
      console.error(`Error: ${error.message}`);
    } else {
      console.error(`Error inesperado (código ${error && error.code ? error.code : 'desconocido'}). `
        + 'Revise el emulador o las credenciales; no se muestra más detalle para no exponer datos.');
    }
    process.exitCode = 1;
  });
}

module.exports = {
  RAIZ_REPOSITORIO,
  ErrorMigracion,
  analizarArgumentos,
  dentroDelRepositorio,
  aSerializable,
  enmascarar,
  planificar,
  leerColecciones,
  ejecutarPlan,
};

// Prueba end-to-end de la migración G-01 contra el emulador de Firestore: siembra datos legados, ejecuta el CLI
// (dry-run, luego --ejecutar con respaldo fuera del repositorio y, por último, una segunda vez) y verifica el resultado.
//
// Ejecutar desde crm-frontend (usa el emulador; nunca toca un proyecto real):
//   npx --yes firebase-tools@15.18.0 emulators:exec --only firestore --project demo-migracion --config firebase.emulador.json "node --test functions/migraciones/e2e-emulador.test.js"

'use strict';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { initializeApp, deleteApp } = require('firebase-admin/app');
const { getFirestore, Timestamp } = require('firebase-admin/firestore');
const { COLECCIONES, COLECCIONES_LIMPIEZA } = require('./g01-planificacion');
const { aSerializable } = require('./g01-separar-datos-sensibles');

const HOST = process.env.FIRESTORE_EMULATOR_HOST;
if (!HOST) {
  throw new Error('Esta prueba solo corre contra el emulador: use emulators:exec (ver la cabecera del archivo).');
}
const PROYECTO = 'demo-migracion';
const CLI = path.join(__dirname, 'g01-separar-datos-sensibles.js');
const SENSIBLES = ['documento', 'email', 'telefono', 'hojaVidaUrl', 'hojaVidaNombre', 'soportes', 'resultadosEvaluacion', 'observaciones'];
/** Todas las colecciones que la migración lee, respalda y modifica (datos y limpieza). */
const TODAS = { ...COLECCIONES, ...COLECCIONES_LIMPIEZA };

const app = initializeApp({ projectId: PROYECTO }, 'e2e-g01');
const db = getFirestore(app);
const TS = (ms) => Timestamp.fromMillis(ms);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'g01-e2e-'));

/** Identificadores generados al sembrar (los candidatos nuevos los genera Firestore, como en producción). */
const IDS = {};

async function vaciarEmulador() {
  const res = await fetch(`http://${HOST}/emulator/v1/projects/${PROYECTO}/databases/(default)/documents`, { method: 'DELETE' });
  assert.ok(res.ok, 'no se pudo vaciar el emulador');
}

/** Datos legados de todas las colecciones afectadas, con los casos que la migración debe tratar de forma distinta. */
async function sembrar() {
  const C = COLECCIONES;
  IDS.interrumpida = db.collection(C.candidatos).doc().id;
  IDS.nueva = db.collection(C.candidatos).doc().id;
  IDS.sinMarca = db.collection(C.candidatos).doc().id;
  const lote = db.batch();
  const set = (coleccion, id, datos) => lote.set(db.collection(coleccion).doc(id), datos);

  // Candidatos legados: id = documento antiguo, con datos personales en el principal.
  set(C.candidatos, '100 200', {
    nombreCompleto: 'Candidata Uno', experiencia: '2 años', documento: '100 200', email: 'uno@ejemplo.test',
    telefono: '3000000001', observaciones: 'Nota uno', resultadosEvaluacion: [{ prueba: 'Lógica', nota: 4 }],
    createdAt: TS(1), updatedAt: TS(2),
  });
  set(C.candidatos, '300400', { nombreCompleto: 'Candidato Dos', documento: '300400', email: 'dos@ejemplo.test', telefono: '3000000002', createdAt: TS(3) });
  set(C.candidatos, 'vacio-1', { nombreCompleto: 'Sin documento', documento: '   ', email: 'vacio@ejemplo.test' });
  set(C.candidatos, '500 600', { nombreCompleto: 'Duplicado A', documento: '500 600', email: 'dup1@ejemplo.test' });
  set(C.candidatos, '500600', { nombreCompleto: 'Duplicado B', documento: '500600', email: 'dup2@ejemplo.test' });
  set(C.candidatos, '700 800', { nombreCompleto: 'Candidata Interrumpida', documento: '700 800', email: 'int@ejemplo.test', telefono: '3000000003' });

  // Una ejecución anterior interrumpida ya creó el candidato nuevo de «700 800» (principal con la marca de la migración,
  // datos e índice), pero no llegó a borrar el legado ni a re-apuntar sus referencias.
  set(C.candidatos, IDS.interrumpida, { nombreCompleto: 'Candidata Interrumpida', experiencia: '1 año', createdAt: TS(4), migradoDesdeLegado: true });
  set(C.datosCandidato, IDS.interrumpida, { documento: '700800', email: 'int@ejemplo.test', telefono: '3000000003' });
  set(C.cedulas, '700800', { candidatoId: IDS.interrumpida });

  // Candidato ya migrado con el modelo nuevo: no debe cambiar.
  set(C.candidatos, IDS.nueva, { nombreCompleto: 'Candidata Nueva', disponibilidad: 'Inmediata', createdAt: TS(5) });
  set(C.datosCandidato, IDS.nueva, { documento: '999888', email: 'nueva@ejemplo.test' });
  set(C.cedulas, '999888', { candidatoId: IDS.nueva });

  // Ventana de edición: el legado tiene cambios en datos/{legadoId} (email nuevo, y su documento) que mandan sobre el principal.
  set(C.candidatos, '810 811', { nombreCompleto: 'Candidata Ventana', documento: '810 811', email: 'ventana-viejo@ejemplo.test', telefono: '3000000004', createdAt: TS(7) });
  set(C.datosCandidato, '810 811', { documento: '810 811', email: 'ventana-nuevo@ejemplo.test' });

  // Legado duplicado de un candidato nuevo SIN la marca de migración (alta a mano): conflicto, no se migra ni se borra.
  set(C.candidatos, '920 921', { nombreCompleto: 'Duplicado Nuevo', documento: '920 921', email: 'dupl@ejemplo.test' });
  set(C.candidatos, IDS.sinMarca, { nombreCompleto: 'Candidata Sin Marca', disponibilidad: 'Parcial', createdAt: TS(8) });
  set(C.datosCandidato, IDS.sinMarca, { documento: '920921', email: 'sinmarca@ejemplo.test' });
  set(C.cedulas, '920921', { candidatoId: IDS.sinMarca });

  set(C.postulaciones, 'p1', { candidatoId: '100 200', candidatoDocumento: '100 200', vacanteId: 'va1', estado: 'Entrevista' });
  set(C.postulaciones, 'p2', { candidatoId: '300400', candidatoDocumento: '300400', vacanteId: 'va1', estado: 'Nuevo' });
  set(C.postulaciones, 'p3', { candidatoId: 'vacio-1', candidatoDocumento: '   ', vacanteId: 'va1', estado: 'Nuevo' });
  set(C.postulaciones, 'p4', { candidatoId: '500 600', candidatoDocumento: '500 600', vacanteId: 'va1', estado: 'Nuevo' });
  set(C.postulaciones, 'p5', { candidatoId: '700 800', candidatoDocumento: '700 800', vacanteId: 'va1', estado: 'Nuevo' });
  set(C.postulaciones, 'p6', { candidatoId: IDS.nueva, vacanteId: 'va1', estado: 'Nuevo' });
  set(C.postulaciones, 'p7', { candidatoId: '810 811', candidatoDocumento: '810 811', vacanteId: 'va1', estado: 'Nuevo' });
  set(C.postulaciones, 'p8', { candidatoId: '920 921', candidatoDocumento: '920 921', vacanteId: 'va1', estado: 'Nuevo' });

  set(C.vinculaciones, 'vi1', {
    candidatoId: '100 200', candidatoDocumento: '100 200', vacanteId: 'va1', estado: 'En curso',
    valorAcordado: 1500000, periodicidadFacturacion: 'Mensual', fechaInicioFacturacion: TS(6),
  });

  // Valores en el principal: uno migra, uno ya coincide con su documento de valores, uno diverge (conflicto).
  set(C.oportunidades, 'o1', { nombre: 'Oportunidad uno', etapa: 'Prospecto', valorEstimado: 1000 });
  set(C.oportunidades, 'o2', { nombre: 'Oportunidad dos', etapa: 'Propuesta', valorEstimado: 2000 });
  set(C.valoresOportunidad, 'o2', { valorEstimado: 2000 });
  set(C.oportunidades, 'o3', { nombre: 'Oportunidad tres', etapa: 'Propuesta', valorEstimado: 3000 });
  set(C.valoresOportunidad, 'o3', { valorEstimado: 4000 });
  set(C.oportunidades, 'o4', { nombre: 'Oportunidad cuatro', etapa: 'Prospecto' });
  set(C.vacantes, 'va1', { titulo: 'Desarrollador Backend', estado: 'Abierta', salarioPresupuesto: 5000000 });

  set(C.historial, 'h1', { entidadTipo: 'Candidato', entidadId: '100 200', accion: 'Creación', responsable: 'u1' });
  set(C.historial, 'h2', { entidadTipo: 'Oportunidad', entidadId: 'o1', accion: 'Creación', responsable: 'u1' });
  set(C.historial, 'h3', { entidadTipo: 'Candidato', entidadId: '500 600', accion: 'Creación', responsable: 'u1' });
  // Soporte del formato antiguo: «tipo: nombre del archivo». La limpieza deja solo el tipo.
  set(C.historial, 'hs1', { entidadTipo: 'Candidato', entidadId: IDS.nueva, accion: 'Soporte agregado', campo: 'soporte', valorNuevo: 'Hoja de vida: cv-uno.pdf', responsable: 'u1' });

  // Notificaciones: dos con fecha en el id (formato antiguo: se purgan) y dos que se quedan (formato nuevo y otro tipo).
  set(COLECCIONES_LIMPIEZA.notificaciones, 'tl_factura_proxima_F1_2026-10-01_ab12', { tipo: 'tech_leap_factura_proxima', mensaje: 'Factura por vencer', visibilidad: 'todos', leidoPor: [] });
  set(COLECCIONES_LIMPIEZA.notificaciones, 'tl_vinc_fin_V1_2026-12-31_cd34', { tipo: 'tech_leap_vinculacion_fin_proximo', mensaje: 'Fin de vinculación', visibilidad: 'todos', leidoPor: [] });
  set(COLECCIONES_LIMPIEZA.notificaciones, 'tl_vinc_inicio_V2_1a2b3c4d', { tipo: 'tech_leap_vinculacion_inicio_proximo', mensaje: 'Inicio de vinculación', visibilidad: 'todos', leidoPor: [] });
  set(COLECCIONES_LIMPIEZA.notificaciones, 'tl_tarea_proxima_T1_2026-10-01', { tipo: 'tech_leap_tarea_proxima', mensaje: 'Tarea próxima', visibilidad: 'todos', leidoPor: [] });
  // Lista de candidatos del chat (efímera): guarda el id de un candidato legado.
  set(COLECCIONES_LIMPIEZA.listasChatbot, 'tok_legado', { sesionId: 'wa_573000000000', cuerpo: 'Lista de prueba', total: 1, candidatos: [{ id: '810 811', nombre: 'Candidata Ventana' }], creadaEn: TS(9), expiraEn: TS(9999999999999) });
  set(C.actividades, 'act1', { entidadTipo: 'Candidato', entidadId: '300400', tipo: 'Llamada' });
  set(C.tareas, 't1', { entidadTipo: 'Candidato', entidadId: '300400', titulo: 'Llamar' });
  set(C.tareas, 't2', { entidadTipo: 'General', titulo: 'Tarea general' });
  await lote.commit();
}

/** Contenido completo de las colecciones de la migración, serializado (para comparar antes y después). */
async function instantanea() {
  const salida = {};
  for (const nombre of Object.values(TODAS)) {
    const snap = await db.collection(nombre).get();
    for (const doc of snap.docs) salida[`${nombre}/${doc.id}`] = aSerializable(doc.data());
  }
  return salida;
}

async function conteos() {
  const salida = {};
  for (const nombre of Object.values(TODAS)) salida[nombre] = (await db.collection(nombre).get()).size;
  return salida;
}

/** Número de documentos por colección en una instantánea (las claves son «coleccion/id»). */
function contarPorColeccion(instantaneaDatos) {
  const cuenta = {};
  for (const clave of Object.keys(instantaneaDatos)) {
    const nombre = clave.split('/')[0];
    cuenta[nombre] = (cuenta[nombre] ?? 0) + 1;
  }
  return cuenta;
}

/** Ejecuta el CLI contra el emulador (el proyecto se pasa explícito: el de .firebaserc no es el de la prueba). */
function correrCli(argumentos) {
  const r = spawnSync(process.execPath, [CLI, '--proyecto', PROYECTO, ...argumentos], { encoding: 'utf8', env: process.env, timeout: 300000 });
  const linea = (r.stdout || '').split('\n').find((l) => l.startsWith('RESUMEN '));
  return { codigo: r.status, salida: `${r.stdout}\n${r.stderr}`, resumen: linea ? JSON.parse(linea.slice('RESUMEN '.length)) : null };
}

/** Pistas de datos personales e ids de candidato sembrados: ninguna debe aparecer en la salida del CLI. */
const PISTAS_PERSONALES = [
  '100 200', '100200', '300400', '500 600', '500600', '700 800', '700800', 'vacio-1', '999888',
  'uno@ejemplo.test', 'dos@ejemplo.test', 'nueva@ejemplo.test', 'int@ejemplo.test', '3000000001', 'Candidata Uno', 'Nota uno',
  '810 811', '810811', '920 921', '920921', 'ventana-viejo@ejemplo.test', 'ventana-nuevo@ejemplo.test', 'sinmarca@ejemplo.test',
  'dupl@ejemplo.test', '3000000004', 'Candidata Ventana', 'cv-uno.pdf',
];
const pistasEnSalida = (salida) => PISTAS_PERSONALES.filter((pista) => salida.includes(pista));

const doc = async (coleccion, id) => db.collection(coleccion).doc(id).get();

before(async () => {
  await vaciarEmulador();
  await sembrar();
});

after(async () => {
  await deleteApp(app);
  fs.rmSync(tmp, { recursive: true, force: true });
});

let antesDelDryRun;
let antesDelEjecutar;
let despuesDelEjecutar;
let resumenEjecutar;

test('dry-run: reporta el plan y no escribe nada', async () => {
  antesDelDryRun = await instantanea();
  const r = correrCli([]);
  assert.equal(r.codigo, 0, r.salida);
  assert.deepEqual(pistasEnSalida(r.salida), [], 'la salida no debe mostrar datos personales ni ids de candidato');
  assert.equal(r.resumen.modo, 'dry-run');
  assert.deepEqual(r.resumen.plan.valores, { oportunidades: 2, vacantes: 1, vinculaciones: 1 });
  assert.deepEqual(r.resumen.plan.candidatos, { legadosMigrables: 4, nuevos: 3, reutilizados: 1, conflictos: 4 });
  assert.deepEqual(r.resumen.plan.referencias, { postulaciones: 4, vinculaciones: 1, historial: 1, actividades: 1, tareas: 1 });
  assert.equal(r.resumen.plan.legadosAEliminar, 4);
  assert.equal(r.resumen.plan.candidatoDocumentoALimpiar, 8);
  assert.equal(r.resumen.plan.notificacionesLegadas, 2, 'dry-run: cuenta las notificaciones con fecha');
  assert.equal(r.resumen.plan.listasChatbot, 1);
  assert.equal(r.resumen.plan.soportesHistorial, 1);
  assert.equal(r.resumen.plan.operaciones, 41);
  assert.deepEqual(r.resumen.plan.conflictosPorMotivo, { valores_divergentes: 1, documento_vacio: 1, cedula_duplicada: 2, cedula_duplicada_nuevo_y_legado: 1 });
  assert.deepEqual(await instantanea(), antesDelDryRun, 'el dry-run no debe cambiar nada');
  console.log(`contadores dry-run: ${JSON.stringify(r.resumen.plan.candidatos)} ops=${r.resumen.plan.operaciones}`);
});

test('--ejecutar: rechaza un respaldo que ya tiene archivos, sin tocar Firestore', async () => {
  const ocupado = path.join(tmp, 'ocupado');
  fs.mkdirSync(ocupado);
  fs.writeFileSync(path.join(ocupado, 'previo.json'), '{}');
  const r = correrCli(['--ejecutar', '--respaldo', ocupado]);
  assert.equal(r.codigo, 1);
  assert.match(r.salida, /debe estar vacía/);
  assert.deepEqual(await instantanea(), antesDelDryRun);
});

test('--ejecutar con respaldo: migra y el resultado cumple el contrato', async () => {
  antesDelEjecutar = await instantanea();
  const carpeta = path.join(tmp, 'respaldo-1');
  const r = correrCli(['--ejecutar', '--respaldo', carpeta]);
  assert.equal(r.codigo, 0, r.salida);
  assert.deepEqual(pistasEnSalida(r.salida), [], 'la salida no debe mostrar datos personales ni ids de candidato');
  resumenEjecutar = r.resumen;

  // Respaldo: una copia por colección, con todos los documentos previos.
  const ficheros = fs.readdirSync(carpeta).sort();
  assert.deepEqual(ficheros, Object.values(TODAS).map((n) => `${n}.json`).sort());
  const documentosPrevios = contarPorColeccion(antesDelEjecutar);
  for (const nombre of Object.values(TODAS)) {
    const respaldo = JSON.parse(fs.readFileSync(path.join(carpeta, `${nombre}.json`), 'utf8'));
    assert.equal(respaldo.documentos.length, documentosPrevios[nombre] ?? 0, `respaldo incompleto en ${nombre}`);
  }

  // Candidatos: el principal no tiene datos sensibles; los legados migrados se borran; los conflictos siguen intactos.
  const principales = (await db.collection(COLECCIONES.candidatos).get()).docs;
  const ids = principales.map((d) => d.id).sort();
  const cedula100 = (await doc(COLECCIONES.cedulas, '100200')).data();
  const cedula300 = (await doc(COLECCIONES.cedulas, '300400')).data();
  const X1 = cedula100.candidatoId;
  const X2 = cedula300.candidatoId;
  const X3 = (await doc(COLECCIONES.cedulas, '810811')).data().candidatoId;
  assert.notEqual(X1, '100 200', 'el id nuevo no es el documento');
  assert.notEqual(X2, '300400', 'el id nuevo no es el documento');
  assert.notEqual(X3, '810 811', 'el id nuevo no es el documento');
  assert.deepEqual(ids, ['500 600', '500600', '920 921', 'vacio-1', IDS.interrumpida, IDS.nueva, IDS.sinMarca, X1, X2, X3].sort());
  for (const d of principales) {
    if (['500 600', '500600', 'vacio-1', '920 921'].includes(d.id)) continue;
    assert.ok(!SENSIBLES.some((campo) => Object.hasOwn(d.data(), campo)), `campo sensible en el principal ${d.id}`);
  }
  assert.deepEqual(Object.keys((await doc(COLECCIONES.datosCandidato, X1)).data()).sort(),
    ['documento', 'email', 'observaciones', 'resultadosEvaluacion', 'telefono']);
  assert.equal((await doc(COLECCIONES.datosCandidato, X1)).data().documento, '100200');
  assert.equal((await doc(COLECCIONES.datosCandidato, X2)).data().documento, '300400');
  assert.equal((await doc(COLECCIONES.candidatos, '100 200')).exists, false, 'el legado migrado se borra');
  assert.equal((await doc(COLECCIONES.candidatos, '300400')).exists, false);
  assert.equal((await doc(COLECCIONES.candidatos, '700 800')).exists, false, 'el legado reutilizado se borra');
  assert.equal((await doc(COLECCIONES.candidatos, 'vacio-1')).exists, true, 'el conflicto no se borra');
  assert.equal((await doc(COLECCIONES.candidatos, '500 600')).exists, true);
  assert.equal((await doc(COLECCIONES.candidatos, '500600')).exists, true);
  assert.equal((await doc(COLECCIONES.candidatos, '500 600')).data().documento, '500 600');
  assert.equal((await doc(COLECCIONES.cedulas, '700800')).data().candidatoId, IDS.interrumpida, 'el candidato reutilizado es el mismo');
  assert.equal((await doc(COLECCIONES.cedulas, '999888')).data().candidatoId, IDS.nueva, 'el candidato nuevo no cambia');

  // Ventana de edición: el email de datos/{legadoId} gana al del principal; su documento de datos se borra con el legado.
  assert.equal((await doc(COLECCIONES.datosCandidato, X3)).data().email, 'ventana-nuevo@ejemplo.test', 'gana el dato de la ventana');
  assert.deepEqual(Object.keys((await doc(COLECCIONES.datosCandidato, X3)).data()).sort(), ['documento', 'email', 'telefono']);
  assert.equal((await doc(COLECCIONES.datosCandidato, '810 811')).exists, false, 'el documento de datos del legado se borra con él');
  assert.equal((await doc(COLECCIONES.candidatos, '810 811')).exists, false, 'el legado de la ventana se migra y se borra');
  assert.equal((await doc(COLECCIONES.postulaciones, 'p7')).data().candidatoId, X3);
  // Los candidatos creados por la migración llevan la marca; el alta a mano no.
  for (const nuevo of [X1, X2, X3]) assert.equal((await doc(COLECCIONES.candidatos, nuevo)).data().migradoDesdeLegado, true);
  assert.equal((await doc(COLECCIONES.candidatos, IDS.sinMarca)).data().migradoDesdeLegado, undefined);
  // Legado duplicado de un alta a mano (sin marca): conflicto; el legado y el candidato nuevo quedan como estaban.
  assert.equal((await doc(COLECCIONES.candidatos, '920 921')).exists, true, 'el legado con conflicto no se borra');
  assert.equal((await doc(COLECCIONES.cedulas, '920921')).data().candidatoId, IDS.sinMarca, 'el índice sigue siendo del alta a mano');
  assert.equal((await doc(COLECCIONES.datosCandidato, IDS.sinMarca)).data().email, 'sinmarca@ejemplo.test');
  assert.equal((await doc(COLECCIONES.postulaciones, 'p8')).data().candidatoId, '920 921', 'la referencia del conflicto no cambia');

  // Referencias re-apuntadas; las de los conflictos no.
  assert.equal((await doc(COLECCIONES.postulaciones, 'p1')).data().candidatoId, X1);
  assert.equal((await doc(COLECCIONES.postulaciones, 'p2')).data().candidatoId, X2);
  assert.equal((await doc(COLECCIONES.postulaciones, 'p5')).data().candidatoId, IDS.interrumpida);
  assert.equal((await doc(COLECCIONES.postulaciones, 'p3')).data().candidatoId, 'vacio-1');
  assert.equal((await doc(COLECCIONES.postulaciones, 'p4')).data().candidatoId, '500 600');
  assert.equal((await doc(COLECCIONES.vinculaciones, 'vi1')).data().candidatoId, X1);
  assert.equal((await doc(COLECCIONES.historial, 'h1')).data().entidadId, X1);
  assert.equal((await doc(COLECCIONES.historial, 'h2')).data().entidadId, 'o1', 'otra entidad no cambia');
  assert.equal((await doc(COLECCIONES.historial, 'h3')).data().entidadId, '500 600', 'el conflicto no cambia');
  assert.equal((await doc(COLECCIONES.actividades, 'act1')).data().entidadId, X2);
  assert.equal((await doc(COLECCIONES.tareas, 't1')).data().entidadId, X2);
  assert.equal((await doc(COLECCIONES.tareas, 't2')).data().entidadTipo, 'General');

  // Limpieza: fuera las notificaciones con fecha de los tres tipos y la lista del chat; el soporte se queda con su tipo.
  assert.equal((await doc(COLECCIONES_LIMPIEZA.notificaciones, 'tl_factura_proxima_F1_2026-10-01_ab12')).exists, false);
  assert.equal((await doc(COLECCIONES_LIMPIEZA.notificaciones, 'tl_vinc_fin_V1_2026-12-31_cd34')).exists, false);
  assert.equal((await doc(COLECCIONES_LIMPIEZA.notificaciones, 'tl_vinc_inicio_V2_1a2b3c4d')).exists, true, 'el formato nuevo se queda');
  assert.equal((await doc(COLECCIONES_LIMPIEZA.notificaciones, 'tl_tarea_proxima_T1_2026-10-01')).exists, true, 'otro tipo se queda');
  assert.equal((await doc(COLECCIONES_LIMPIEZA.listasChatbot, 'tok_legado')).exists, false);
  assert.equal((await doc(COLECCIONES.historial, 'hs1')).data().valorNuevo, 'Hoja de vida');

  // Ninguna postulación ni vinculación conserva el documento duplicado.
  const postulaciones = (await db.collection(COLECCIONES.postulaciones).get()).docs;
  const vinculaciones = (await db.collection(COLECCIONES.vinculaciones).get()).docs;
  assert.ok(postulaciones.every((d) => !Object.hasOwn(d.data(), 'candidatoDocumento')));
  assert.ok(vinculaciones.every((d) => !Object.hasOwn(d.data(), 'candidatoDocumento')));

  // Valores: lo que estaba en el principal pasa a su documento de valores, y solo lo que falta.
  const vi = (await doc(COLECCIONES.vinculaciones, 'vi1')).data();
  for (const campo of ['valorAcordado', 'periodicidadFacturacion', 'fechaInicioFacturacion']) {
    assert.ok(!Object.hasOwn(vi, campo), `${campo} sigue en el principal de vinculaciones`);
  }
  const viValores = (await doc(COLECCIONES.valoresVinculacion, 'vi1')).data();
  assert.equal(viValores.valorAcordado, 1500000);
  assert.equal(viValores.periodicidadFacturacion, 'Mensual');
  assert.equal(viValores.fechaInicioFacturacion.toMillis(), 6);
  assert.equal((await doc(COLECCIONES.oportunidades, 'o1')).data().valorEstimado, undefined);
  assert.equal((await doc(COLECCIONES.valoresOportunidad, 'o1')).data().valorEstimado, 1000);
  assert.equal((await doc(COLECCIONES.valoresOportunidad, 'o2')).data().valorEstimado, 2000);
  assert.equal((await doc(COLECCIONES.oportunidades, 'o2')).data().valorEstimado, undefined);
  assert.equal((await doc(COLECCIONES.oportunidades, 'o3')).data().valorEstimado, 3000, 'el conflicto conserva el valor del principal');
  assert.equal((await doc(COLECCIONES.valoresOportunidad, 'o3')).data().valorEstimado, 4000);
  assert.equal((await doc(COLECCIONES.vacantes, 'va1')).data().salarioPresupuesto, undefined);
  assert.equal((await doc(COLECCIONES.valoresVacante, 'va1')).data().salarioPresupuesto, 5000000);
  assert.equal((await doc(COLECCIONES.oportunidades, 'o4')).exists, true);

  // Resumen de la ejecución (sin ids ni datos).
  // Legados: 100 200, 300400, 700 800 y 810 811, cada uno con su documento de datos cuando lo tiene (810 811).
  assert.deepEqual(resumenEjecutar.ejecucion.fases.legados, { operaciones: 5, lotes: 1 });
  assert.deepEqual(resumenEjecutar.ejecucion.fases.limpieza, { operaciones: 12, lotes: 1 });
  assert.equal(resumenEjecutar.ejecucion.legadosPendientes, 0);
  assert.equal(resumenEjecutar.pendientesTrasEjecutar, 0);
  assert.equal(resumenEjecutar.conflictosTrasEjecutar, 5);
  despuesDelEjecutar = await instantanea();
  console.log(`contadores ejecución: fases=${JSON.stringify(resumenEjecutar.ejecucion.fases)} pendientes=${resumenEjecutar.pendientesTrasEjecutar} conflictos=${resumenEjecutar.conflictosTrasEjecutar}`);
});

test('segunda ejecución: idempotente, no cambia ningún documento', async () => {
  const carpeta = path.join(tmp, 'respaldo-2');
  const r = correrCli(['--ejecutar', '--respaldo', carpeta]);
  assert.equal(r.codigo, 0, r.salida);
  assert.equal(r.resumen.plan.operaciones, 0, 'no debe quedar nada que migrar');
  assert.equal(r.resumen.plan.legadosAEliminar, 0);
  assert.equal(r.resumen.conflictos, 5, 'los conflictos siguen siendo los mismos y no se tocan');
  assert.equal(r.resumen.pendientesTrasEjecutar, 0);
  assert.deepEqual(r.resumen.ejecucion.fases, {
    valores: { operaciones: 0, lotes: 0 },
    candidatos: { operaciones: 0, lotes: 0 },
    referencias: { operaciones: 0, lotes: 0 },
    legados: { operaciones: 0, lotes: 0 },
    limpieza: { operaciones: 0, lotes: 0 },
  });
  assert.deepEqual(await instantanea(), despuesDelEjecutar, 'la segunda ejecución no debe cambiar ningún documento');
  console.log(`contadores idempotencia: ops=${r.resumen.plan.operaciones} conflictos=${r.resumen.conflictos} cambios=0`);
});

test('recuento final de colecciones: solo las migraciones previstas', async () => {
  const antes = contarPorColeccion(antesDelEjecutar);
  const despues = await conteos();
  assert.equal(despues[COLECCIONES.candidatos], (antes[COLECCIONES.candidatos] ?? 0) - 4 + 3, 'cuatro legados fuera y tres nuevos');
  // Datos: tres nuevos y se borra el de la ventana (810 811): neto +2. Cédulas: tres nuevas.
  assert.equal(despues[COLECCIONES.datosCandidato], (antes[COLECCIONES.datosCandidato] ?? 0) + 2);
  assert.equal(despues[COLECCIONES.cedulas], (antes[COLECCIONES.cedulas] ?? 0) + 3);
  assert.equal(despues[COLECCIONES_LIMPIEZA.notificaciones], (antes[COLECCIONES_LIMPIEZA.notificaciones] ?? 0) - 2, 'dos notificaciones con fecha');
  assert.equal(despues[COLECCIONES_LIMPIEZA.listasChatbot], (antes[COLECCIONES_LIMPIEZA.listasChatbot] ?? 0) - 1, 'la lista del chat');
  assert.equal(despues[COLECCIONES.valoresOportunidad], (antes[COLECCIONES.valoresOportunidad] ?? 0) + 1);
  assert.equal(despues[COLECCIONES.valoresVacante], (antes[COLECCIONES.valoresVacante] ?? 0) + 1);
  assert.equal(despues[COLECCIONES.valoresVinculacion], (antes[COLECCIONES.valoresVinculacion] ?? 0) + 1);
  // Lo que no es de la migración no cambia de número.
  assert.equal(despues[COLECCIONES.postulaciones], antes[COLECCIONES.postulaciones]);
  assert.equal(despues[COLECCIONES.historial], antes[COLECCIONES.historial]);
});

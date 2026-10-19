#!/usr/bin/env node
// CLI de la migración G-28: mueve el celular y la función Tech Leap de allowed_users a allowed_users_privado.
//
// Uso (desde crm-frontend/functions):
//   node migraciones/g28-separar-celular-y-funcion.js                                            dry-run: solo lee y cuenta
//   node migraciones/g28-separar-celular-y-funcion.js --ejecutar --proyecto <id> --respaldo <carpeta>  aplica la migración
//
// Reglas de seguridad (las mismas que la migración G-01):
// - Por defecto no escribe nada. --ejecutar exige --proyecto explícito y --respaldo.
// - La carpeta de respaldo no puede estar dentro del repositorio ni contener ya archivos: incluye datos personales.
// - El respaldo se escribe antes de la primera escritura.
// - Orden seguro: primero se copia a allowed_users_privado y después se quitan los campos de allowed_users. Si el documento
//   privado ya tiene el campo (la app lo cambió después), se conserva ese valor y no se copia el viejo.
// - Relanzar es seguro: lo que ya se movió no se vuelve a tocar. Para reanudar, use una carpeta de respaldo nueva.
// - Los logs solo muestran conteos. Nunca correos, nombres, celulares ni funciones.

'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { initializeApp } = require('firebase-admin/app');
const { getFirestore, FieldValue } = require('firebase-admin/firestore');
const { planificarMigracion } = require('./g28-planificacion.js');

/** Raíz del repositorio (crm-frontend): functions/migraciones/ está dos niveles por debajo. */
const RAIZ_REPOSITORIO = path.resolve(__dirname, '..', '..');

/** Operaciones por lote de Firestore (el límite es 500). */
const TAMANO_LOTE = 400;

function leerArgumentos(args) {
  const opciones = { ejecutar: false, respaldo: null, proyecto: null };
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === '--ejecutar') {
      opciones.ejecutar = true;
    } else if (arg === '--respaldo' || arg === '--proyecto') {
      const valor = args[i + 1];
      if (!valor || valor.startsWith('--')) throw new Error(`${arg} necesita un valor.`);
      if (arg === '--respaldo') opciones.respaldo = valor;
      else opciones.proyecto = valor;
      i += 1;
    } else {
      throw new Error(`Argumento no reconocido: ${arg}. Uso: [--ejecutar --proyecto <id> --respaldo <carpeta>].`);
    }
  }
  if (opciones.ejecutar && (!opciones.proyecto || !opciones.respaldo)) {
    throw new Error('--ejecutar exige --proyecto <id> y --respaldo <carpeta fuera del repositorio>.');
  }
  if (!opciones.ejecutar && opciones.respaldo) throw new Error('--respaldo solo se usa con --ejecutar.');
  return opciones;
}

function dentroDelRepositorio(carpeta) {
  const relativa = path.relative(RAIZ_REPOSITORIO, path.resolve(carpeta));
  return relativa === '' || (!relativa.startsWith('..') && !path.isAbsolute(relativa));
}

function prepararRespaldo(carpeta) {
  if (dentroDelRepositorio(carpeta)) {
    throw new Error('La carpeta de respaldo está dentro del repositorio. Elija una fuera: contiene datos personales.');
  }
  if (fs.existsSync(carpeta) && fs.readdirSync(carpeta).length > 0) {
    throw new Error('La carpeta de respaldo debe estar vacía o no existir: cada ejecución necesita la suya.');
  }
  fs.mkdirSync(carpeta, { recursive: true });
}

function trocear(lista, tamano) {
  const lotes = [];
  for (let i = 0; i < lista.length; i += tamano) lotes.push(lista.slice(i, i + tamano));
  return lotes;
}

async function main(args) {
  const opciones = leerArgumentos(args);
  initializeApp(opciones.proyecto ? { projectId: opciones.proyecto } : undefined);
  const db = getFirestore();

  const cuentas = await db.collection('allowed_users').get();
  const plan = planificarMigracion(cuentas.docs.map((d) => ({ id: d.id, data: d.data() })));
  console.log(`allowed_users: ${cuentas.size} documentos. Con celular o función Tech Leap: ${plan.copiar.length}.`);

  if (!opciones.ejecutar) {
    console.log('Dry-run: no se ha escrito nada. Para aplicar: --ejecutar --proyecto <id> --respaldo <carpeta fuera del repositorio>.');
    return;
  }

  prepararRespaldo(opciones.respaldo);
  // El respaldo lleva solo los campos que se van a mover (texto y null), nunca el documento completo.
  fs.writeFileSync(path.join(opciones.respaldo, 'allowed_users_campos.json'), JSON.stringify(plan.copiar, null, 2), 'utf8');
  console.log(`Respaldo escrito con ${plan.copiar.length} documentos.`);

  // 1) Copiar a allowed_users_privado sin pisar lo que la app ya haya guardado allí.
  const privados = await db.collection('allowed_users_privado').get();
  const yaEnPrivado = new Map(privados.docs.map((d) => [d.id, d.data()]));
  const porCopiar = plan.copiar
    .map(({ id, campos }) => {
      const previo = yaEnPrivado.get(id) || {};
      const pendientes = Object.fromEntries(Object.entries(campos).filter(([campo]) => !Object.prototype.hasOwnProperty.call(previo, campo)));
      return { id, pendientes };
    })
    .filter(({ pendientes }) => Object.keys(pendientes).length > 0);
  for (const lote of trocear(porCopiar, TAMANO_LOTE)) {
    const batch = db.batch();
    for (const { id, pendientes } of lote) {
      batch.set(db.collection('allowed_users_privado').doc(id), pendientes, { merge: true });
    }
    await batch.commit();
  }
  console.log(`Copiados a allowed_users_privado: ${porCopiar.length} documentos.`);

  // 2) Quitar los campos de allowed_users, ya copiados.
  for (const lote of trocear(plan.quitar, TAMANO_LOTE)) {
    const batch = db.batch();
    for (const { id, campos } of lote) {
      const borrar = Object.fromEntries(campos.map((campo) => [campo, FieldValue.delete()]));
      batch.update(db.collection('allowed_users').doc(id), borrar);
    }
    await batch.commit();
  }
  console.log(`Campos quitados de allowed_users: ${plan.quitar.length} documentos.`);

  // 3) Verificación: no debe quedar ningún celular ni función en allowed_users.
  const restantes = await db.collection('allowed_users').get();
  const pendientes = planificarMigracion(restantes.docs.map((d) => ({ id: d.id, data: d.data() }))).copiar.length;
  console.log(pendientes === 0 ? 'Verificación: allowed_users ya no tiene celular ni función.' : `Verificación: quedan ${pendientes} documentos con campos sin mover. Relance con una carpeta de respaldo nueva.`);
  if (pendientes !== 0) process.exitCode = 1;
}

if (require.main === module) {
  main(process.argv.slice(2)).catch((error) => {
    console.error(error instanceof Error ? error.message : 'Error desconocido.');
    process.exitCode = 1;
  });
}

module.exports = { leerArgumentos, dentroDelRepositorio };

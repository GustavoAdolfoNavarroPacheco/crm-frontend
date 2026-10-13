// Migración G-01 (functions/migraciones/): planificación pura, conflictos, idempotencia y validación de argumentos.
// No toca Firestore: la ejecución real contra el emulador está en functions/migraciones/e2e-emulador.test.js.
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { planificarMigracion, agruparEnLotes, COLECCIONES, COLECCIONES_LIMPIEZA, GRUPOS_VALORES, REFERENCIAS_CANDIDATO } = require('../functions/migraciones/g01-planificacion');
// firebase-admin vive en functions/node_modules: se resuelve desde ahí, igual que hace la migración.
const { Timestamp } = require(require.resolve('firebase-admin/firestore', { paths: [path.resolve(__dirname, '..', 'functions')] }));
const { RAIZ_REPOSITORIO, analizarArgumentos, dentroDelRepositorio, aSerializable, ErrorMigracion } = require('../functions/migraciones/g01-separar-datos-sensibles');

const SENSIBLES = ['documento', 'email', 'telefono', 'hojaVidaUrl', 'hojaVidaNombre', 'soportes', 'resultadosEvaluacion', 'observaciones'];

/** Id nuevo determinista para las pruebas: X1, X2, ... */
function generadorDeIds(prefijo = 'X') {
  let n = 0;
  return () => `${prefijo}${++n}`;
}

const ms = (valor) => ({ toMillis: () => valor });

/** Estado legado completo: candidatos con datos personales en el principal, referencias, valores y conflictos. */
function escenario() {
  return {
    candidatos: [
      { id: '100 200', nombreCompleto: 'Candidata A', experiencia: '2 años', documento: '100 200', email: 'a@ejemplo.test', telefono: '3000000001', observaciones: 'obs', createdAt: ms(1) },
      { id: '300400', nombreCompleto: 'Candidato B', documento: '300400', email: 'b@ejemplo.test' },
      { id: 'vacio', nombreCompleto: 'Sin documento', documento: '   ', email: 'v@ejemplo.test' },
      { id: '500 600', nombreCompleto: 'Duplicado A', documento: '500 600', email: 'd1@ejemplo.test' },
      { id: '500600', nombreCompleto: 'Duplicado B', documento: '500600', email: 'd2@ejemplo.test' },
      { id: 'NUEVO-N', nombreCompleto: 'Nueva', disponibilidad: 'Inmediata' },
    ],
    datosCandidato: [{ id: 'NUEVO-N', documento: '999888', email: 'n@ejemplo.test' }],
    cedulas: [{ id: '999888', candidatoId: 'NUEVO-N' }],
    postulaciones: [
      { id: 'p1', candidatoId: '100 200', candidatoDocumento: '100 200', vacanteId: 'v1' },
      { id: 'p2', candidatoId: '300400', candidatoDocumento: '300400' },
      { id: 'p3', candidatoId: 'vacio', candidatoDocumento: '   ' },
      { id: 'p4', candidatoId: 'NUEVO-N' },
    ],
    vinculaciones: [
      { id: 'vi1', candidatoId: '100 200', candidatoDocumento: '100 200', valorAcordado: 1000, periodicidadFacturacion: 'Mensual', fechaInicioFacturacion: ms(5) },
    ],
    oportunidades: [
      { id: 'o1', nombre: 'Uno', valorEstimado: 1000 },
      { id: 'o2', nombre: 'Dos', valorEstimado: 2000 },
      { id: 'o3', nombre: 'Tres', valorEstimado: 3000 },
    ],
    valoresOportunidad: [{ id: 'o2', valorEstimado: 2000 }, { id: 'o3', valorEstimado: 4000 }],
    vacantes: [{ id: 'va1', titulo: 'Desarrollador', salarioPresupuesto: 5000000 }],
    valoresVacante: [],
    valoresVinculacion: [{ id: 'vi1', valorAcordado: 1000, periodicidadFacturacion: 'Mensual', fechaInicioFacturacion: ms(5) }],
    historial: [
      { id: 'h1', entidadTipo: 'Candidato', entidadId: '100 200' },
      { id: 'h2', entidadTipo: 'Oportunidad', entidadId: '100 200' },
    ],
    actividades: [{ id: 'a1', entidadTipo: 'Candidato', entidadId: '300400' }],
    tareas: [{ id: 't1', entidadTipo: 'General' }],
  };
}

/** Aplica el plan a un estado en memoria con las mismas fases y la misma regla de legados que el CLI. */
function ejecutarEnMemoria(estado, plan) {
  const claveDe = Object.fromEntries(Object.entries({ ...COLECCIONES, ...COLECCIONES_LIMPIEZA }).map(([clave, nombre]) => [nombre, clave]));
  const mapaDe = (coleccion) => {
    const clave = claveDe[coleccion];
    if (!estado[clave]) estado[clave] = new Map();
    return estado[clave];
  };
  const quedanRefs = (id) => [
    ...[...(estado.postulaciones ?? new Map()).values()].filter((d) => d.candidatoId === id),
    ...[...(estado.vinculaciones ?? new Map()).values()].filter((d) => d.candidatoId === id),
    ...['historial', 'actividades', 'tareas'].flatMap((k) => [...(estado[k] ?? new Map()).values()]
      .filter((d) => d.entidadTipo === 'Candidato' && d.entidadId === id)),
  ].length > 0;
  for (const fase of ['valores', 'candidatos', 'referencias', 'legados', 'limpieza']) {
    for (const op of plan.operaciones.filter((o) => o.fase === fase)) {
      if (op.fase === 'legados' && quedanRefs(op.id)) continue;
      const mapa = mapaDe(op.coleccion);
      if (op.tipo === 'crear') {
        assert.ok(!mapa.has(op.id), `crear sobre un documento que ya existe (${op.coleccion})`);
        mapa.set(op.id, { ...op.datos });
      } else if (op.tipo === 'fusionar') {
        mapa.set(op.id, { ...(mapa.get(op.id) ?? {}), ...op.datos });
      } else if (op.tipo === 'actualizar') {
        assert.ok(mapa.has(op.id), `actualizar un documento que no existe (${op.coleccion})`);
        const datos = { ...mapa.get(op.id), ...(op.datos ?? {}) };
        for (const campo of op.borrar ?? []) delete datos[campo];
        mapa.set(op.id, datos);
      } else if (op.tipo === 'eliminar') {
        mapa.delete(op.id);
      }
    }
  }
  return estado;
}

/** Estado en memoria (clave → Map id → campos) a partir de la entrada de planificarMigracion. */
function estadoDesde(entrada) {
  const estado = {};
  for (const [clave, docs] of Object.entries(entrada)) {
    if (!Array.isArray(docs)) continue;
    estado[clave] = new Map(docs.map(({ id, ...campos }) => [id, campos]));
  }
  return estado;
}

function entradaDesde(estado) {
  return Object.fromEntries(Object.entries(estado).map(([clave, mapa]) => [
    clave,
    [...mapa.entries()].map(([id, campos]) => ({ id, ...campos })),
  ]));
}

describe('planificarMigracion: candidatos', () => {
  test('un candidato legado nuevo: principal sin datos personales, datos normalizados e índice con su id', () => {
    const plan = planificarMigracion({
      candidatos: [{ id: '100 200', nombreCompleto: 'N', documento: '100 200', email: 'e@x.test', telefono: '1', createdAt: ms(1) }],
      nuevoId: generadorDeIds(),
    });
    const principal = plan.operaciones.find((o) => o.coleccion === COLECCIONES.candidatos && o.tipo === 'crear');
    assert.equal(principal.id, 'X1');
    assert.ok(!SENSIBLES.some((campo) => Object.hasOwn(principal.datos, campo)), 'el principal no debe llevar datos personales');
    assert.equal(principal.datos.nombreCompleto, 'N');
    assert.ok(Object.hasOwn(principal.datos, 'createdAt'));
    assert.equal(principal.datos.migradoDesdeLegado, true, 'el candidato nuevo queda marcado como creado por la migración');

    const datos = plan.operaciones.find((o) => o.coleccion === COLECCIONES.datosCandidato);
    assert.equal(datos.id, 'X1');
    assert.equal(datos.tipo, 'crear');
    assert.equal(datos.datos.documento, '100200', 'el documento se guarda normalizado (regla de la web)');
    assert.deepEqual(Object.keys(datos.datos).sort(), ['documento', 'email', 'telefono']);

    const indice = plan.operaciones.find((o) => o.coleccion === COLECCIONES.cedulas);
    assert.equal(indice.id, '100200');
    assert.deepEqual(indice.datos, { candidatoId: 'X1' });
    assert.equal(indice.tipo, 'crear', 'el índice solo se crea: nunca se sobrescribe');
    assert.deepEqual(plan.migraciones, [{ legadoId: '100 200', nuevoId: 'X1', reutilizado: false }]);
    assert.equal(plan.conflictos.length, 0);
  });

  test('exige nuevoId: sin él no puede generar los ids de los candidatos', () => {
    assert.throws(() => planificarMigracion({ candidatos: [] }), TypeError);
  });

  test('re-apunta postulaciones, vinculaciones, historial, actividades y tareas de candidato, no las de otras entidades', () => {
    const plan = planificarMigracion({ ...escenario(), nuevoId: generadorDeIds() });
    const refs = plan.operaciones.filter((o) => o.fase === 'referencias').map((o) => `${o.coleccion}:${o.id}:${JSON.stringify(o.datos)}`);
    assert.deepEqual(refs.sort(), [
      `${COLECCIONES.actividades}:a1:{"entidadId":"X2"}`,
      `${COLECCIONES.historial}:h1:{"entidadId":"X1"}`,
      `${COLECCIONES.postulaciones}:p1:{"candidatoId":"X1"}`,
      `${COLECCIONES.postulaciones}:p2:{"candidatoId":"X2"}`,
      `${COLECCIONES.vinculaciones}:vi1:{"candidatoId":"X1"}`,
    ].sort());
    assert.ok(!plan.operaciones.some((o) => o.id === 'h2' || o.id === 't1' || o.id === 'p4'));
  });

  test('reutiliza el candidato del índice si ya existe sin datos sensibles (una ejecución anterior interrumpida)', () => {
    const plan = planificarMigracion({
      candidatos: [
        { id: '700 800', documento: '700 800', email: 'i@x.test', telefono: '3' },
        { id: 'XR', nombreCompleto: 'Interrumpida', migradoDesdeLegado: true },
      ],
      datosCandidato: [{ id: 'XR', documento: '700800', email: 'i@x.test', telefono: '3' }],
      cedulas: [{ id: '700800', candidatoId: 'XR' }],
      postulaciones: [{ id: 'pX', candidatoId: '700 800', candidatoDocumento: '700 800' }],
      nuevoId: () => { throw new Error('no debe generar un id nuevo'); },
    });
    assert.deepEqual(plan.migraciones, [{ legadoId: '700 800', nuevoId: 'XR', reutilizado: true }]);
    assert.ok(!plan.operaciones.some((o) => o.tipo === 'crear' || o.tipo === 'fusionar'), 'no reescribe lo ya migrado');
    assert.deepEqual(plan.operaciones.find((o) => o.fase === 'referencias').datos, { candidatoId: 'XR' });
    assert.ok(plan.operaciones.some((o) => o.tipo === 'eliminar' && o.id === '700 800' && o.sinReferencias));
  });

  test('reutilizar: completa en el documento de datos los campos que falten', () => {
    const plan = planificarMigracion({
      candidatos: [{ id: '700 800', documento: '700 800', email: 'i@x.test' }, { id: 'XR', nombreCompleto: 'N', migradoDesdeLegado: true }],
      datosCandidato: [{ id: 'XR', documento: '700800' }],
      cedulas: [{ id: '700800', candidatoId: 'XR' }],
      nuevoId: generadorDeIds(),
    });
    const fusion = plan.operaciones.find((o) => o.tipo === 'fusionar');
    assert.deepEqual(fusion, { paso: 2, fase: 'candidatos', tipo: 'fusionar', coleccion: COLECCIONES.datosCandidato, id: 'XR', datos: { email: 'i@x.test' }, unidad: 'candidato:700 800' });
  });

  test('datos divergentes al reutilizar: conflicto y el legado queda intacto', () => {
    const plan = planificarMigracion({
      candidatos: [{ id: '700 800', documento: '700 800', email: 'i@x.test' }, { id: 'XR', nombreCompleto: 'N', migradoDesdeLegado: true }],
      datosCandidato: [{ id: 'XR', documento: '700800', email: 'otro@x.test' }],
      cedulas: [{ id: '700800', candidatoId: 'XR' }],
      nuevoId: generadorDeIds(),
    });
    assert.deepEqual(plan.conflictos, [{ motivo: 'datos_divergentes', coleccion: COLECCIONES.candidatos, id: '700 800' }]);
    assert.equal(plan.migraciones.length, 0);
    assert.ok(!plan.operaciones.some((o) => o.id === '700 800'));
  });

  test('índice que apunta a un candidato inexistente: conflicto (huérfano)', () => {
    const plan = planificarMigracion({
      candidatos: [{ id: '900 100', documento: '900 100' }],
      cedulas: [{ id: '900100', candidatoId: 'NO-EXISTE' }],
      nuevoId: generadorDeIds(),
    });
    assert.deepEqual(plan.conflictos.map((c) => c.motivo), ['indice_huerfano']);
    assert.equal(plan.migraciones.length, 0);
  });

  test('índice que apunta a un candidato que aún tiene datos sensibles en el principal: conflicto', () => {
    const plan = planificarMigracion({
      candidatos: [{ id: '900 100', documento: '900 100' }, { id: 'OTRO', documento: '1', email: 'x' }],
      cedulas: [{ id: '900100', candidatoId: 'OTRO' }],
      nuevoId: generadorDeIds(),
    });
    assert.deepEqual(plan.conflictos.map((c) => c.motivo), ['indice_legado']);
  });

  test('documento que ya aparece en datos sin índice: conflicto, no se crea un duplicado', () => {
    const plan = planificarMigracion({
      candidatos: [{ id: '555 666', documento: '555 666' }],
      datosCandidato: [{ id: 'Z', documento: '555666' }],
      nuevoId: generadorDeIds(),
    });
    assert.deepEqual(plan.conflictos.map((c) => c.motivo), ['documento_sin_indice']);
  });

  test('documento que no puede ser id de Firestore («/»): conflicto', () => {
    const plan = planificarMigracion({ candidatos: [{ id: 'a', documento: '12/345' }], nuevoId: generadorDeIds() });
    assert.deepEqual(plan.conflictos.map((c) => c.motivo), ['documento_no_valido']);
  });

  test('documento vacío: conflicto, el legado queda y su candidatoDocumento se limpia', () => {
    const plan = planificarMigracion({
      candidatos: [{ id: 'vacio', documento: '   ', email: 'v@x.test' }],
      postulaciones: [{ id: 'p', candidatoId: 'vacio', candidatoDocumento: '   ' }],
      nuevoId: generadorDeIds(),
    });
    assert.deepEqual(plan.conflictos, [{ motivo: 'documento_vacio', coleccion: COLECCIONES.candidatos, id: 'vacio' }]);
    assert.ok(!plan.operaciones.some((o) => o.id === 'vacio' && o.tipo === 'eliminar'));
    assert.deepEqual(plan.operaciones.filter((o) => o.paso === 3).map((o) => [o.coleccion, o.id, o.borrar]), [
      [COLECCIONES.postulaciones, 'p', ['candidatoDocumento']],
    ]);
  });

  test('dos legados con la misma cédula normalizada: los dos en conflicto, ninguno se migra', () => {
    const plan = planificarMigracion({
      candidatos: [{ id: '500 600', documento: '500 600' }, { id: '500600', documento: '500600' }],
      nuevoId: generadorDeIds(),
    });
    assert.deepEqual(plan.conflictos.map((c) => c.motivo), ['cedula_duplicada', 'cedula_duplicada']);
    assert.equal(plan.migraciones.length, 0);
    assert.equal(plan.operaciones.length, 0);
  });
});

describe('planificarMigracion: ventana de edición, marca de migración y limpieza', () => {
  test('ventana de edición: datos/{legadoId} se superpone al principal y ese documento se borra con el legado', () => {
    const plan = planificarMigracion({
      candidatos: [{ id: '810 811', nombreCompleto: 'V', documento: '810 811', email: 'viejo@x.test', telefono: '3' }],
      datosCandidato: [{ id: '810 811', documento: '810 811', email: 'nuevo@x.test' }],
      nuevoId: generadorDeIds(),
    });
    const crear = plan.operaciones.find((o) => o.coleccion === COLECCIONES.datosCandidato && o.tipo === 'crear');
    assert.deepEqual(crear.datos, { documento: '810811', email: 'nuevo@x.test', telefono: '3' }, 'gana el dato de la ventana; el resto sale del principal');
    assert.deepEqual(plan.conflictos, [], 'su propio documento de datos no cuenta como un documento ya migrado');
    assert.deepEqual(
      plan.operaciones.filter((o) => o.tipo === 'eliminar' && o.fase === 'legados').map((o) => [o.coleccion, o.id]),
      [[COLECCIONES.candidatos, '810 811'], [COLECCIONES.datosCandidato, '810 811']],
    );
  });

  test('ventana de edición: si el legado no migra (conflicto), su documento de datos tampoco se borra', () => {
    const plan = planificarMigracion({
      candidatos: [{ id: '810 811', documento: '810 811' }, { id: '810811', documento: '810811' }],
      datosCandidato: [{ id: '810 811', documento: '810811', email: 'nuevo@x.test' }],
      nuevoId: generadorDeIds(),
    });
    assert.deepEqual(plan.conflictos.map((c) => c.motivo), ['cedula_duplicada', 'cedula_duplicada']);
    assert.ok(!plan.operaciones.some((o) => o.tipo === 'eliminar' && o.id === '810 811'));
  });

  test('índice que apunta a un candidato nuevo SIN la marca: conflicto cedula_duplicada_nuevo_y_legado; ni el legado ni el nuevo se tocan', () => {
    const plan = planificarMigracion({
      candidatos: [{ id: '920 921', documento: '920 921', email: 'd@x.test' }, { id: 'NUEVO', nombreCompleto: 'Alta a mano' }],
      datosCandidato: [{ id: 'NUEVO', documento: '920921', email: 'd@x.test' }],
      cedulas: [{ id: '920921', candidatoId: 'NUEVO' }],
      postulaciones: [{ id: 'p', candidatoId: '920 921', candidatoDocumento: '920 921' }],
      nuevoId: () => { throw new Error('no debe generar un id nuevo'); },
    });
    assert.deepEqual(plan.conflictos, [{ motivo: 'cedula_duplicada_nuevo_y_legado', coleccion: COLECCIONES.candidatos, id: '920 921' }]);
    assert.equal(plan.migraciones.length, 0);
    assert.ok(plan.operaciones.every((o) => o.fase === 'limpieza'), 'solo la limpieza del campo duplicado; nada del legado ni del candidato nuevo');
  });

  test('purga de notificaciones: solo los tres tipos con fecha en el id; el formato nuevo y otros tipos se quedan', () => {
    const entrada = {
      notificaciones: [
        { id: 'tl_factura_proxima_F1_2026-10-01_ab12', tipo: 'tech_leap_factura_proxima' },
        { id: 'tl_vinc_fin_V1_2026-12-31_cd34', tipo: 'tech_leap_vinculacion_fin_proximo' },
        { id: 'tl_vinc_inicio_V2_1a2b3c4d', tipo: 'tech_leap_vinculacion_inicio_proximo' },
        { id: 'tl_tarea_proxima_T1_2026-10-01', tipo: 'tech_leap_tarea_proxima' },
      ],
      nuevoId: generadorDeIds(),
    };
    const plan = planificarMigracion(entrada);
    assert.deepEqual(plan.operaciones.map((o) => [o.coleccion, o.id, o.tipo]), [
      [COLECCIONES_LIMPIEZA.notificaciones, 'tl_factura_proxima_F1_2026-10-01_ab12', 'eliminar'],
      [COLECCIONES_LIMPIEZA.notificaciones, 'tl_vinc_fin_V1_2026-12-31_cd34', 'eliminar'],
    ]);
    assert.equal(plan.resumen.notificacionesLegadas, 2, 'dry-run: se cuentan');
    const estado = ejecutarEnMemoria(estadoDesde(entrada), plan);
    assert.deepEqual([...estado.notificaciones.keys()], ['tl_vinc_inicio_V2_1a2b3c4d', 'tl_tarea_proxima_T1_2026-10-01']);
  });

  test('purga de las listas del chat: todas, porque son efímeras y guardan ids de candidatos legados', () => {
    const plan = planificarMigracion({ listasChatbot: [{ id: 'a1b2', candidatos: [] }, { id: 'c3d4' }], nuevoId: generadorDeIds() });
    assert.deepEqual(plan.operaciones.map((o) => [o.coleccion, o.id]), [
      [COLECCIONES_LIMPIEZA.listasChatbot, 'a1b2'],
      [COLECCIONES_LIMPIEZA.listasChatbot, 'c3d4'],
    ]);
    assert.equal(plan.resumen.listasChatbot, 2);
  });

  test('historial de soportes: se queda con el tipo y quita el nombre del archivo; otros eventos no se tocan', () => {
    const plan = planificarMigracion({
      historial: [
        { id: 'hs1', entidadTipo: 'Candidato', entidadId: 'X', accion: 'Soporte agregado', campo: 'soporte', valorNuevo: 'Hoja de vida: cv de ana.pdf' },
        { id: 'hs2', accion: 'Soporte eliminado', campo: 'soporte', valorAnterior: 'Resultado de prueba técnica' },
        { id: 'hs3', accion: 'Soporte agregado', valorNuevo: 'Otro: nota: final.pdf' },
        { id: 'hs4', accion: 'Cambio de etapa', valorNuevo: 'Ganada: nada' },
      ],
      nuevoId: generadorDeIds(),
    });
    assert.deepEqual(plan.operaciones.map((o) => [o.id, o.datos]), [
      ['hs1', { valorNuevo: 'Hoja de vida' }],
      ['hs3', { valorNuevo: 'Otro' }],
    ]);
    assert.equal(plan.resumen.soportesHistorial, 2);
    assert.equal(plan.resumen.candidatoDocumentoALimpiar, 0, 'la limpieza nueva no cuenta como candidatoDocumento');
  });
});

describe('planificarMigracion: valores sensibles (paso 1)', () => {
  test('sin documento de valores: fusiona el valor en su documento y lo borra del principal', () => {
    const plan = planificarMigracion({ oportunidades: [{ id: 'o1', valorEstimado: 1000 }], nuevoId: generadorDeIds() });
    assert.deepEqual(plan.operaciones, [
      { paso: 1, fase: 'valores', tipo: 'fusionar', coleccion: COLECCIONES.valoresOportunidad, id: 'o1', datos: { valorEstimado: 1000 }, unidad: 'valores:oportunidades:o1' },
      { paso: 1, fase: 'valores', tipo: 'actualizar', coleccion: COLECCIONES.oportunidades, id: 'o1', borrar: ['valorEstimado'], unidad: 'valores:oportunidades:o1' },
    ]);
  });

  test('si el documento de valores ya tiene el mismo valor, solo borra el legado (fechas comparadas por instante)', () => {
    const plan = planificarMigracion({
      vinculaciones: [{ id: 'vi', valorAcordado: 10, periodicidadFacturacion: 'Mensual', fechaInicioFacturacion: ms(7) }],
      valoresVinculacion: [{ id: 'vi', valorAcordado: 10, periodicidadFacturacion: 'Mensual', fechaInicioFacturacion: ms(7) }],
      nuevoId: generadorDeIds(),
    });
    assert.equal(plan.operaciones.length, 1);
    assert.equal(plan.operaciones[0].tipo, 'actualizar');
    assert.deepEqual(plan.operaciones[0].borrar, ['valorAcordado', 'periodicidadFacturacion', 'fechaInicioFacturacion']);
  });

  test('valores divergentes: conflicto y el legado no se toca', () => {
    const plan = planificarMigracion({
      oportunidades: [{ id: 'o3', valorEstimado: 3000 }],
      valoresOportunidad: [{ id: 'o3', valorEstimado: 4000 }],
      nuevoId: generadorDeIds(),
    });
    assert.deepEqual(plan.conflictos, [{ motivo: 'valores_divergentes', coleccion: COLECCIONES.oportunidades, id: 'o3' }]);
    assert.equal(plan.operaciones.length, 0);
  });

  test('la vacante usa su propio documento de valores', () => {
    const plan = planificarMigracion({ vacantes: [{ id: 'va', salarioPresupuesto: null }], nuevoId: generadorDeIds() });
    assert.equal(plan.operaciones[0].coleccion, COLECCIONES.valoresVacante);
    assert.deepEqual(plan.operaciones[0].datos, { salarioPresupuesto: null }, 'null también es un valor legado');
  });
});

describe('planificarMigracion: escenario completo, invariantes e idempotencia', () => {
  test('el plan del escenario tiene los conteos esperados', () => {
    const plan = planificarMigracion({ ...escenario(), nuevoId: generadorDeIds() });
    assert.deepEqual(plan.resumen.conflictosPorMotivo, { valores_divergentes: 1, documento_vacio: 1, cedula_duplicada: 2 });
    assert.deepEqual(plan.resumen.valores, { oportunidades: 2, vacantes: 1, vinculaciones: 1 });
    assert.equal(plan.resumen.candidatos.legadosMigrables, 2);
    assert.equal(plan.resumen.candidatos.nuevos, 2);
    assert.equal(plan.resumen.candidatos.reutilizados, 0);
    assert.equal(plan.resumen.candidatos.conflictos, 3);
    assert.deepEqual(plan.resumen.referencias, { postulaciones: 2, vinculaciones: 1, historial: 1, actividades: 1, tareas: 0 });
    assert.equal(plan.resumen.legadosAEliminar, 2);
    assert.equal(plan.resumen.candidatoDocumentoALimpiar, 4);
    assert.equal(plan.resumen.operaciones, plan.operaciones.length);
  });

  test('aplicar el plan deja los datos en su sitio y ninguna referencia al legado', () => {
    const entrada = { ...escenario(), nuevoId: generadorDeIds() };
    const estado = ejecutarEnMemoria(estadoDesde(entrada), planificarMigracion(entrada));

    const principales = estado.candidatos;
    assert.ok(!principales.has('100 200') && !principales.has('300400'), 'los legados migrados se borran');
    for (const id of ['X1', 'X2']) {
      assert.ok(!SENSIBLES.some((campo) => principales.get(id) && Object.hasOwn(principales.get(id), campo)));
    }
    assert.deepEqual(estado.datosCandidato.get('X1'), { documento: '100200', email: 'a@ejemplo.test', telefono: '3000000001', observaciones: 'obs' });
    assert.equal(estado.cedulas.get('100200').candidatoId, 'X1');
    assert.equal(estado.postulaciones.get('p1').candidatoId, 'X1');
    assert.equal(estado.historial.get('h1').entidadId, 'X1');
    assert.equal(estado.historial.get('h2').entidadId, '100 200', 'un evento de oportunidad con el mismo id no se toca');
    assert.ok([...estado.postulaciones.values()].every((p) => !Object.hasOwn(p, 'candidatoDocumento')));
    assert.ok(!Object.hasOwn(estado.vinculaciones.get('vi1'), 'valorAcordado'));
    assert.equal(estado.valoresVinculacion.get('vi1').valorAcordado, 1000);
    assert.equal(estado.valoresOportunidad.get('o1').valorEstimado, 1000);
    assert.equal(estado.valoresOportunidad.get('o2').valorEstimado, 2000);
    assert.equal(estado.oportunidades.get('o1').valorEstimado, undefined);
    assert.equal(estado.oportunidades.get('o3').valorEstimado, 3000, 'el valor divergente se conserva en el principal');
    assert.equal(estado.valoresOportunidad.get('o3').valorEstimado, 4000);
    assert.deepEqual([...principales.keys()].sort(), ['500 600', '500600', 'NUEVO-N', 'X1', 'X2', 'vacio']);
  });

  test('una segunda planificación sobre el estado migrado no produce operaciones (idempotencia)', () => {
    const entrada = { ...escenario(), nuevoId: generadorDeIds() };
    const primera = planificarMigracion(entrada);
    const estado = ejecutarEnMemoria(estadoDesde(entrada), primera);
    const segunda = planificarMigracion({ ...entradaDesde(estado), nuevoId: generadorDeIds('NUNCA') });
    assert.equal(segunda.operaciones.length, 0);
    assert.equal(segunda.migraciones.length, 0);
    assert.deepEqual(segunda.conflictos, primera.conflictos, 'los mismos conflictos siguen ahí y no se migran');
  });

  test('una ejecución interrumpida (todo menos borrar legados) se completa en la siguiente', () => {
    const entrada = { ...escenario(), nuevoId: generadorDeIds() };
    const primera = planificarMigracion(entrada);
    const sinLegados = { ...primera, operaciones: primera.operaciones.filter((o) => o.fase !== 'legados') };
    const estado = ejecutarEnMemoria(estadoDesde(entrada), sinLegados);
    assert.ok(estado.candidatos.has('100 200'), 'el legado sigue existiendo tras la interrupción');
    const reintento = planificarMigracion({ ...entradaDesde(estado), nuevoId: generadorDeIds('NUNCA') });
    assert.deepEqual(reintento.migraciones, [
      { legadoId: '100 200', nuevoId: 'X1', reutilizado: true },
      { legadoId: '300400', nuevoId: 'X2', reutilizado: true },
    ]);
    ejecutarEnMemoria(estado, reintento);
    assert.ok(!estado.candidatos.has('100 200') && !estado.candidatos.has('300400'));
    assert.equal(planificarMigracion({ ...entradaDesde(estado), nuevoId: generadorDeIds() }).operaciones.length, 0);
  });

  test('ninguna operación escribe un campo sensible en un principal de candidato', () => {
    const plan = planificarMigracion({ ...escenario(), nuevoId: generadorDeIds() });
    for (const op of plan.operaciones) {
      if (op.coleccion === COLECCIONES.candidatos && op.datos) {
        assert.ok(!SENSIBLES.some((campo) => Object.hasOwn(op.datos, campo)), `campo sensible en ${op.tipo} del principal`);
      }
    }
  });
});

describe('constantes en sincronía con src/features/tech-leap/data/coleccionesSensibles.ts', () => {
  const carpetaDatos = path.join(RAIZ_REPOSITORIO, 'src', 'features', 'tech-leap', 'data');
  const fuente = fs.readFileSync(path.join(carpetaDatos, 'coleccionesSensibles.ts'), 'utf8');
  const todoElFrontend = [
    fs.readFileSync(path.join(RAIZ_REPOSITORIO, 'firestore.rules'), 'utf8'),
    ...fs.readdirSync(carpetaDatos).filter((f) => f.endsWith('.ts')).map((f) => fs.readFileSync(path.join(carpetaDatos, f), 'utf8')),
  ].join('\n');

  test('las colecciones sensibles tienen el mismo nombre que en el frontend', () => {
    for (const clave of ['datosCandidato', 'cedulas', 'valoresOportunidad', 'valoresVacante', 'valoresVinculacion']) {
      assert.ok(fuente.includes(`'${COLECCIONES[clave]}'`), `falta ${COLECCIONES[clave]} en coleccionesSensibles.ts`);
    }
  });

  test('todas las colecciones de la migración existen en el frontend o en las reglas con ese nombre', () => {
    for (const nombre of Object.values(COLECCIONES)) {
      assert.ok(todoElFrontend.includes(nombre), `no aparece ${nombre} en el frontend ni en firestore.rules`);
    }
  });

  test('todos los campos de valores y de datos personales coinciden', () => {
    for (const grupo of GRUPOS_VALORES) {
      for (const campo of grupo.campos) assert.ok(fuente.includes(`'${campo}'`), `falta el campo ${campo}`);
    }
    for (const campo of SENSIBLES) assert.ok(fuente.includes(`'${campo}'`), `falta el campo ${campo}`);
    assert.ok(fuente.includes("'candidatoDocumento'"));
  });

  test('las referencias cubren las cinco colecciones con referencias a candidatos', () => {
    assert.deepEqual(REFERENCIAS_CANDIDATO.map((r) => r.clave).sort(), ['actividades', 'historial', 'postulaciones', 'tareas', 'vinculaciones']);
  });
});

describe('agruparEnLotes', () => {
  test('ningún lote supera 500 operaciones y ninguna unidad atómica se parte', () => {
    const operaciones = [];
    for (let u = 0; u < 400; u += 1) {
      for (let k = 0; k < 3; k += 1) operaciones.push({ id: `${u}-${k}`, unidad: `u${u}` });
    }
    const lotes = agruparEnLotes(operaciones);
    assert.ok(lotes.every((lote) => lote.length <= 500));
    assert.equal(lotes.reduce((total, lote) => total + lote.length, 0), 1200);
    for (let u = 0; u < 400; u += 1) {
      const lotesDeUnidad = new Set(lotes.map((lote, i) => (lote.some((o) => o.unidad === `u${u}`) ? i : -1)).filter((i) => i >= 0));
      assert.equal(lotesDeUnidad.size, 1, `la unidad u${u} quedó repartida entre lotes`);
    }
  });

  test('operaciones sin unidad se reparten una a una y una lista vacía no produce lotes', () => {
    assert.deepEqual(agruparEnLotes([]), []);
    const lotes = agruparEnLotes(Array.from({ length: 501 }, (_, i) => ({ id: i })), 500);
    assert.deepEqual(lotes.map((l) => l.length), [500, 1]);
  });

  test('una unidad mayor que el lote lanza error en lugar de partirla', () => {
    const operaciones = Array.from({ length: 4 }, () => ({ unidad: 'grande' }));
    assert.throws(() => agruparEnLotes(operaciones, 3), RangeError);
  });
});

describe('analizarArgumentos y dentroDelRepositorio', () => {
  test('sin argumentos es un dry-run sin respaldo', () => {
    assert.deepEqual(analizarArgumentos([]), { ejecutar: false, respaldo: null, proyecto: null });
  });

  test('--ejecutar exige --respaldo', () => {
    assert.throws(() => analizarArgumentos(['--ejecutar']), ErrorMigracion);
  });

  test('--respaldo sin --ejecutar se rechaza para no dar una falsa sensación de respaldo', () => {
    assert.throws(() => analizarArgumentos(['--respaldo', path.join(os.tmpdir(), 'x')]), ErrorMigracion);
  });

  test('--ejecutar exige un proyecto explícito (el de .firebaserc no se usa para escribir)', () => {
    const fuera = path.join(os.tmpdir(), 'respaldo-g01-sin-proyecto');
    const emulador = process.env.FIRESTORE_EMULATOR_HOST;
    delete process.env.FIRESTORE_EMULATOR_HOST;
    try {
      assert.throws(() => analizarArgumentos(['--ejecutar', '--respaldo', fuera]), /--proyecto/);
    } finally {
      if (emulador !== undefined) process.env.FIRESTORE_EMULATOR_HOST = emulador;
    }
  });

  test('un respaldo dentro del repositorio se rechaza antes de conectar', () => {
    const dentro = path.join(RAIZ_REPOSITORIO, 'respaldo-g01');
    assert.throws(() => analizarArgumentos(['--ejecutar', '--respaldo', dentro, '--proyecto', 'demo-prueba']), /dentro del repositorio/);
  });

  test('un respaldo fuera del repositorio se acepta', () => {
    const fuera = path.join(os.tmpdir(), 'respaldo-g01-prueba');
    assert.deepEqual(analizarArgumentos(['--ejecutar', '--respaldo', fuera, '--proyecto', 'demo-prueba']).respaldo, fuera);
  });

  test('argumentos desconocidos y valores que faltan se rechazan', () => {
    assert.throws(() => analizarArgumentos(['--todo']), ErrorMigracion);
    assert.throws(() => analizarArgumentos(['--proyecto']), ErrorMigracion);
    assert.throws(() => analizarArgumentos(['--proyecto', '--ejecutar']), ErrorMigracion);
  });

  test('detecta el repositorio, sus subcarpetas y las rutas fuera de él', () => {
    assert.equal(dentroDelRepositorio(RAIZ_REPOSITORIO), true);
    assert.equal(dentroDelRepositorio(path.join(RAIZ_REPOSITORIO, 'functions', 'migraciones')), true);
    assert.equal(dentroDelRepositorio(path.dirname(RAIZ_REPOSITORIO)), false);
    assert.equal(dentroDelRepositorio(os.tmpdir()), false);
  });
});

describe('aSerializable', () => {
  test('conserva los tipos de Firestore en el respaldo', () => {
    const ts = new Timestamp(1700000000, 5);
    const fecha = new Date('2026-01-02T03:04:05.000Z');
    assert.deepEqual(aSerializable({ a: ts, b: [fecha], c: 'x' }), {
      a: { $timestamp: [1700000000, 5] },
      b: [{ $date: '2026-01-02T03:04:05.000Z' }],
      c: 'x',
    });
  });
});

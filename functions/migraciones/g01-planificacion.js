// Planificación pura de la migración G-01 (separar los datos sensibles de Tech Leap del documento principal, §8 del
// contrato). No toca Firestore: recibe los documentos ya leídos y devuelve las operaciones a aplicar, los conflictos (lo
// que NO se migra, para revisarlo a mano) y los conteos. Lo ejecuta g01-separar-datos-sensibles.js.
//
// Idempotencia: aplicada sobre un estado ya migrado no produce ninguna operación. Eso permite relanzar la migración
// tantas veces como haga falta, y que una ejecución interrumpida se complete en la siguiente.

const { normalizarDocumentoCandidato, CAMPOS_DATOS_PERSONALES_CANDIDATO } = require('../reglasTechLeap.generado.js');

/** Operaciones máximas por lote de escritura de Firestore. */
const LIMITE_LOTE = 500;

/** Campo que duplicaba el documento en postulaciones y vinculaciones. Ya no se escribe; el paso 3 lo borra. */
const CAMPO_LEGADO_DOCUMENTO = 'candidatoDocumento';

/**
 * Colecciones que lee y/o escribe la migración. La clave es el nombre de la entrada de planificarMigracion. Los nombres
 * son los mismos que usan stores y reglas (fuente: src/features/tech-leap/data/coleccionesSensibles.ts).
 */
const COLECCIONES = Object.freeze({
  candidatos: 'tech_leap_candidatos',
  datosCandidato: 'tech_leap_candidatos_datos',
  cedulas: 'tech_leap_candidatos_cedulas',
  postulaciones: 'tech_leap_postulaciones',
  vinculaciones: 'tech_leap_vinculaciones',
  oportunidades: 'tech_leap_oportunidades',
  vacantes: 'tech_leap_vacantes',
  valoresOportunidad: 'tech_leap_oportunidades_valores',
  valoresVacante: 'tech_leap_vacantes_salario',
  valoresVinculacion: 'tech_leap_vinculaciones_valores',
  historial: 'tech_leap_historial',
  actividades: 'tech_leap_actividades',
  tareas: 'tech_leap_tareas',
});

/**
 * Colecciones que el paso 3 (limpieza) purga o corrige. No son de datos personales, así que no están en COLECCIONES (el
 * test de sincronía con el frontend las recorre). Las listas del chat se guardan en las funciones; sus ids son candidatos legados.
 */
const COLECCIONES_LIMPIEZA = Object.freeze({
  notificaciones: 'notificaciones',
  listasChatbot: 'tech_leap_chatbot_listas',
});

/** Tipos de alerta que en el formato antiguo llevaban una fecha AAAA-MM-DD en el id. */
const TIPOS_NOTIFICACION_LEGADA = Object.freeze([
  'tech_leap_vinculacion_inicio_proximo', 'tech_leap_factura_proxima', 'tech_leap_vinculacion_fin_proximo',
]);
const FECHA_EN_ID = /\d{4}-\d{2}-\d{2}/;
/** Acciones del historial de soportes, y el separador «tipo: nombre de archivo» que el formato antiguo guardaba. */
const ACCIONES_SOPORTE = Object.freeze(['Soporte agregado', 'Soporte eliminado']);
const SEPARADOR_SOPORTE = ': ';

/** Campos económicos que estaban en el documento principal y ahora viven en su documento de valores (paso 1). */
const GRUPOS_VALORES = Object.freeze([
  { principal: 'oportunidades', valores: 'valoresOportunidad', campos: ['valorEstimado'] },
  { principal: 'vacantes', valores: 'valoresVacante', campos: ['salarioPresupuesto'] },
  {
    principal: 'vinculaciones',
    valores: 'valoresVinculacion',
    campos: ['valorAcordado', 'periodicidadFacturacion', 'fechaInicioFacturacion'],
  },
]);

/**
 * Documentos que referencian el id de un candidato y deben apuntar al id nuevo (paso 2). `tipo` filtra por `entidadTipo`
 * en las colecciones genéricas (historial, actividades, tareas), donde el mismo `entidadId` puede ser de otra entidad.
 */
const REFERENCIAS_CANDIDATO = Object.freeze([
  { clave: 'postulaciones', campo: 'candidatoId' },
  { clave: 'vinculaciones', campo: 'candidatoId' },
  { clave: 'historial', campo: 'entidadId', tipo: 'Candidato' },
  { clave: 'actividades', campo: 'entidadId', tipo: 'Candidato' },
  { clave: 'tareas', campo: 'entidadId', tipo: 'Candidato' },
]);

// ---------------------------------------------------------------------------------------------------------------------
// Utilidades puras
// ---------------------------------------------------------------------------------------------------------------------

function lista(valor) {
  return Array.isArray(valor) ? valor : [];
}

function tiene(objeto, campo) {
  return Object.prototype.hasOwnProperty.call(objeto, campo);
}

/** Campos de un documento leído sin su `id` (que no es un campo guardado). Opcionalmente excluye algunos. */
function datosDe(documento, excepto = []) {
  const copia = {};
  for (const [clave, valor] of Object.entries(documento)) {
    if (clave !== 'id' && !excepto.includes(clave)) copia[clave] = valor;
  }
  return copia;
}

function indexar(documentos) {
  return new Map(documentos.map((documento) => [documento.id, documento]));
}

/** Milisegundos de una fecha o de un Timestamp (Admin SDK o compatible); null si no es una fecha. */
function milisegundosDe(valor) {
  if (valor instanceof Date) return valor.getTime();
  if (valor && typeof valor.toMillis === 'function') return valor.toMillis();
  return null;
}

/** Igualdad profunda para valores de Firestore: fechas y Timestamps se comparan por instante. */
function valoresIguales(a, b) {
  if (a === b) return true;
  const ma = milisegundosDe(a);
  const mb = milisegundosDe(b);
  if (ma !== null || mb !== null) return ma === mb;
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const claves = Object.keys(a);
  if (claves.length !== Object.keys(b).length) return false;
  return claves.every((clave) => tiene(b, clave) && valoresIguales(a[clave], b[clave]));
}

/**
 * Documento de identidad tal como se guarda en el índice y en datos personales: normalizado con la misma regla que la
 * web (sin espacios). Un número llega como texto; cualquier otro tipo cuenta como vacío.
 */
function documentoNormalizado(valor) {
  const texto = typeof valor === 'number' ? String(valor) : typeof valor === 'string' ? valor : '';
  return normalizarDocumentoCandidato(texto);
}

/** Restricciones de los ids de documento de Firestore: sin «/», no «.», no «..», no «__x__», no vacío, máx. 1500 bytes. */
function idDocumentoValido(id) {
  return typeof id === 'string'
    && id.length > 0
    && Buffer.byteLength(id, 'utf8') <= 1500
    && !id.includes('/')
    && id !== '.'
    && id !== '..'
    && !/^__.*__$/.test(id);
}

function esLegadoCandidato(candidato) {
  return CAMPOS_DATOS_PERSONALES_CANDIDATO.some((campo) => tiene(candidato, campo));
}

/**
 * Datos personales vigentes de un legado: los de su principal, superpuestos por los de `tech_leap_candidatos_datos/{id}` si
 * existe (la ventana de edición escribe ahí). Solo cuentan los campos personales.
 */
function sensiblesDeLegado(legado, datosPorId) {
  const datos = datosPorId.get(legado.id) ?? {};
  const sensibles = {};
  for (const campo of CAMPOS_DATOS_PERSONALES_CANDIDATO) {
    if (tiene(legado, campo)) sensibles[campo] = legado[campo];
    if (tiene(datos, campo)) sensibles[campo] = datos[campo];
  }
  return sensibles;
}

// ---------------------------------------------------------------------------------------------------------------------
// Planificación
// ---------------------------------------------------------------------------------------------------------------------

/**
 * Paso 1 (valores): cada oportunidad, vacante o vinculación con campos legados pasa esos campos a su documento de valores
 * y los borra del principal. Si el documento de valores ya tiene un campo con otro valor, es un conflicto: no se borra
 * nada del legado, para no perder el dato que la web muestra.
 */
function planificarValores(entrada, ctx) {
  const migrados = {};
  for (const grupo of GRUPOS_VALORES) {
    const valoresPorId = indexar(lista(entrada[grupo.valores]));
    let cuantos = 0;
    for (const principal of lista(entrada[grupo.principal])) {
      const legados = grupo.campos.filter((campo) => tiene(principal, campo));
      if (legados.length === 0) continue;
      const valores = valoresPorId.get(principal.id);
      const divergen = legados.some((campo) => valores && tiene(valores, campo) && !valoresIguales(valores[campo], principal[campo]));
      if (divergen) {
        ctx.conflicto('valores_divergentes', COLECCIONES[grupo.principal], principal.id);
        continue;
      }
      const unidad = `valores:${grupo.principal}:${principal.id}`;
      const faltan = legados.filter((campo) => !(valores && tiene(valores, campo)));
      if (faltan.length > 0) {
        ctx.operaciones.push({
          paso: 1,
          fase: 'valores',
          tipo: 'fusionar',
          coleccion: COLECCIONES[grupo.valores],
          id: principal.id,
          datos: Object.fromEntries(faltan.map((campo) => [campo, principal[campo]])),
          unidad,
        });
      }
      ctx.operaciones.push({
        paso: 1,
        fase: 'valores',
        tipo: 'actualizar',
        coleccion: COLECCIONES[grupo.principal],
        id: principal.id,
        borrar: legados,
        unidad,
      });
      cuantos += 1;
    }
    migrados[grupo.principal] = cuantos;
  }
  return migrados;
}

/**
 * Paso 2 (candidatos, re-key). Un candidato legado es el documento antiguo: su id es el documento y su principal tiene
 * datos personales. Sus datos vigentes son los de su principal superpuestos por `datos/{id}` (ver sensiblesDeLegado). Para cada uno:
 * - Si el índice `tech_leap_candidatos_cedulas/{documento}` apunta a un candidato nuevo con `migradoDesdeLegado: true`, se
 *   reutiliza (una ejecución anterior interrumpida ya lo creó). Si apunta a un candidato nuevo sin esa marca, es un alta
 *   a mano del mismo documento: conflicto y el legado no se toca. Sin índice, se genera un id nuevo.
 * - Se escribe el principal sin datos sensibles (con la marca), el documento de datos personales y el índice, en un único lote.
 * - Solo después (en otra fase) se re-apuntan las referencias y se borra el legado.
 * Los conflictos no se migran: el legado queda intacto con sus datos.
 */
function planificarCandidatos(entrada, ctx) {
  const candidatos = lista(entrada.candidatos);
  const porId = indexar(candidatos);
  const datosPorId = indexar(lista(entrada.datosCandidato));
  const cedulasPorId = indexar(lista(entrada.cedulas));
  const legados = candidatos.filter(esLegadoCandidato);
  // Los datos de un legado son su ventana de edición, no un candidato nuevo: no cuentan como documento ya migrado.
  const idsLegados = new Set(legados.map((legado) => legado.id));
  const documentosConDatos = new Set(
    lista(entrada.datosCandidato)
      .filter((datos) => !idsLegados.has(datos.id))
      .map((datos) => documentoNormalizado(datos.documento))
      .filter(Boolean),
  );
  const valoresDe = new Map(legados.map((legado) => [legado.id, sensiblesDeLegado(legado, datosPorId)]));

  const cuantosPorDocumento = new Map();
  for (const legado of legados) {
    const documento = documentoNormalizado(valoresDe.get(legado.id).documento);
    if (documento) cuantosPorDocumento.set(documento, (cuantosPorDocumento.get(documento) ?? 0) + 1);
  }

  const migraciones = [];
  const coleccion = COLECCIONES.candidatos;
  for (const legado of legados) {
    const valores = valoresDe.get(legado.id);
    const documento = documentoNormalizado(valores.documento);
    if (!documento) {
      ctx.conflicto('documento_vacio', coleccion, legado.id);
      continue;
    }
    if (!idDocumentoValido(documento)) {
      ctx.conflicto('documento_no_valido', coleccion, legado.id);
      continue;
    }
    if (cuantosPorDocumento.get(documento) > 1) {
      ctx.conflicto('cedula_duplicada', coleccion, legado.id);
      continue;
    }

    const indice = cedulasPorId.get(documento);
    let nuevoId;
    if (indice) {
      nuevoId = indice.candidatoId;
      const destino = porId.get(nuevoId);
      if (!destino) {
        ctx.conflicto('indice_huerfano', coleccion, legado.id);
        continue;
      }
      if (esLegadoCandidato(destino)) {
        ctx.conflicto('indice_legado', coleccion, legado.id);
        continue;
      }
      // Solo se reutiliza lo que creó esta migración. Un candidato nuevo sin esa marca es un alta a mano del mismo documento.
      if (destino.migradoDesdeLegado !== true) {
        ctx.conflicto('cedula_duplicada_nuevo_y_legado', coleccion, legado.id);
        continue;
      }
    } else {
      if (documentosConDatos.has(documento)) {
        ctx.conflicto('documento_sin_indice', coleccion, legado.id);
        continue;
      }
      nuevoId = ctx.nuevoId();
    }

    const sensibles = Object.keys(valores);
    const valorLegado = (campo) => (campo === 'documento' ? documento : valores[campo]);
    const datosExistentes = datosPorId.get(nuevoId);
    if (datosExistentes && sensibles.some((campo) => tiene(datosExistentes, campo)
      && !valoresIguales(datosExistentes[campo], valorLegado(campo)))) {
      ctx.conflicto('datos_divergentes', coleccion, legado.id);
      continue;
    }

    const unidad = `candidato:${legado.id}`;
    if (!indice) {
      ctx.operaciones.push(
        {
          paso: 2,
          fase: 'candidatos',
          tipo: 'crear',
          coleccion,
          id: nuevoId,
          // La marca identifica a los candidatos creados por esta migración: solo ellos se reutilizan al reanudar.
          datos: { ...datosDe(legado, CAMPOS_DATOS_PERSONALES_CANDIDATO), migradoDesdeLegado: true },
          unidad,
        },
        {
          paso: 2,
          fase: 'candidatos',
          tipo: 'crear',
          coleccion: COLECCIONES.datosCandidato,
          id: nuevoId,
          datos: Object.fromEntries(sensibles.map((campo) => [campo, valorLegado(campo)])),
          unidad,
        },
        {
          paso: 2,
          fase: 'candidatos',
          tipo: 'crear',
          coleccion: COLECCIONES.cedulas,
          id: documento,
          datos: { candidatoId: nuevoId },
          unidad,
        },
      );
    } else {
      const faltan = sensibles.filter((campo) => !(datosExistentes && tiene(datosExistentes, campo)));
      if (faltan.length > 0) {
        ctx.operaciones.push({
          paso: 2,
          fase: 'candidatos',
          tipo: 'fusionar',
          coleccion: COLECCIONES.datosCandidato,
          id: nuevoId,
          datos: Object.fromEntries(faltan.map((campo) => [campo, valorLegado(campo)])),
          unidad,
        });
      }
    }
    migraciones.push({ legadoId: legado.id, nuevoId, reutilizado: Boolean(indice) });
  }
  return migraciones;
}

/** Paso 2 (referencias): re-apunta al id nuevo cada referencia a un candidato que se migra. */
function planificarReferencias(entrada, ctx, migraciones) {
  const nuevoPorLegado = new Map(migraciones.map((m) => [m.legadoId, m.nuevoId]));
  for (const ref of REFERENCIAS_CANDIDATO) {
    for (const documento of lista(entrada[ref.clave])) {
      if (ref.tipo && documento.entidadTipo !== ref.tipo) continue;
      const nuevo = nuevoPorLegado.get(documento[ref.campo]);
      if (nuevo === undefined) continue;
      ctx.operaciones.push({
        paso: 2,
        fase: 'referencias',
        tipo: 'actualizar',
        coleccion: COLECCIONES[ref.clave],
        id: documento.id,
        datos: { [ref.campo]: nuevo },
        unidad: `referencia:${ref.clave}:${documento.id}`,
      });
    }
  }
}

/**
 * Paso 2 (legados): borra el documento legado de cada candidato migrado. Se marca `sinReferencias`: el CLI solo lo borra
 * si, después de re-apuntar, ya no queda ninguna referencia a su id.
 */
function planificarLegados(migraciones, entrada, ctx) {
  const conDatos = new Set(lista(entrada.datosCandidato).map((datos) => datos.id));
  for (const m of migraciones) {
    ctx.operaciones.push({
      paso: 2,
      fase: 'legados',
      tipo: 'eliminar',
      coleccion: COLECCIONES.candidatos,
      id: m.legadoId,
      sinReferencias: true,
      unidad: `legado:${m.legadoId}`,
    });
    // Su documento de datos (la ventana de edición) ya se copió al candidato nuevo: se borra junto con el legado, nunca antes.
    if (conDatos.has(m.legadoId)) {
      ctx.operaciones.push({
        paso: 2,
        fase: 'legados',
        tipo: 'eliminar',
        coleccion: COLECCIONES.datosCandidato,
        id: m.legadoId,
        sinReferencias: true,
        unidad: `legado:${m.legadoId}`,
      });
    }
  }
}

/** Paso 3 (limpieza): el historial de soportes guardaba «tipo: nombre del archivo»; solo se queda el tipo. */
function planificarHistorialSoportes(entrada, ctx) {
  for (const evento of lista(entrada.historial)) {
    if (!ACCIONES_SOPORTE.includes(evento.accion)) continue;
    const datos = {};
    for (const campo of ['valorNuevo', 'valorAnterior']) {
      const valor = evento[campo];
      if (typeof valor === 'string' && valor.includes(SEPARADOR_SOPORTE)) {
        datos[campo] = valor.slice(0, valor.indexOf(SEPARADOR_SOPORTE));
      }
    }
    if (Object.keys(datos).length === 0) continue;
    ctx.operaciones.push({
      paso: 3,
      fase: 'limpieza',
      tipo: 'actualizar',
      coleccion: COLECCIONES.historial,
      id: evento.id,
      datos,
      unidad: `limpieza:historial:${evento.id}`,
    });
  }
}

/** Paso 3 (limpieza): las alertas de estos tres tipos del formato antiguo llevaban la fecha en el id. Solo esas. */
function planificarNotificacionesLegadas(entrada, ctx) {
  for (const notificacion of lista(entrada.notificaciones)) {
    if (!TIPOS_NOTIFICACION_LEGADA.includes(notificacion.tipo) || !FECHA_EN_ID.test(String(notificacion.id))) continue;
    ctx.operaciones.push({
      paso: 3,
      fase: 'limpieza',
      tipo: 'eliminar',
      coleccion: COLECCIONES_LIMPIEZA.notificaciones,
      id: notificacion.id,
    });
  }
}

/** Paso 3 (limpieza): las listas de candidatos del chat son efímeras y guardan ids de candidatos legados. */
function planificarListasChatbot(entrada, ctx) {
  for (const listaChat of lista(entrada.listasChatbot)) {
    ctx.operaciones.push({
      paso: 3,
      fase: 'limpieza',
      tipo: 'eliminar',
      coleccion: COLECCIONES_LIMPIEZA.listasChatbot,
      id: listaChat.id,
    });
  }
}

/** Paso 3 (limpieza): borra `candidatoDocumento` de las postulaciones y vinculaciones que aún lo tengan. */
function planificarLimpieza(entrada, ctx) {
  for (const clave of ['postulaciones', 'vinculaciones']) {
    for (const documento of lista(entrada[clave])) {
      if (!tiene(documento, CAMPO_LEGADO_DOCUMENTO)) continue;
      ctx.operaciones.push({
        paso: 3,
        fase: 'limpieza',
        tipo: 'actualizar',
        coleccion: COLECCIONES[clave],
        id: documento.id,
        borrar: [CAMPO_LEGADO_DOCUMENTO],
        unidad: `limpieza:${clave}:${documento.id}`,
      });
    }
  }
}

function resumir(ctx, migraciones, valoresMigrados) {
  const porMotivo = {};
  for (const conflicto of ctx.conflictos) porMotivo[conflicto.motivo] = (porMotivo[conflicto.motivo] ?? 0) + 1;
  const operacionesDe = (fase, coleccion) => ctx.operaciones
    .filter((op) => op.fase === fase && (coleccion === undefined || op.coleccion === coleccion)).length;
  return {
    valores: valoresMigrados,
    candidatos: {
      legadosMigrables: migraciones.length,
      nuevos: migraciones.filter((m) => !m.reutilizado).length,
      reutilizados: migraciones.filter((m) => m.reutilizado).length,
      conflictos: ctx.conflictos.filter((c) => c.coleccion === COLECCIONES.candidatos).length,
    },
    referencias: Object.fromEntries(
      REFERENCIAS_CANDIDATO.map((ref) => [ref.clave, operacionesDe('referencias', COLECCIONES[ref.clave])]),
    ),
    legadosAEliminar: migraciones.length,
    candidatoDocumentoALimpiar: operacionesDe('limpieza', COLECCIONES.postulaciones) + operacionesDe('limpieza', COLECCIONES.vinculaciones),
    notificacionesLegadas: operacionesDe('limpieza', COLECCIONES_LIMPIEZA.notificaciones),
    listasChatbot: operacionesDe('limpieza', COLECCIONES_LIMPIEZA.listasChatbot),
    soportesHistorial: operacionesDe('limpieza', COLECCIONES.historial),
    operaciones: ctx.operaciones.length,
    conflictosPorMotivo: porMotivo,
  };
}

/**
 * Planifica la migración G-01 sin tocar Firestore.
 *
 * Entrada (cada lista son documentos con su `id` más sus campos; todas opcionales, por defecto []):
 *   candidatos, datosCandidato, cedulas, postulaciones, vinculaciones, oportunidades, vacantes,
 *   valoresOportunidad, valoresVacante, valoresVinculacion, historial, actividades, tareas,
 *   y de limpieza: notificaciones, listasChatbot.
 *   nuevoId: función que devuelve un id nuevo para cada candidato migrado (en producción, db.collection(...).doc().id).
 *
 * Devuelve { operaciones, conflictos, migraciones, resumen }. Cada operación tiene `paso` (1, 2 o 3), `fase`, `tipo`
 * (crear | fusionar | actualizar | eliminar), `coleccion`, `id`, y según el caso `datos` o `borrar`. Las operaciones con
 * el mismo `unidad` son contiguas y deben ir en el mismo lote (son atómicas).
 */
function planificarMigracion(entrada = {}) {
  if (typeof entrada.nuevoId !== 'function') {
    throw new TypeError('planificarMigracion necesita nuevoId(): genera el id de cada candidato nuevo.');
  }
  const ctx = {
    operaciones: [],
    conflictos: [],
    nuevoId: entrada.nuevoId,
    conflicto(motivo, coleccion, id) {
      ctx.conflictos.push({ motivo, coleccion, id });
    },
  };
  const valoresMigrados = planificarValores(entrada, ctx);
  const migraciones = planificarCandidatos(entrada, ctx);
  planificarReferencias(entrada, ctx, migraciones);
  planificarLegados(migraciones, entrada, ctx);
  planificarLimpieza(entrada, ctx);
  planificarHistorialSoportes(entrada, ctx);
  planificarNotificacionesLegadas(entrada, ctx);
  planificarListasChatbot(entrada, ctx);
  return {
    operaciones: ctx.operaciones,
    conflictos: ctx.conflictos,
    migraciones,
    resumen: resumir(ctx, migraciones, valoresMigrados),
  };
}

/**
 * Reparte las operaciones en lotes de como máximo `limite` escrituras, sin partir ninguna unidad atómica (operaciones
 * contiguas con el mismo `unidad`). Lanza un error si una unidad por sí sola no cabe en un lote.
 */
function agruparEnLotes(operaciones, limite = LIMITE_LOTE) {
  const lotes = [];
  let actual = [];
  let i = 0;
  while (i < operaciones.length) {
    const unidad = operaciones[i].unidad;
    let j = i + 1;
    if (unidad !== undefined) {
      while (j < operaciones.length && operaciones[j].unidad === unidad) j += 1;
    }
    const bloque = operaciones.slice(i, j);
    if (bloque.length > limite) {
      throw new RangeError(`Una unidad atómica tiene ${bloque.length} operaciones y el lote admite ${limite}.`);
    }
    if (actual.length + bloque.length > limite) {
      lotes.push(actual);
      actual = [];
    }
    actual.push(...bloque);
    i = j;
  }
  if (actual.length > 0) lotes.push(actual);
  return lotes;
}

module.exports = {
  LIMITE_LOTE,
  COLECCIONES,
  COLECCIONES_LIMPIEZA,
  TIPOS_NOTIFICACION_LEGADA,
  CAMPO_LEGADO_DOCUMENTO,
  GRUPOS_VALORES,
  REFERENCIAS_CANDIDATO,
  planificarMigracion,
  agruparEnLotes,
  valoresIguales,
  documentoNormalizado,
  idDocumentoValido,
};

// Acciones del asistente de Tech Leap (functions/techLeapAcciones.js): fase 1 (proponer, no escribe)
// y fase 2 (ejecutar tras confirmar, volviendo a comprobar permisos y estado).
const { test, describe, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const env = require('./_entorno');

const { prepararAccion, prepararConfirmacionFinal, ejecutarAccion } = env.cargar('techLeapAcciones.js');

const persona = (funcion, roles = ['tech-leap']) => ({ email: `${funcion || 'sin'}@campuslands.test`.toLowerCase(), nombre: 'Persona', roles, funcion });
const LIDER = persona('Líderes');
const COMERCIAL = persona('Comercial');
const OPERATIVO = persona('Operativo');
const SIN_FUNCION = persona(undefined);
const CEO = { email: 'ceo@campuslands.test', nombre: 'CEO', roles: ['ceo'], funcion: undefined };

const escrituras = env.cargar('asistenteAreas/escrituras/index.js');

/** La propuesta de la última confirmación de un borrado, tal como la deja la primera confirmación (como en el servidor). */
async function ultimaConfirmacion(tipo, id, permisos) {
  const primera = await prepararAccion({ tipo, id }, permisos);
  assert.ok(primera.accion, primera.error);
  return (await escrituras.avanzar(primera.accion, permisos, {})).siguiente;
}
/** Confirma un borrado del todo: la primera confirmación y, después, la última. */
const eliminar = async (tipo, id, permisos) => escrituras.ejecutar(await ultimaConfirmacion(tipo, id, permisos), permisos, {});

beforeEach(() => env.limpiarTodo());

describe('prepararAccion — eliminar (dos confirmaciones)', () => {
  test('solo Líderes o acceso total pueden proponer una eliminación', async () => {
    env.sembrarCandidato('c1', { nombreCompleto: 'Ana', documento: '123' });
    for (const p of [COMERCIAL, OPERATIVO, SIN_FUNCION]) {
      const r = await prepararAccion({ tipo: 'eliminar_candidato', id: 'c1' }, p);
      assert.match(r.error, /la función Líderes/);
    }
    for (const p of [LIDER, CEO]) {
      const r = await prepararAccion({ tipo: 'eliminar_candidato', id: 'c1' }, p);
      assert.equal(r.ok, true);
    }
  });

  test('la primera propuesta es peligrosa, cuenta lo que se borra, avisa de lo que NO se borra y dice que es la primera de dos', async () => {
    env.sembrarCandidato('c1', { nombreCompleto: 'Ana Pérez', documento: '123' });
    env.poner('tech_leap_postulaciones', 'p1', { candidatoId: 'c1' });
    env.poner('tech_leap_postulaciones', 'p2', { candidatoId: 'c1' });
    env.poner('tech_leap_postulaciones', 'p3', { candidatoId: 'otro' });
    env.poner('tech_leap_vinculaciones', 'v1', { candidatoId: 'c1' });
    const { accion } = await prepararAccion({ tipo: 'eliminar_candidato', id: 'c1' }, LIDER);
    assert.equal(accion.peligrosa, true);
    assert.equal(accion.etapa, 'confirmar_1');
    assert.equal(accion.estado, 'pendiente');
    assert.match(accion.resumen, /Ana Pérez/);
    assert.match(accion.resumen, /Se eliminan sus 2 postulación\(es\)/);
    assert.match(accion.resumen, /1 vinculación\(es\) que NO se borran/);
    assert.match(accion.resumen, /primera de dos confirmaciones/);
  });

  test('el resumen de la propuesta nunca lleva el documento del candidato, ni siquiera para quien puede verlo', async () => {
    env.sembrarCandidato('c1', { nombreCompleto: 'Ana Pérez', documento: '1020304' });
    for (const p of [LIDER, CEO]) {
      const { accion } = await prepararAccion({ tipo: 'eliminar_candidato', id: 'c1' }, p);
      assert.doesNotMatch(accion.resumen, /1020304/);
      assert.doesNotMatch(accion.resumen, /doc\./);
    }
  });

  test('no escribe nada al proponer', async () => {
    env.sembrarCandidato('c1', { nombreCompleto: 'Ana', documento: '1' });
    await prepararAccion({ tipo: 'eliminar_candidato', id: 'c1' }, LIDER);
    assert.ok(env.leer('tech_leap_candidatos', 'c1'));
    assert.equal(env.todos('tech_leap_historial').length, 0);
  });

  test('un id inexistente devuelve un error claro', async () => {
    const r = await prepararAccion({ tipo: 'eliminar_oportunidad', id: 'no-existe' }, LIDER);
    assert.match(r.error, /^No existe la oportunidad con ese id./);
  });

  test('oportunidad, vacante y vinculación proponen su eliminación con el aviso de lo que queda', async () => {
    env.poner('tech_leap_oportunidades', 'o1', { nombre: 'Op', empresaNombre: 'Acme' });
    env.poner('tech_leap_vacantes', 'va1', { titulo: 'Dev', empresaNombre: 'Acme', oportunidadId: 'o1' });
    env.poner('tech_leap_postulaciones', 'p1', { vacanteId: 'va1' });
    env.poner('tech_leap_vinculaciones', 'vi1', { candidatoNombre: 'Ana', empresaNombre: 'Acme', vacanteTitulo: 'Dev' });
    assert.match((await prepararAccion({ tipo: 'eliminar_oportunidad', id: 'o1' }, LIDER)).accion.resumen, /Tiene 1 vacante\(s\) que NO se borran/);
    assert.match((await prepararAccion({ tipo: 'eliminar_vacante', id: 'va1' }, LIDER)).accion.resumen, /Tiene 1 postulación\(es\) que NO se borran/);
    assert.match((await prepararAccion({ tipo: 'eliminar_vinculacion', id: 'vi1' }, LIDER)).accion.resumen, /Sus facturas y documentos de formalización NO se borran/);
  });
});

describe('prepararAccion — cambios de etapa y estado', () => {
  test('cambiar etapa: exige permiso de escritura en oportunidades', async () => {
    env.poner('tech_leap_oportunidades', 'o1', { nombre: 'Op', empresaNombre: 'Acme', etapa: 'Identificada' });
    const base = { tipo: 'cambiar_etapa_oportunidad', id: 'o1', estado_nuevo: 'En gestión', motivo: 'Avanzó' };
    assert.match((await prepararAccion(base, OPERATIVO)).error, /La función Operativo no puede modificar las oportunidades \(solo Comercial, Líderes\)/);
    assert.match((await prepararAccion(base, SIN_FUNCION)).error, /no tiene una función asignada/);
    assert.equal((await prepararAccion(base, COMERCIAL)).ok, true);
  });

  test('valida etapa, motivo y que realmente cambie', async () => {
    env.poner('tech_leap_oportunidades', 'o1', { nombre: 'Op', empresaNombre: 'Acme', etapa: 'Identificada' });
    assert.match((await prepararAccion({ tipo: 'cambiar_etapa_oportunidad', id: 'o1', estado_nuevo: 'Inventada', motivo: 'x y z' }, COMERCIAL)).error, /Etapa inválida/);
    assert.match((await prepararAccion({ tipo: 'cambiar_etapa_oportunidad', id: 'o1', estado_nuevo: 'En gestión', motivo: ' a ' }, COMERCIAL)).error, /Falta el motivo/);
    assert.match((await prepararAccion({ tipo: 'cambiar_etapa_oportunidad', id: 'o1', estado_nuevo: 'Identificada', motivo: 'igual' }, COMERCIAL)).error, /ya está en "Identificada"/);
  });

  test('pasar a Ganada sin requisitos: un Comercial recibe error; un Líder, una propuesta «con excepción»', async () => {
    env.poner('tech_leap_oportunidades', 'o1', { nombre: 'Op', empresaNombre: 'Acme', etapa: 'En negociación' });
    const p = { tipo: 'cambiar_etapa_oportunidad', id: 'o1', estado_nuevo: 'Ganada', motivo: 'Cerrada con el cliente' };
    const comercial = await prepararAccion(p, COMERCIAL);
    assert.match(comercial.error, /No se puede avanzar: falta definir la modalidad/);
    assert.match(comercial.error, /Solo un Líder puede avanzar como excepción/);
    const lider = await prepararAccion(p, LIDER);
    assert.equal(lider.ok, true);
    assert.equal(lider.accion.omitir, true);
    assert.match(lider.accion.resumen, /avanzará como excepción de Líderes/);
  });

  test('pasar a Ganada con todos los requisitos no necesita excepción (el valor estimado se lee de su documento de valores)', async () => {
    env.poner('tech_leap_oportunidades', 'o1', {
      nombre: 'Op', empresaNombre: 'Acme', etapa: 'En negociación', modalidad: 'Staffing', contactoNombre: 'Luis', contactoEmail: 'l@acme.co',
    });
    env.poner('tech_leap_oportunidades_valores', 'o1', { valorEstimado: 5000 });
    const r = await prepararAccion({ tipo: 'cambiar_etapa_oportunidad', id: 'o1', estado_nuevo: 'Ganada', motivo: 'Cerrada con el cliente' }, COMERCIAL);
    assert.equal(r.ok, true);
    assert.equal(r.accion.omitir, undefined);
  });

  test('los requisitos leen los valores: sin valor estimado en su documento de valores, Ganada no se propone', async () => {
    env.poner('tech_leap_oportunidades', 'o1', {
      nombre: 'Op', empresaNombre: 'Acme', etapa: 'En negociación', modalidad: 'Staffing', contactoNombre: 'Luis', contactoEmail: 'l@acme.co',
    });
    const r = await prepararAccion({ tipo: 'cambiar_etapa_oportunidad', id: 'o1', estado_nuevo: 'Ganada', motivo: 'Cerrada con el cliente' }, COMERCIAL);
    assert.match(r.error, /falta registrar un valor estimado mayor a cero/);
  });

  test('vacante: «Cubierta» exige un candidato seleccionado o vinculado', async () => {
    env.poner('tech_leap_vacantes', 'va1', { titulo: 'Dev', empresaNombre: 'Acme', estado: 'Abierta' });
    const p = { tipo: 'cambiar_estado_vacante', id: 'va1', estado_nuevo: 'Cubierta', motivo: 'Ya se cubrió' };
    assert.match((await prepararAccion(p, COMERCIAL)).error, /al menos un candidato seleccionado o vinculado/);
    env.poner('tech_leap_postulaciones', 'p1', { vacanteId: 'va1', estado: 'Seleccionado' });
    assert.equal((await prepararAccion(p, COMERCIAL)).ok, true);
  });

  test('postulación: entrevista o prueba exigen fecha YYYY-MM-DD y hora HH:mm válidas', async () => {
    env.poner('tech_leap_postulaciones', 'p1', { candidatoNombre: 'Ana', vacanteTitulo: 'Dev', empresaNombre: 'Acme', estado: 'Validado' });
    const base = { tipo: 'cambiar_estado_postulacion', id: 'p1', estado_nuevo: 'En entrevista', motivo: 'Agendada' };
    assert.match((await prepararAccion(base, OPERATIVO)).error, /falta la fecha/);
    assert.match((await prepararAccion({ ...base, fecha: '12/10/2026' }, OPERATIVO)).error, /falta la fecha/);
    assert.match((await prepararAccion({ ...base, fecha: '2026-10-12', hora: '25:00' }, OPERATIVO)).error, /formato HH:mm/);
    const ok = await prepararAccion({ ...base, fecha: '2026-10-12', hora: '09:30' }, OPERATIVO);
    assert.equal(ok.ok, true);
    assert.equal(ok.accion.fecha, '2026-10-12');
    assert.equal(ok.accion.hora, '09:30');
    assert.match(ok.accion.resumen, /para el 2026-10-12 a las 09:30/);
  });

  test('postulación: «Seleccionado» exige haber pasado por entrevista o prueba', async () => {
    env.poner('tech_leap_postulaciones', 'p1', { candidatoNombre: 'Ana', vacanteTitulo: 'Dev', empresaNombre: 'Acme', estado: 'Presentado a empresa' });
    const p = { tipo: 'cambiar_estado_postulacion', id: 'p1', estado_nuevo: 'Seleccionado', motivo: 'Eligieron' };
    assert.match((await prepararAccion(p, OPERATIVO)).error, /pasado por entrevista/);
    env.poner('tech_leap_postulaciones', 'p1', { candidatoNombre: 'Ana', vacanteTitulo: 'Dev', empresaNombre: 'Acme', estado: 'Presentado a empresa', historialEstados: [{ estado: 'En entrevista' }] });
    assert.equal((await prepararAccion(p, OPERATIVO)).ok, true);
  });

  test('vinculación: desde el chat no se puede pasar a «Vinculado» ni a «Listo para vinculación»', async () => {
    env.poner('tech_leap_vinculaciones', 'v1', { candidatoNombre: 'Ana', empresaNombre: 'Acme', estado: 'En validación' });
    for (const estado of ['Vinculado', 'Listo para vinculación']) {
      const r = await prepararAccion({ tipo: 'cambiar_estado_vinculacion', id: 'v1', estado_nuevo: estado, motivo: 'listo ya' }, COMERCIAL);
      assert.match(r.error, /requieren crear el cliente y validar la facturación desde el CRM/);
    }
    const ok = await prepararAccion({ tipo: 'cambiar_estado_vinculacion', id: 'v1', estado_nuevo: 'En seguimiento', motivo: 'Todo en orden' }, COMERCIAL);
    assert.equal(ok.ok, true);
  });

  test('vinculación: Operativo no puede (solo Comercial, Líderes y Jurídica)', async () => {
    env.poner('tech_leap_vinculaciones', 'v1', { candidatoNombre: 'Ana', empresaNombre: 'Acme', estado: 'En validación' });
    const r = await prepararAccion({ tipo: 'cambiar_estado_vinculacion', id: 'v1', estado_nuevo: 'En seguimiento', motivo: 'ok ok' }, OPERATIVO);
    assert.match(r.error, /no puede modificar las vinculaciones/);
  });
});

describe('prepararAccion — tareas', () => {
  test('crear tarea: valida título, fecha, prioridad y que el responsable exista', async () => {
    env.poner('allowed_users', 'ana@campuslands.test', { email: 'ana@campuslands.test' });
    assert.match((await prepararAccion({ tipo: 'crear_tarea', titulo: 'a', fecha_vencimiento: '2026-10-12' }, COMERCIAL)).error, /Falta el título/);
    assert.match((await prepararAccion({ tipo: 'crear_tarea', titulo: 'Llamar', fecha_vencimiento: 'mañana' }, COMERCIAL)).error, /fecha de vencimiento/);
    assert.match((await prepararAccion({ tipo: 'crear_tarea', titulo: 'Llamar', fecha_vencimiento: '2026-10-12', prioridad: 'Máxima' }, COMERCIAL)).error, /Prioridad inválida/);
    assert.match((await prepararAccion({ tipo: 'crear_tarea', titulo: 'Llamar', fecha_vencimiento: '2026-10-12', responsable: 'nadie@x.co' }, COMERCIAL)).error, /No existe un usuario con el correo nadie@x\.co/);
  });

  test('crear tarea: responsable en minúsculas, prioridad Media por defecto y descripción opcional', async () => {
    env.poner('allowed_users', 'ana@campuslands.test', { email: 'ana@campuslands.test' });
    const { accion } = await prepararAccion({ tipo: 'crear_tarea', titulo: ' Llamar a Acme ', fecha_vencimiento: '2026-10-12', responsable: 'ANA@Campuslands.test' }, COMERCIAL);
    assert.equal(accion.titulo, 'Llamar a Acme');
    assert.equal(accion.responsable, 'ana@campuslands.test');
    assert.equal(accion.prioridad, 'Media');
    assert.equal('descripcion' in accion, false); // Firestore rechaza `undefined`: la clave se omite
  });

  test('cambiar o eliminar una tarea: no exige función de escritura y valida el estado', async () => {
    env.poner('tech_leap_tareas', 't1', { titulo: 'Llamar', estado: 'Pendiente', responsable: 'ana@campuslands.test' });
    assert.match((await prepararAccion({ tipo: 'cambiar_estado_tarea', id: 't1', estado_nuevo: 'Hecha' }, SIN_FUNCION)).error, /Estado inválido/);
    assert.match((await prepararAccion({ tipo: 'cambiar_estado_tarea', id: 't1', estado_nuevo: 'Pendiente' }, SIN_FUNCION)).error, /ya está en "Pendiente"/);
    assert.equal((await prepararAccion({ tipo: 'cambiar_estado_tarea', id: 't1', estado_nuevo: 'Completada' }, SIN_FUNCION)).ok, true);
    assert.equal((await prepararAccion({ tipo: 'eliminar_tarea', id: 't1' }, SIN_FUNCION)).accion.peligrosa, true);
  });

  test('un tipo desconocido se rechaza', async () => {
    assert.equal((await prepararAccion({ tipo: 'formatear_todo' }, LIDER)).error, 'Acción no soportada: formatear_todo');
  });
});

describe('eliminar: la última confirmación borra (y deja auditoría)', () => {
  test('eliminar candidato: borra sus postulaciones y los archivos de su hoja de vida y soportes (leídos de sus datos), pero NO sus vinculaciones', async () => {
    env.sembrarCandidato('c1', {
      nombreCompleto: 'Ana',
      documento: '123',
      hojaVidaUrl: 'https://firebasestorage.googleapis.com/v0/b/mi-bucket/o/cv%2Fana.pdf?alt=media',
      soportes: [{ url: 'https://firebasestorage.googleapis.com/v0/b/mi-bucket/o/soportes%2Fprueba.pdf?alt=media' }],
    });
    env.poner('tech_leap_postulaciones', 'p1', { candidatoId: 'c1' });
    env.poner('tech_leap_postulaciones', 'p2', { candidatoId: 'otro' });
    env.poner('tech_leap_vinculaciones', 'v1', { candidatoId: 'c1' });

    await eliminar('eliminar_candidato', 'c1', LIDER);

    assert.equal(env.leer('tech_leap_candidatos', 'c1'), undefined);
    assert.equal(env.leer('tech_leap_postulaciones', 'p1'), undefined);
    assert.ok(env.leer('tech_leap_postulaciones', 'p2'), 'las postulaciones de otro candidato no se tocan');
    assert.ok(env.leer('tech_leap_vinculaciones', 'v1'), 'las vinculaciones no se borran');
    assert.deepEqual(env.archivosBorrados, [
      { bucket: 'mi-bucket', ruta: 'cv/ana.pdf' },
      { bucket: 'mi-bucket', ruta: 'soportes/prueba.pdf' },
    ]);
  });

  test('eliminar candidato: el índice de cédulas, sus datos personales y el principal se borran en el MISMO lote', async () => {
    env.sembrarCandidato('c1', { nombreCompleto: 'Ana', documento: '1 020 304' });

    await eliminar('eliminar_candidato', 'c1', LIDER);

    const lote = env.lotes.find((rutas) => rutas.includes('tech_leap_candidatos/c1'));
    assert.deepEqual(lote.slice().sort(), ['tech_leap_candidatos/c1', 'tech_leap_candidatos_cedulas/1020304', 'tech_leap_candidatos_datos/c1'].sort());
    assert.equal(env.leer('tech_leap_candidatos_cedulas', '1020304'), undefined, 'la cédula queda libre para un alta nueva');
    assert.equal(env.leer('tech_leap_candidatos_datos', 'c1'), undefined);
  });

  test('eliminar candidato: sin datos personales (documento) la propuesta se rechaza y no hace ningún efecto', async () => {
    env.poner('tech_leap_candidatos', 'c1', { nombreCompleto: 'Ana' });
    const r = await prepararAccion({ tipo: 'eliminar_candidato', id: 'c1' }, LIDER);
    assert.match(r.error, /Faltan sus datos personales/);
    assert.ok(env.leer('tech_leap_candidatos', 'c1'));
    assert.equal(env.lotes.length, 0);
  });

  test('los permisos se vuelven a comprobar al confirmar: si ya no es Líder, no borra', async () => {
    env.poner('tech_leap_oportunidades', 'o1', { nombre: 'Op' });
    const ultima = await ultimaConfirmacion('eliminar_oportunidad', 'o1', LIDER);
    await assert.rejects(() => escrituras.ejecutar(ultima, COMERCIAL, {}), /la función Líderes/);
    assert.ok(env.leer('tech_leap_oportunidades', 'o1'));
  });

  test('si el registro cambió antes de confirmar, no se borra', async () => {
    env.poner('tech_leap_vacantes', 'va1', { titulo: 'Dev', empresaNombre: 'Acme' });
    const ultima = await ultimaConfirmacion('eliminar_vacante', 'va1', LIDER);
    env.poner('tech_leap_vacantes', 'va1', { titulo: 'Dev', empresaNombre: 'Acme', estado: 'Cubierta' });
    await assert.rejects(() => escrituras.ejecutar(ultima, LIDER, {}), /cambió desde que se propuso la eliminación/);
    assert.ok(env.leer('tech_leap_vacantes', 'va1'));
  });

  test('si el registro ya no existe al confirmar, falla con un mensaje claro', async () => {
    env.poner('tech_leap_vacantes', 'va2', { titulo: 'Otra' });
    const ultima = await ultimaConfirmacion('eliminar_vacante', 'va2', LIDER);
    env.poner('tech_leap_vacantes', 'va2', undefined);
    await assert.rejects(() => escrituras.ejecutar(ultima, LIDER, {}), /ya no existe/);
  });

  test('oportunidad, vacante y vinculación se borran', async () => {
    env.poner('tech_leap_oportunidades', 'o1', { nombre: 'Op' });
    env.poner('tech_leap_vacantes', 'va1', { titulo: 'Dev' });
    env.poner('tech_leap_vinculaciones', 'vi1', { candidatoNombre: 'Ana' });
    for (const [tipo, col, id] of [['eliminar_oportunidad', 'tech_leap_oportunidades', 'o1'], ['eliminar_vacante', 'tech_leap_vacantes', 'va1'], ['eliminar_vinculacion', 'tech_leap_vinculaciones', 'vi1']]) {
      await eliminar(tipo, id, LIDER);
      assert.equal(env.leer(col, id), undefined);
    }
  });

  test('oportunidad, vacante y vinculación: su documento de valores se borra en el MISMO lote que el principal', async () => {
    for (const [tipo, principal, valores, id] of [
      ['eliminar_oportunidad', 'tech_leap_oportunidades', 'tech_leap_oportunidades_valores', 'o1'],
      ['eliminar_vacante', 'tech_leap_vacantes', 'tech_leap_vacantes_salario', 'va1'],
      ['eliminar_vinculacion', 'tech_leap_vinculaciones', 'tech_leap_vinculaciones_valores', 'vi1'],
    ]) {
      env.poner(principal, id, { nombre: 'Registro' });
      env.poner(valores, id, { valorEstimado: 1 });
      await eliminar(tipo, id, LIDER);
      assert.deepEqual(env.lotes.at(-1).slice().sort(), [`${principal}/${id}`, `${valores}/${id}`].sort(), tipo);
      assert.equal(env.leer(valores, id), undefined, `${tipo}: no puede quedar un valor huérfano`);
    }
  });

  test('eliminar candidato: el índice de cédulas solo se borra si todavía apunta a ese candidato', async () => {
    env.sembrarCandidato('c1', { nombreCompleto: 'Ana', documento: '555' });
    env.poner('tech_leap_candidatos_cedulas', '555', { candidatoId: 'otro' });
    await eliminar('eliminar_candidato', 'c1', LIDER);
    const lote = env.lotes.find((rutas) => rutas.includes('tech_leap_candidatos/c1'));
    assert.deepEqual(lote.slice().sort(), ['tech_leap_candidatos/c1', 'tech_leap_candidatos_datos/c1'].sort());
    assert.deepEqual(env.leer('tech_leap_candidatos_cedulas', '555'), { candidatoId: 'otro' }, 'la cédula es de otro candidato y no se toca');
  });

  test('eliminar candidato: si el documento queda vacío al normalizarlo, no hace ningún efecto (ni postulaciones ni Storage)', async () => {
    env.poner('tech_leap_candidatos', 'c1', { nombreCompleto: 'Ana' });
    env.poner('tech_leap_candidatos_datos', 'c1', { documento: ' \n ', hojaVidaUrl: 'https://firebasestorage.googleapis.com/v0/b/mi-bucket/o/cv%2Fana.pdf?alt=media' });
    env.poner('tech_leap_postulaciones', 'p1', { candidatoId: 'c1' });
    const r = await prepararAccion({ tipo: 'eliminar_candidato', id: 'c1' }, LIDER);
    assert.match(r.error, /Faltan sus datos personales/);
    assert.ok(env.leer('tech_leap_postulaciones', 'p1'), 'la postulación sigue');
    assert.equal(env.lotes.length, 0);
    assert.equal(env.archivosBorrados.length, 0, 'la hoja de vida sigue en Storage');
  });
});

describe('ejecutarAccion — oportunidad', () => {
  const accion = (extra) => ({ tipo: 'cambiar_etapa_oportunidad', id: 'o1', anterior: 'Identificada', nuevo: 'En gestión', motivo: 'Avanzó', ...extra });

  test('cambia la etapa, deja historial y crea las tareas automáticas de la nueva etapa', async () => {
    env.poner('tech_leap_oportunidades', 'o1', { nombre: 'Op', empresaNombre: 'Acme', etapa: 'Identificada', responsable: 'resp@campuslands.test' });
    await ejecutarAccion(accion(), COMERCIAL, COMERCIAL.email);

    assert.equal(env.leer('tech_leap_oportunidades', 'o1').etapa, 'En gestión');
    const [h] = env.todos('tech_leap_historial');
    assert.deepEqual({ a: h.accion, ant: h.valorAnterior, nue: h.valorNuevo, resp: h.responsable, motivo: h.motivo }, { a: 'Cambio de etapa', ant: 'Identificada', nue: 'En gestión', resp: COMERCIAL.email, motivo: 'Avanzó' });
    const tareas = env.todos('tech_leap_tareas');
    assert.equal(tareas.length, 2);
    assert.ok(tareas.every((t) => t.estado === 'Pendiente' && t.responsable === 'resp@campuslands.test' && t.entidadId === 'o1'));
    assert.match(tareas[0].fechaVencimiento, /^\d{4}-\d{2}-\d{2}$/);
  });

  test('Ganada y Perdida guardan la fecha de cierre; Perdida guarda el motivo; y notifican', async () => {
    env.poner('tech_leap_oportunidades', 'o1', {
      nombre: 'Op', empresaNombre: 'Acme', etapa: 'En negociación', modalidad: 'Staffing', contactoNombre: 'L', contactoEmail: 'l@a.co',
    });
    env.poner('tech_leap_oportunidades_valores', 'o1', { valorEstimado: 10 });
    await ejecutarAccion(accion({ anterior: 'En negociación', nuevo: 'Ganada' }), COMERCIAL, COMERCIAL.email);
    let op = env.leer('tech_leap_oportunidades', 'o1');
    assert.ok(op.fechaCierreReal);
    assert.equal(env.todos('notificaciones').length, 1);
    assert.match(env.todos('notificaciones')[0].mensaje, /pasó a "Ganada"/);

    env.limpiarTodo();
    env.poner('tech_leap_oportunidades', 'o2', { nombre: 'Op2', empresaNombre: 'Acme', etapa: 'En gestión' });
    await ejecutarAccion(accion({ id: 'o2', anterior: 'En gestión', nuevo: 'Perdida', motivo: 'Eligieron a otro proveedor' }), COMERCIAL, COMERCIAL.email);
    op = env.leer('tech_leap_oportunidades', 'o2');
    assert.equal(op.motivoPerdida, 'Eligieron a otro proveedor');
    assert.ok(op.fechaCierreReal);
  });

  test('reactivar una oportunidad pausada notifica que se reactivó', async () => {
    env.poner('tech_leap_oportunidades', 'o1', { nombre: 'Op', empresaNombre: 'Acme', etapa: 'Pausada' });
    await ejecutarAccion(accion({ anterior: 'Pausada', nuevo: 'En gestión' }), COMERCIAL, COMERCIAL.email);
    assert.match(env.todos('notificaciones')[0].mensaje, /se reactivó/);
  });

  test('si la etapa cambió desde que se propuso, no ejecuta', async () => {
    env.poner('tech_leap_oportunidades', 'o1', { nombre: 'Op', etapa: 'Perfiles enviados' });
    await assert.rejects(() => ejecutarAccion(accion(), COMERCIAL, COMERCIAL.email), /cambió a "Perfiles enviados" desde que se propuso/);
    assert.equal(env.leer('tech_leap_oportunidades', 'o1').etapa, 'Perfiles enviados');
    assert.equal(env.todos('tech_leap_historial').length, 0);
  });

  test('sin permiso de escritura al confirmar, falla; y sin requisitos solo avanza una excepción de Líderes', async () => {
    env.poner('tech_leap_oportunidades', 'o1', { nombre: 'Op', empresaNombre: 'Acme', etapa: 'En negociación' });
    const ganada = accion({ anterior: 'En negociación', nuevo: 'Ganada' });
    await assert.rejects(() => ejecutarAccion(ganada, OPERATIVO, OPERATIVO.email), /no puede modificar las oportunidades/);
    // Comercial confirma una propuesta que NO era excepción y a la oportunidad le faltan requisitos.
    await assert.rejects(() => ejecutarAccion(ganada, COMERCIAL, COMERCIAL.email), /Faltan requisitos para avanzar/);
    // La propuesta era excepción y quien confirma es Líder: avanza y deja la excepción en el historial.
    await ejecutarAccion({ ...ganada, omitir: true }, LIDER, LIDER.email);
    assert.equal(env.leer('tech_leap_oportunidades', 'o1').etapa, 'Ganada');
    assert.match(env.todos('tech_leap_historial')[0].motivo, /^Excepción a requisitos \(/);
  });
});

describe('ejecutarAccion — vacante, postulación, vinculación y tarea', () => {
  test('vacante: cambia el estado y registra el historial', async () => {
    env.poner('tech_leap_vacantes', 'va1', { titulo: 'Dev', estado: 'Abierta' });
    await ejecutarAccion({ tipo: 'cambiar_estado_vacante', id: 'va1', anterior: 'Abierta', nuevo: 'Pausada', motivo: 'Cliente congeló' }, COMERCIAL, COMERCIAL.email);
    assert.equal(env.leer('tech_leap_vacantes', 'va1').estado, 'Pausada');
    assert.equal(env.todos('tech_leap_historial')[0].entidadTipo, 'Vacante');
  });

  test('vacante «Cubierta» sin candidato seleccionado no se ejecuta', async () => {
    env.poner('tech_leap_vacantes', 'va1', { titulo: 'Dev', estado: 'Abierta' });
    await assert.rejects(
      () => ejecutarAccion({ tipo: 'cambiar_estado_vacante', id: 'va1', anterior: 'Abierta', nuevo: 'Cubierta', motivo: 'Listo' }, COMERCIAL, COMERCIAL.email),
      /Faltan requisitos para avanzar/,
    );
  });

  test('postulación: antepone el evento al historial, guarda la entrevista y notifica la selección', async () => {
    env.poner('tech_leap_postulaciones', 'p1', {
      candidatoNombre: 'Ana', vacanteTitulo: 'Dev', empresaNombre: 'Acme', estado: 'En entrevista', historialEstados: [{ id: 'evt_0', estado: 'En entrevista' }],
    });
    await ejecutarAccion({ tipo: 'cambiar_estado_postulacion', id: 'p1', anterior: 'En entrevista', nuevo: 'Seleccionado', motivo: 'Gran entrevista' }, OPERATIVO, OPERATIVO.email);
    const p = env.leer('tech_leap_postulaciones', 'p1');
    assert.equal(p.estado, 'Seleccionado');
    assert.equal(p.historialEstados.length, 2);
    assert.equal(p.historialEstados[0].estado, 'Seleccionado');
    assert.equal(p.historialEstados[0].responsable, OPERATIVO.email);
    assert.match(env.todos('notificaciones')[0].mensaje, /Ana fue seleccionado para "Dev" \(Acme\)/);

    env.poner('tech_leap_postulaciones', 'p2', { candidatoNombre: 'Luis', vacanteTitulo: 'Dev', empresaNombre: 'Acme', estado: 'Validado' });
    await ejecutarAccion({ tipo: 'cambiar_estado_postulacion', id: 'p2', anterior: 'Validado', nuevo: 'En entrevista', motivo: 'Agendada', fecha: '2026-10-12', hora: '09:30' }, OPERATIVO, OPERATIVO.email);
    const p2 = env.leer('tech_leap_postulaciones', 'p2');
    assert.equal(p2.fechaEntrevista, '2026-10-12');
    assert.equal(p2.horaEntrevista, '09:30');
  });

  test('vinculación «Vinculado»: el valor acordado y la facturación se exigen desde su documento de valores', async () => {
    env.poner('tech_leap_vinculaciones', 'v1', { candidatoNombre: 'Ana', empresaNombre: 'Acme', modalidad: 'Staffing', estado: 'Listo para vinculación' });
    env.poner('tech_leap_documentos_formalizacion', 'd1', { entidadId: 'v1', estado: 'Firmado' });
    const accion = { tipo: 'cambiar_estado_vinculacion', id: 'v1', anterior: 'Listo para vinculación', nuevo: 'Vinculado', motivo: 'Contrato firmado' };
    await assert.rejects(() => ejecutarAccion(accion, COMERCIAL, COMERCIAL.email), /registrar el valor acordado/);
    env.poner('tech_leap_vinculaciones_valores', 'v1', { valorAcordado: 8500000, periodicidadFacturacion: 'Mensual', fechaInicioFacturacion: '2026-11-01' });
    await ejecutarAccion(accion, COMERCIAL, COMERCIAL.email);
    assert.equal(env.leer('tech_leap_vinculaciones', 'v1').estado, 'Vinculado');
  });

  test('vinculación: Finalizado notifica; otros estados no', async () => {
    env.poner('tech_leap_vinculaciones', 'v1', { candidatoNombre: 'Ana', empresaNombre: 'Acme', estado: 'En seguimiento' });
    await ejecutarAccion({ tipo: 'cambiar_estado_vinculacion', id: 'v1', anterior: 'En seguimiento', nuevo: 'En validación', motivo: 'Revisión' }, COMERCIAL, COMERCIAL.email);
    assert.equal(env.todos('notificaciones').length, 0);
    await ejecutarAccion({ tipo: 'cambiar_estado_vinculacion', id: 'v1', anterior: 'En validación', nuevo: 'Finalizado', motivo: 'Terminó el contrato' }, COMERCIAL, COMERCIAL.email);
    assert.equal(env.leer('tech_leap_vinculaciones', 'v1').estado, 'Finalizado');
    assert.match(env.todos('notificaciones')[0].mensaje, /Se finalizó la vinculación de Ana con Acme/);
  });

  test('tarea: Completada fija la fecha; volver a abrirla la borra', async () => {
    env.poner('tech_leap_tareas', 't1', { titulo: 'Llamar', estado: 'Pendiente' });
    await ejecutarAccion({ tipo: 'cambiar_estado_tarea', id: 't1', anterior: 'Pendiente', nuevo: 'Completada' }, SIN_FUNCION, SIN_FUNCION.email);
    assert.ok(env.leer('tech_leap_tareas', 't1').fechaCompletada);
    await ejecutarAccion({ tipo: 'cambiar_estado_tarea', id: 't1', anterior: 'Completada', nuevo: 'En progreso' }, SIN_FUNCION, SIN_FUNCION.email);
    assert.equal('fechaCompletada' in env.leer('tech_leap_tareas', 't1'), false);
  });

  test('tarea: se puede pausar y reanudar, y un estado que no existe se rechaza', async () => {
    env.poner('tech_leap_tareas', 't1', { titulo: 'Llamar', estado: 'En progreso' });
    const propuesta = await prepararAccion({ tipo: 'cambiar_estado_tarea', id: 't1', estado_nuevo: 'Pausada' }, SIN_FUNCION);
    assert.equal(propuesta.ok, true, propuesta.error);
    await ejecutarAccion({ tipo: 'cambiar_estado_tarea', id: 't1', anterior: 'En progreso', nuevo: 'Pausada' }, SIN_FUNCION, SIN_FUNCION.email);
    assert.equal(env.leer('tech_leap_tareas', 't1').estado, 'Pausada');
    await ejecutarAccion({ tipo: 'cambiar_estado_tarea', id: 't1', anterior: 'Pausada', nuevo: 'En progreso' }, SIN_FUNCION, SIN_FUNCION.email);
    assert.equal(env.leer('tech_leap_tareas', 't1').estado, 'En progreso');
    const invalida = await prepararAccion({ tipo: 'cambiar_estado_tarea', id: 't1', estado_nuevo: 'Suspendida' }, SIN_FUNCION);
    assert.match(invalida.error, /Estado inválido.*Pausada/);
  });

  test('tarea: crear y eliminar', async () => {
    await ejecutarAccion({ tipo: 'crear_tarea', titulo: 'Llamar', prioridad: 'Alta', responsable: 'ana@campuslands.test', fecha: '2026-10-12' }, SIN_FUNCION, 'quien@pide.co');
    const [t] = env.todos('tech_leap_tareas');
    assert.deepEqual({ titulo: t.titulo, prioridad: t.prioridad, estado: t.estado, creadoPor: t.creadoPor, fechaVencimiento: t.fechaVencimiento }, { titulo: 'Llamar', prioridad: 'Alta', estado: 'Pendiente', creadoPor: 'quien@pide.co', fechaVencimiento: '2026-10-12' });
    assert.equal('descripcion' in t, false);
    await eliminar('eliminar_tarea', t.id, SIN_FUNCION);
    assert.equal(env.todos('tech_leap_tareas').length, 0);
  });

  test('un tipo desconocido falla al ejecutar', async () => {
    await assert.rejects(() => ejecutarAccion({ tipo: 'formatear_todo', id: 'x' }, LIDER, LIDER.email), /Acción no soportada: formatear_todo/);
  });
});

describe('eliminación en masa de tareas vencidas', () => {
  const VENCIDA = '2020-01-15';
  const FUTURA = '2099-01-01';
  const LIDER_WA = { ...LIDER, canal: 'whatsapp' };

  const sembrar = () => {
    env.poner('tech_leap_tareas', 't1', { titulo: 'Vencida 1', estado: 'Pendiente', fechaVencimiento: '2020-03-01', responsable: 'ana@campuslands.test' });
    env.poner('tech_leap_tareas', 't2', { titulo: 'Vencida 2', estado: 'En progreso', fechaVencimiento: VENCIDA, responsable: 'luis@campuslands.test' });
    env.poner('tech_leap_tareas', 't3', { titulo: 'Completada vieja', estado: 'Completada', fechaVencimiento: VENCIDA, responsable: 'ana@campuslands.test' });
    env.poner('tech_leap_tareas', 't4', { titulo: 'Futura', estado: 'Pendiente', fechaVencimiento: FUTURA, responsable: 'ana@campuslands.test' });
    env.poner('tech_leap_tareas', 't5', { titulo: 'Sin fecha', estado: 'Pendiente', responsable: 'ana@campuslands.test' });
  };
  const proponer = (extra = {}, permisos = LIDER_WA) => prepararAccion({ tipo: 'eliminar_tareas_vencidas', ...extra }, permisos);

  test('la propuesta lista solo las vencidas y abiertas, de la más antigua a la más reciente, y no escribe nada', async () => {
    sembrar();
    const r = await proponer();
    assert.equal(r.ok, true);
    assert.deepEqual(r.accion.tareas.map((t) => t.id), ['t2', 't1']);
    assert.deepEqual([r.accion.masiva, r.accion.etapa, r.accion.peligrosa, r.accion.botonOk], [true, 1, true, 'Sí, continuar']);
    assert.match(r.accion.resumen, /Eliminar 2 tareas vencidas/);
    assert.equal(env.todos('tech_leap_tareas').length, 5, 'proponer no borra');
  });

  test('una tarea pausada no es vencida: no entra en la propuesta aunque su fecha ya pasó', async () => {
    sembrar();
    env.poner('tech_leap_tareas', 't6', { titulo: 'Pausada vieja', estado: 'Pausada', fechaVencimiento: VENCIDA, responsable: 'ana@campuslands.test' });
    const r = await proponer();
    assert.deepEqual(r.accion.tareas.map((t) => t.id), ['t2', 't1']);
  });

  test('el responsable limita la lista', async () => {
    sembrar();
    const r = await proponer({ responsable: 'ANA' });
    assert.deepEqual(r.accion.tareas.map((t) => t.id), ['t1']);
    assert.equal(r.accion.filtroResponsable, 'ana');
  });

  test('solo Líderes o acceso total, en cualquier canal', async () => {
    sembrar();
    for (const p of [COMERCIAL, OPERATIVO, SIN_FUNCION]) assert.match((await proponer({}, { ...p, canal: 'whatsapp' })).error, /solo la función Líderes/);
    for (const canal of ['web', 'whatsapp', undefined]) assert.equal((await proponer({}, { ...LIDER, canal })).ok, true, `un Líder puede por el canal ${canal}`);
    assert.equal((await proponer({}, { ...CEO, canal: 'web' })).ok, true);
  });

  test('sin tareas vencidas, o con más del máximo, no hay propuesta', async () => {
    assert.match((await proponer()).error, /No hay tareas vencidas/);
    for (let i = 0; i < 101; i += 1) env.poner('tech_leap_tareas', `m${i}`, { titulo: `T${i}`, estado: 'Pendiente', fechaVencimiento: VENCIDA, responsable: 'a@x.co' });
    assert.match((await proponer()).error, /Hay 101 tareas vencidas y el máximo por operación es 100/);
  });

  test('si la cantidad que dijo la persona no coincide, la propuesta se frena y el modelo debe preguntar', async () => {
    sembrar();
    assert.match((await proponer({ cantidad_esperada: 23 })).error, /esperaba 23 tareas pero hay 2/);
    assert.equal((await proponer({ cantidad_esperada: 2 })).ok, true);
  });

  test('la 1.ª confirmación NUNCA borra: ejecutar la etapa 1 falla y no toca nada', async () => {
    sembrar();
    const { accion } = await proponer();
    await assert.rejects(() => ejecutarAccion(accion, LIDER_WA, LIDER.email), /dos confirmaciones/);
    assert.equal(env.todos('tech_leap_tareas').length, 5);
    assert.equal(env.todos('tech_leap_chatbot_respaldos').length, 0);
  });

  test('la 2.ª etapa verifica de nuevo: las que ya no están vencidas se omiten y las nuevas vencidas NO se suman', async () => {
    sembrar();
    const { accion } = await proponer();
    env.poner('tech_leap_tareas', 't1', { titulo: 'Vencida 1', estado: 'Completada', fechaVencimiento: '2020-03-01', responsable: 'ana@campuslands.test' });
    env.poner('tech_leap_tareas', 't9', { titulo: 'Se venció después', estado: 'Pendiente', fechaVencimiento: VENCIDA, responsable: 'ana@campuslands.test' });
    const { accion: final } = await prepararConfirmacionFinal(accion, LIDER_WA);
    assert.deepEqual(final.tareas.map((t) => t.id), ['t2']);
    assert.equal(final.etapa, 2);
    assert.equal(final.botonOk, 'Sí, eliminar 1');
    assert.match(final.resumen, /ÚLTIMA CONFIRMACIÓN[\s\S]*DEFINITIVAMENTE 1 tarea vencida[\s\S]*se omitió[\s\S]*¿Eliminas estas 1\?/);
    assert.equal(env.todos('tech_leap_tareas').length, 6, 'pasar a la 2.ª etapa tampoco borra');
  });

  test('sin permiso al pasar a la 2.ª etapa o si ninguna sigue vencida, se frena', async () => {
    sembrar();
    const { accion } = await proponer();
    await assert.rejects(() => prepararConfirmacionFinal(accion, { ...COMERCIAL, canal: 'whatsapp' }), /solo la función Líderes/);
    await assert.rejects(() => prepararConfirmacionFinal({ ...accion, etapa: 2 }, LIDER_WA), /primera confirmación/);
    ['t1', 't2'].forEach((id) => env.poner('tech_leap_tareas', id, { titulo: id, estado: 'Completada', fechaVencimiento: VENCIDA, responsable: 'a@x.co' }));
    await assert.rejects(() => prepararConfirmacionFinal(accion, LIDER_WA), /no hay nada que eliminar/);
  });

  test('la ejecución (2.ª etapa) respalda y borra solo las que siguen vencidas; lo demás no se toca', async () => {
    sembrar();
    const { accion } = await proponer();
    const { accion: final } = await prepararConfirmacionFinal(accion, LIDER_WA);
    env.poner('tech_leap_tareas', 't2', { titulo: 'Vencida 2', estado: 'Completada', fechaVencimiento: VENCIDA, responsable: 'luis@campuslands.test' });
    const r = await ejecutarAccion(final, LIDER_WA, LIDER.email);
    assert.match(r.texto, /eliminé 1 tarea vencida\. Omití 1 tarea/);
    assert.deepEqual(env.todos('tech_leap_tareas').map((t) => t.id).sort(), ['t2', 't3', 't4', 't5']);
    const [respaldo] = env.todos('tech_leap_chatbot_respaldos');
    assert.equal(respaldo.actor, LIDER.email);
    assert.deepEqual(respaldo.tareas.map((t) => [t.id, t.titulo]), [['t1', 'Vencida 1']]);
  });

  test('si el respaldo no se puede guardar, no se borra nada', async () => {
    sembrar();
    const { accion } = await proponer();
    const { accion: final } = await prepararConfirmacionFinal(accion, LIDER_WA);
    env.fallos.escrituras.add('tech_leap_chatbot_respaldos');
    await assert.rejects(() => ejecutarAccion(final, LIDER_WA, LIDER.email), /Firestore no disponible/);
    assert.equal(env.todos('tech_leap_tareas').length, 5);
  });

  test('al ejecutar se vuelven a comprobar los permisos', async () => {
    sembrar();
    const { accion } = await proponer();
    const { accion: final } = await prepararConfirmacionFinal(accion, LIDER_WA);
    await assert.rejects(() => ejecutarAccion(final, { ...COMERCIAL, canal: 'whatsapp' }, COMERCIAL.email), /solo la función Líderes/);
    assert.equal(env.todos('tech_leap_tareas').length, 5);
  });
});

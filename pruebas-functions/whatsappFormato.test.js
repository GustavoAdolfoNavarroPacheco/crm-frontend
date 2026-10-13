// Formato y mensajes interactivos de WhatsApp (functions/whatsappFormato.js): conversión de Markdown, recorte del texto y
// la lista de candidatos, con los límites de la WhatsApp Cloud API.
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { LIMITES, recortar, aFormatoWhatsApp, fichaCandidatoWhatsApp, filasListaCandidatos, candidatosComoTexto, textoRespaldoLista, cuerpoListaCandidatos, listaCandidatosPaginada, listaTareasEliminacion } = require('../functions/whatsappFormato');

const candidato = (n, extra = {}) => ({
  id: `c${n}`,
  nombre: `Candidato con un nombre bastante largo número ${n}`,
  documento: `9000${n}`,
  postulaciones: [{ vacante: 'Soporte TI #33', empresa: 'Test Company', estado: 'Vinculado' }],
  ...extra,
});

describe('aFormatoWhatsApp', () => {
  test('la negrita Markdown pasa a la de WhatsApp (un solo asterisco)', () => {
    assert.equal(aFormatoWhatsApp('**Título** y **otro**'), '*Título* y *otro*');
  });

  test('los encabezados pasan a negrita y las viñetas, incluidas las anidadas, a «•»', () => {
    assert.equal(aFormatoWhatsApp('## Resumen\n- uno\n* dos\n  - anidado'), '*Resumen*\n• uno\n• dos\n  • anidado');
  });

  test('las tablas se convierten en líneas y se quita la fila separadora', () => {
    assert.equal(aFormatoWhatsApp('| Etapa | Total |\n|---|---|\n| Ganada | 3 |'), '• Etapa · Total\n• Ganada · 3');
  });

  test('no deja más de una línea en blanco seguida y no toca el texto sin Markdown', () => {
    assert.equal(aFormatoWhatsApp('a\n\n\n\nb'), 'a\n\nb');
    assert.equal(aFormatoWhatsApp('Hola, hay 3 candidatos.'), 'Hola, hay 3 candidatos.');
  });

  test('un «#» dentro del título no se toma como cierre de encabezado (C# se conserva)', () => {
    assert.equal(aFormatoWhatsApp('## Habilidades: C#'), '*Habilidades: C#*');
    assert.equal(aFormatoWhatsApp('## Lista ##'), '*Lista*');
  });

  test('la negrita dentro de un encabezado no deja doble asterisco', () => {
    assert.equal(aFormatoWhatsApp('## **Título**'), '*Título*');
  });

  test('lo que va dentro de un bloque de código no se transforma', () => {
    const codigo = '```\n# comentario\n- item\n```';
    assert.equal(aFormatoWhatsApp(codigo), codigo);
  });

  test('los identificadores como __init__ no se convierten en cursiva', () => {
    assert.equal(aFormatoWhatsApp('usar __init__ aquí'), 'usar __init__ aquí');
  });

  test('una tabla sin pipe final se convierte igual, y una celda con «\\|» no se parte', () => {
    assert.equal(aFormatoWhatsApp('| Etapa | Total\n|---|---\n| Ganada | 3'), '• Etapa · Total\n• Ganada · 3');
    assert.equal(aFormatoWhatsApp('| a \\| b | c |'), '• a | b · c');
  });

  test('una fila sin celdas se descarta, y una regla horizontal no deja texto', () => {
    assert.equal(aFormatoWhatsApp('||'), '');
    assert.equal(aFormatoWhatsApp('---'), '');
    assert.equal(aFormatoWhatsApp('   \n  '), '');
  });
});

describe('recortar', () => {
  test('un texto que cabe no cambia', () => {
    assert.equal(recortar('corto', 20), 'corto');
  });

  test('un texto largo queda dentro del límite, cortado en una palabra completa y con «…»', () => {
    assert.equal(recortar('uno dos tres cuatro cinco seis', 22), 'uno dos tres cuatro…');
    assert.ok(recortar('uno dos tres cuatro cinco seis', 22).length <= 22);
    assert.ok(recortar('x'.repeat(500), 24).length <= 24);
  });

  test('nunca deja un emoji partido por la mitad (un par sustituto suelto)', () => {
    const recortado = recortar('x'.repeat(9) + '😀' + 'yyy', 11);
    assert.doesNotMatch(recortado, /[\uD800-\uDBFF](?![\uDC00-\uDFFF])/);
    assert.ok(recortado.length <= 11);
  });
});

describe('fichaCandidatoWhatsApp', () => {
  test('muestra la ficha con emojis, el nombre en negrita y las postulaciones y vinculaciones', () => {
    const texto = fichaCandidatoWhatsApp({
      nombre: 'Gustavo Acosta (prueba)',
      documento: '910000032',
      correo: 'candidato032.prueba@example.com',
      telefono: '301 532 2698',
      experiencia: '3 años en desarrollo backend con Node.js',
      habilidadesTecnicas: 'Docker, MongoDB, REST, Express',
      disponibilidad: '45 días',
      registradoEl: '2026-05-21',
      observaciones: null,
      postulaciones: [{ vacante: 'Test · Soporte TI #33', empresa: 'Test Company', estado: 'Vinculado' }],
      vinculaciones: [{ empresa: 'Test Company', vacante: 'Test · Soporte TI #33', estado: 'Vinculado' }],
    }, { verDatosPersonales: true });
    assert.match(texto, /^👤 \*Gustavo Acosta \(prueba\)\*/);
    assert.match(texto, /🪪 Documento: 910000032/);
    assert.match(texto, /📌 \*Postulaciones\*\n• Test · Soporte TI #33 — Test Company: Vinculado/);
    assert.match(texto, /🤝 \*Vinculaciones\*\n• Test Company — Test · Soporte TI #33: Vinculado/);
  });

  test('los campos vacíos no aparecen y sin postulaciones o vinculaciones lo dice', () => {
    const texto = fichaCandidatoWhatsApp({ nombre: 'Ana', documento: '1', correo: null, postulaciones: [], vinculaciones: [] });
    assert.doesNotMatch(texto, /✉️/);
    assert.match(texto, /Sin postulaciones/);
    assert.match(texto, /Sin vinculaciones/);
  });

  test('sin verDatosPersonales no muestra documento, correo, teléfono ni observaciones; con permiso sí', () => {
    const candidato = {
      nombre: 'Ana Ruiz', documento: '1020304050', correo: 'ana@x.co', telefono: '3001234567', observaciones: 'Muy buena en pruebas',
      experiencia: '2 años en soporte', postulaciones: [], vinculaciones: [],
    };
    const sinPermiso = fichaCandidatoWhatsApp(candidato);
    assert.doesNotMatch(sinPermiso, /1020304050|ana@x\.co|3001234567|Muy buena|Documento|Correo|Teléfono|Observaciones/);
    assert.match(sinPermiso, /👤 \*Ana Ruiz\*\n🧠 Experiencia: 2 años en soporte/);
    const conPermiso = fichaCandidatoWhatsApp(candidato, { verDatosPersonales: true });
    assert.match(conPermiso, /🪪 Documento: 1020304050/);
    assert.match(conPermiso, /✉️ Correo: ana@x\.co/);
    assert.match(conPermiso, /📱 Teléfono: 3001234567/);
    assert.match(conPermiso, /📝 Observaciones: Muy buena en pruebas/);
  });

  test('nunca supera el límite de texto de WhatsApp', () => {
    const texto = fichaCandidatoWhatsApp({ nombre: 'Ana', observaciones: 'x'.repeat(10000), postulaciones: [] }, { verDatosPersonales: true });
    assert.ok(texto.length <= LIMITES.TEXTO);
  });

  test('unas observaciones muy largas no desplazan las postulaciones ni las vinculaciones', () => {
    const texto = fichaCandidatoWhatsApp({
      nombre: 'Ana',
      observaciones: 'lorem ipsum '.repeat(400),
      postulaciones: [{ vacante: 'Soporte TI', empresa: 'Acme', estado: 'Entrevista' }],
      vinculaciones: [{ empresa: 'Acme', vacante: 'Soporte TI', estado: 'Vinculado' }],
    }, { verDatosPersonales: true });
    assert.match(texto, /📌 \*Postulaciones\*\n• Soporte TI — Acme: Entrevista/);
    assert.match(texto, /🤝 \*Vinculaciones\*\n• Acme — Soporte TI: Vinculado/);
    assert.ok(texto.indexOf('Observaciones') > texto.indexOf('Vinculaciones'), 'las observaciones van al final');
  });

  test('un dato que falta no aparece como «undefined»', () => {
    const texto = fichaCandidatoWhatsApp({ nombre: 'Ana', postulaciones: [{ estado: 'Vinculado' }], vinculaciones: [{}] });
    assert.match(texto, /• Vacante sin nombre — empresa sin nombre: Vinculado/);
    assert.match(texto, /• empresa sin nombre — vacante sin nombre: sin estado/);
    assert.doesNotMatch(texto, /undefined/);
  });

  test('los campos de texto libre no pueden imitar el formato ni añadir líneas a la ficha', () => {
    const texto = fichaCandidatoWhatsApp({ nombre: 'Ana*\n*Vinculaciones*', experiencia: 'x\n📌 *Postulaciones*', postulaciones: [] });
    assert.match(texto, /^👤 \*Ana Vinculaciones\*/);
    assert.match(texto, /🧠 Experiencia: x 📌 Postulaciones/);
  });
});

describe('filasListaCandidatos y listaCandidatosWhatsApp', () => {
  test('cada fila lleva el id «cand:<id>» y su título y descripción dentro de los límites de Meta', () => {
    const filas = filasListaCandidatos([candidato(1)]);
    assert.equal(filas[0].id, 'cand:c1');
    assert.ok(filas[0].title.length <= LIMITES.LISTA_FILA_TITULO);
    assert.ok(filas[0].description.length <= LIMITES.LISTA_FILA_DESCRIPCION);
    assert.equal(filas[0].description, 'Soporte TI #33 · Vinculado');
    assert.doesNotMatch(filas[0].description, /90001/, 'la lista no muestra la cédula');
  });

  test('una fila sin vacante o sin estado no muestra «undefined»', () => {
    const filas = filasListaCandidatos([{ id: 'a1', nombre: 'Ana', postulaciones: [{ empresa: 'X' }] }]);
    assert.equal(filas[0].description, 'Vacante sin nombre · sin estado');
  });

  test('el texto de respaldo lista los mismos candidatos, sin cédulas, y dice cuántos hay en total', () => {
    const texto = candidatosComoTexto({ candidatos: [candidato(1), candidato(2)], total: 5 });
    assert.match(texto, /^• Candidato con un nombre bastante largo número 1 — Soporte TI #33/m);
    assert.doesNotMatch(texto, /90001|90002/);
    assert.match(texto, /\(mostrando 1 a 2 de 5\)$/);
  });

  test('el respaldo de una página pedida empieza por sus candidatos, no por el primero de la lista', () => {
    const candidatos = Array.from({ length: 20 }, (_, i) => candidato(i + 1));
    const texto = textoRespaldoLista({ respuesta: 'Encontré 20.', candidatos, total: 20, pagina: 2 });
    assert.match(texto, /^Encontré 20\.\n\n• Candidato con un nombre bastante largo número 9 /);
    assert.doesNotMatch(texto, /número 1 —/);
    assert.match(texto, /\(mostrando 9 a 20 de 20\)$/);
  });

  test('una página tiene como máximo 10 filas: 8 candidatos y la fila para ver más; el pie dice la página y cuántos hay', () => {
    const candidatos = Array.from({ length: 20 }, (_, i) => candidato(i + 1));
    const lista = listaCandidatosPaginada({ cuerpo: 'Encontré 20.', candidatos, total: 20, pagina: 1, token: 'a'.repeat(16) });
    const filas = lista.action.sections[0].rows;
    assert.ok(filas.length <= LIMITES.LISTA_FILAS);
    assert.equal(filas.filter((f) => f.id.startsWith('cand:')).length, 8);
    assert.equal(filas.at(-1).title, 'Ver más candidatos');
    assert.equal(filas.at(-1).id, `pag:${'a'.repeat(16)}:2`);
    assert.equal(lista.footer.text, 'Página 1 de 3 · 20 candidatos');
    assert.equal(lista.action.button, 'Ver candidatos');
    assert.equal(lista.action.sections[0].title, 'Candidatos');
  });

  test('una página intermedia tiene las dos filas de navegación; la última solo la de volver', () => {
    const candidatos = Array.from({ length: 20 }, (_, i) => candidato(i + 1));
    const token = 'b'.repeat(16);
    const media = listaCandidatosPaginada({ cuerpo: 'x', candidatos, total: 20, pagina: 2, token }).action.sections[0].rows;
    assert.equal(media.filter((f) => f.id.startsWith('cand:')).length, 8);
    assert.deepEqual(media.slice(-2).map((f) => f.id), [`pag:${token}:3`, `pag:${token}:1`]);
    const ultima = listaCandidatosPaginada({ cuerpo: 'x', candidatos, total: 20, pagina: 3, token });
    const filasUltima = ultima.action.sections[0].rows;
    assert.equal(filasUltima.filter((f) => f.id.startsWith('cand:')).length, 4);
    assert.deepEqual(filasUltima.slice(-1).map((f) => f.title), ['Candidatos anteriores']);
    assert.equal(ultima.footer.text, 'Página 3 de 3 · 20 candidatos');
  });

  test('si hay más candidatos que los que caben en la lista, el pie lo dice', () => {
    const candidatos = Array.from({ length: 80 }, (_, i) => candidato(i + 1));
    const lista = listaCandidatosPaginada({ cuerpo: 'x', candidatos, total: 136, pagina: 1, token: 'c'.repeat(16) });
    assert.equal(lista.footer.text, 'Página 1 de 10 · 80 de 136 candidatos');
  });

  test('sin texto el cuerpo lleva una instrucción, y una página fuera de rango muestra la última', () => {
    const candidatos = [candidato(1), candidato(2)];
    assert.equal(listaCandidatosPaginada({ cuerpo: '   ', candidatos, total: 2, pagina: 1, token: 'd'.repeat(16) }).body.text, 'Elige un candidato para ver su ficha:');
    const fuera = listaCandidatosPaginada({ cuerpo: 'x', candidatos, total: 2, pagina: 9, token: 'd'.repeat(16) });
    assert.equal(fuera.footer.text, 'Página 1 de 1 · 2 candidatos');
  });

  test('el cuerpo de la lista no nombra a ningún candidato: dice cuántos hay y a dónde mirar', () => {
    assert.equal(cuerpoListaCandidatos(14), 'Encontré 14 candidatos. Elige uno para ver su ficha.');
  });

  test('el texto de respaldo con muchos candidatos cabe en su presupuesto y dice cuántos quedaron fuera', () => {
    const candidatos = Array.from({ length: 200 }, (_, i) => candidato(i + 1));
    const texto = candidatosComoTexto({ candidatos, total: 200 }, 500);
    assert.ok(texto.length <= 530);
    assert.match(texto, /\(mostrando 1 a \d+ de 200\)$/);
  });

  test('el cuerpo respeta el límite de la lista (4096)', () => {
    const lista = listaCandidatosPaginada({ cuerpo: 'x'.repeat(3000), candidatos: [candidato(1), candidato(2)], total: 2, pagina: 1, token: 'e'.repeat(16) });
    assert.equal(lista.body.text.length, 3000);
    const largo = listaCandidatosPaginada({ cuerpo: 'x'.repeat(9000), candidatos: [candidato(1), candidato(2)], total: 2, pagina: 1, token: 'e'.repeat(16) });
    assert.ok(largo.body.text.length <= LIMITES.LISTA_CUERPO);
  });

  test('se omiten los candidatos sin id o con un id demasiado largo para el id de fila', () => {
    assert.deepEqual(filasListaCandidatos([{ nombre: 'Sin id' }, { id: 'x'.repeat(250), nombre: 'Id largo' }]), []);
  });
});

describe('listaTareasEliminacion', () => {
  const tarea = (n) => ({ id: `t${n}`, titulo: `Tarea número ${n} con un título bastante largo para ocupar espacio en el mensaje`, vence: '2020-09-25', responsable: 'responsable.largo@campuslands.test' });

  test('una lista corta cabe en un solo mensaje, numerada y con fecha y responsable', () => {
    const partes = listaTareasEliminacion([tarea(1), tarea(2)]);
    assert.equal(partes.length, 1);
    assert.match(partes[0], /Tareas vencidas que se eliminarían \(2\)/);
    assert.match(partes[0], /1\. Tarea número 1 .* — vence 25\/09\/2020 — responsable\.largo@campuslands\.test/);
    assert.match(partes[0], /2\. Tarea número 2/);
  });

  test('con 100 tareas la lista se parte en varios mensajes que caben en WhatsApp, sin perder ni repetir ninguna', () => {
    const tareas = Array.from({ length: 100 }, (_, i) => tarea(i + 1));
    const partes = listaTareasEliminacion(tareas);
    assert.ok(partes.length > 1);
    partes.forEach((p) => assert.ok(p.length <= LIMITES.TEXTO, `un mensaje de ${p.length} caracteres supera el límite`));
    const texto = partes.join('\n');
    for (let i = 1; i <= 100; i += 1) assert.equal(texto.split(`\n${i}. Tarea número ${i} `).length - 1, 1, `la tarea ${i} aparece una vez`);
  });

  test('el título y el responsable no pueden alterar el formato (saltos de línea ni asteriscos)', () => {
    const [parte] = listaTareasEliminacion([{ id: 't', titulo: '*Urgente*\n2. Otra tarea falsa', vence: '2020-01-01', responsable: 'a@x.co\nb@x.co' }]);
    assert.equal(parte.split('\n').length, 2);
    assert.doesNotMatch(parte.split('\n')[1], /\*/);
  });
});

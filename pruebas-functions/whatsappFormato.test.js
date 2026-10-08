// Formato y mensajes interactivos de WhatsApp (functions/whatsappFormato.js): conversión de Markdown, recorte del texto y
// la lista de candidatos, con los límites de la WhatsApp Cloud API.
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { LIMITES, recortar, aFormatoWhatsApp, fichaCandidatoWhatsApp, filasListaCandidatos, candidatosComoTexto, listaCandidatosWhatsApp } = require('../functions/whatsappFormato');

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
    });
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

  test('nunca supera el límite de texto de WhatsApp', () => {
    const texto = fichaCandidatoWhatsApp({ nombre: 'Ana', observaciones: 'x'.repeat(10000), postulaciones: [] });
    assert.ok(texto.length <= LIMITES.TEXTO);
  });

  test('unas observaciones muy largas no desplazan las postulaciones ni las vinculaciones', () => {
    const texto = fichaCandidatoWhatsApp({
      nombre: 'Ana',
      observaciones: 'lorem ipsum '.repeat(400),
      postulaciones: [{ vacante: 'Soporte TI', empresa: 'Acme', estado: 'Entrevista' }],
      vinculaciones: [{ empresa: 'Acme', vacante: 'Soporte TI', estado: 'Vinculado' }],
    });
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
    assert.match(texto, /\(mostrando 2 de 5\)$/);
  });

  test('una lista no pasa de 10 filas y el pie dice cuántas se muestran de cuántas', () => {
    const lista = listaCandidatosWhatsApp({ cuerpo: 'Encontré 40.', candidatos: Array.from({ length: 12 }, (_, i) => candidato(i + 1)), total: 40 });
    assert.equal(lista.action.sections[0].rows.length, LIMITES.LISTA_FILAS);
    assert.equal(lista.footer.text, 'Mostrando 10 de 40');
    assert.equal(lista.action.button, 'Ver candidatos');
    assert.equal(lista.action.sections[0].title, 'Candidatos');
  });

  test('sin más resultados que los mostrados no hay pie, y el cuerpo respeta el límite de la lista (4096)', () => {
    const lista = listaCandidatosWhatsApp({ cuerpo: 'x'.repeat(3000), candidatos: [candidato(1), candidato(2)], total: 2 });
    assert.equal(lista.footer, undefined);
    assert.equal(lista.body.text.length, 3000);
    const largo = listaCandidatosWhatsApp({ cuerpo: 'x'.repeat(9000), candidatos: [candidato(1), candidato(2)], total: 2 });
    assert.ok(largo.body.text.length <= LIMITES.LISTA_CUERPO);
  });

  test('sin texto de respuesta el cuerpo lleva una instrucción por defecto', () => {
    const lista = listaCandidatosWhatsApp({ cuerpo: '   ', candidatos: [candidato(1), candidato(2)], total: 2 });
    assert.equal(lista.body.text, 'Elige un candidato para ver su ficha:');
  });

  test('se omiten los candidatos sin id o con un id demasiado largo para el id de fila', () => {
    assert.deepEqual(filasListaCandidatos([{ nombre: 'Sin id' }, { id: 'x'.repeat(250), nombre: 'Id largo' }]), []);
  });
});

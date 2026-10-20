// Definiciones de las herramientas de escritura para el modelo (crear_registro, editar_registro, eliminar_registro). Se generan a partir
// de las entidades registradas, así el modelo ve exactamente los nombres de campo y las opciones que validará el servidor.

const { herramienta, textoParam } = require('../comun');
const { entidadesDe } = require('./motor');

const CAMPO_TEXTO = (campo) => `${campo.etiqueta || campo.nombre}${campo.obligatorio ? ' (obligatorio)' : ''}: ${descripcionTipo(campo)}`;

function descripcionTipo(campo) {
  if (campo.tipo === 'enum') return `uno de ${campo.valores.join(', ')}`;
  if (campo.tipo === 'referencia') return 'nombre, NIT o id del registro, tal como lo dio la persona o la búsqueda';
  if (campo.tipo === 'fecha') return 'fecha YYYY-MM-DD';
  if (campo.tipo === 'monto') return 'número en pesos, sin texto';
  if (campo.tipo === 'correo') return 'correo';
  if (campo.tipo === 'telefono') return 'teléfono, solo dígitos';
  if (campo.tipo === 'entero') return 'número entero';
  if (campo.tipo === 'booleano') return 'sí o no';
  return 'texto';
}

/** Lista de entidades con sus campos, para la descripción de la herramienta. Los campos sensibles no se mencionan. */
function catalogo(entidades) {
  return entidades.map((e) => {
    const campos = Object.entries(e.campos).map(([clave, def]) => CAMPO_TEXTO({ ...def, nombre: clave })).join('; ');
    return `${e.id} (${e.etiqueta}): ${campos}`;
  }).join('\n');
}

/**
 * Herramientas de escritura de un área. Devuelve [] si el área no tiene ninguna entidad escribible.
 * Ninguna de ellas escribe: proponen, y la persona confirma con botones.
 */
function herramientasDeEscritura(area) {
  const crear = entidadesDe(area, 'crear');
  const editar = entidadesDe(area, 'editar').filter((e) => e.editables.length > 0);
  const eliminar = entidadesDe(area, 'eliminar');
  const lista = [];

  if (crear.length) {
    lista.push(herramienta(
      'crear_registro',
      'Propone CREAR un registro. NO lo crea: la persona lo confirma con un botón. Úsala solo cuando la persona pide crear algo y ya diste todos los campos obligatorios. Si falta alguno, pregúntalo antes. Si el sistema responde con un error (un campo inválido o un registro que ya existe), díselo a la persona con sus palabras y pide el dato corregido. Campos por entidad:\n' + catalogo(crear),
      {
        entidad: { type: 'string', enum: crear.map((e) => e.id), description: 'Tipo de registro a crear.' },
        datos: textoParam('Objeto JSON con los campos del registro, con los nombres de la lista de campos (p. ej. {"nombre": "Proyecto X", "valor": "4500000"}).'),
      },
      ['entidad', 'datos'],
    ));
  }

  if (editar.length) {
    lista.push(herramienta(
      'editar_registro',
      'Propone EDITAR un registro en tres pasos, cada uno con su confirmación. (1) Sin campo ni valor: identifica el registro y pide confirmar que es ese (úsala primero, con el id de la búsqueda). (2) Cuando la persona confirmó el registro y dice qué campo cambiar y a qué valor: llámala con campo y valor; el sistema valida el valor (los enum solo aceptan sus opciones exactas) y propone el cambio con una última confirmación. Nunca cambies un campo sin que el registro ya esté confirmado. Editables por entidad:\n' + catalogo(editar.map((e) => ({ ...e, campos: Object.fromEntries(e.editables.map((c) => [c, e.campos[c]])) }))),
      {
        entidad: { type: 'string', enum: editar.map((e) => e.id), description: 'Tipo de registro a editar.' },
        id: textoParam('Id del registro, tal como lo devolvió la búsqueda.'),
        campo: textoParam('Solo en el paso 2: el campo a cambiar, con su nombre de la lista.'),
        valor: textoParam('Solo en el paso 2: el valor nuevo, tal como lo dio la persona.'),
      },
      ['entidad', 'id'],
    ));
  }

  if (eliminar.length) {
    lista.push(herramienta(
      'eliminar_registro',
      'Propone ELIMINAR un registro. Es irreversible: NO lo elimina. La persona debe confirmar DOS veces con botones; la segunda advierte que no hay vuelta atrás. Antes de llamarla, identifica el registro con la búsqueda y confirma con la persona cuál es.',
      {
        entidad: { type: 'string', enum: eliminar.map((e) => e.id), description: 'Tipo de registro a eliminar.' },
        id: textoParam('Id del registro, tal como lo devolvió la búsqueda.'),
      },
      ['entidad', 'id'],
    ));
  }

  return lista;
}

module.exports = { herramientasDeEscritura, catalogo };

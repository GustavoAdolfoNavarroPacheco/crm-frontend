// Lo que Orbit NO hace desde el chat, con la pantalla donde la persona lo hace a mano. Si pide algo de esta lista, Orbit lo dice con
// claridad y le da el enlace: nunca lo intenta por otra vía ni la deja sin salida.

/** Dirección del CRM en Firebase Hosting (sitio `fullservices-crm`, ver firebase.json). */
const URL_CRM = 'https://fullservices-crm.web.app';

const MANUAL = [
  { area: 'fullservice', entidad: 'empresa', operacion: 'editar', que: 'editar una empresa', ruta: '/empresas' },
  { area: 'fullservice', entidad: 'cliente', operacion: 'crear', que: 'crear clientes', ruta: '/clientes' },
  { area: 'fullservice', entidad: 'cliente', operacion: 'editar', que: 'editar clientes', ruta: '/clientes' },
  { area: 'fullservice', entidad: 'factura', operacion: 'editar', que: 'cambiar el monto, la cantidad o los precios de una factura', ruta: '/fullservice/facturacion' },
  { area: 'fullservice', entidad: 'proyecto', operacion: 'editar', que: 'cambiar la etapa o la fase de un proyecto', ruta: '/fullservice/proyectos' },
  { area: 'ia-academy', entidad: 'estudiante', operacion: 'crear', que: 'registrar un estudiante', ruta: '/ia-academy/estudiantes/nuevo' },
  { area: 'ia-academy', que: 'registrar o cambiar pagos de estudiantes', ruta: '/ia-academy/estudiantes' },
  { area: 'tech-leap', entidad: 'oportunidad', operacion: 'crear', que: 'crear una oportunidad', ruta: '/tech-leap/oportunidades' },
  { area: 'tech-leap', entidad: 'candidato', operacion: 'crear', que: 'registrar un candidato', ruta: '/tech-leap/candidatos' },
  { area: 'tech-leap', entidad: 'vinculacion', operacion: 'editar', que: 'cambiar una vinculación o su salario', ruta: '/tech-leap/vinculaciones' },
];

const enlace = (ruta) => `${URL_CRM}${ruta}`;

/** Frase para una operación que el chat no hace, o null si no hay una pantalla para ella. */
function mensajeManual(area, entidad, operacion) {
  const entrada = MANUAL.find((m) => m.area === area && m.entidad === entidad && m.operacion === operacion);
  return entrada ? `Eso lo puedes hacer tú mismo, directamente en la pantalla: ${enlace(entrada.ruta)}` : null;
}

/** Líneas del prompt de un área: lo que no se puede hacer desde el chat y el enlace para hacerlo a mano. Vacío si no hay ninguna. */
function lineasManual(area) {
  const entradas = MANUAL.filter((m) => m.area === area);
  if (!entradas.length) return '';
  const lista = entradas.map((m) => `- No puedes ${m.que}. Enlace: ${enlace(m.ruta)}`).join('\n');
  return `\nNO PUEDES hacer desde el chat estas cosas. Si la persona lo pide, dile con claridad que desde aquí no se puede y dale el enlace para que lo haga manualmente:\n${lista}`;
}

module.exports = { URL_CRM, MANUAL, mensajeManual, lineasManual };

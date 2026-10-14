// Área FullService del asistente: proyectos, facturación, recaudos y el catálogo de empresas. SOLO lectura.
// Las colecciones de esta lista son las únicas que sus herramientas pueden leer (ver crearLector en comun.js).

const {
  contiene, comoFechaISO, contarPor, limitar, suma, formatearMonto, herramienta, textoParam, HERRAMIENTA_NO_REQUIERE_DATOS,
} = require('../comun');

const ID = 'fullservice';
const COLECCIONES = ['proyectos', 'facturas', 'recaudos', 'empresas'];

const HERRAMIENTAS = [
  HERRAMIENTA_NO_REQUIERE_DATOS,
  herramienta(
    'resumen_general',
    'Devuelve las cifras EXACTAS de toda el área (no una muestra): proyectos (total, por estado y por etapa), facturas (total y valor facturado) y recaudos (total y valor recaudado). Úsala para "¿cómo vamos?", cuántos hay o totales generales.',
  ),
  herramienta(
    'buscar_proyectos',
    'Busca proyectos por nombre, empresa, estado o comercial. Sin filtros devuelve todos.',
    {
      texto: textoParam('Parte del nombre o la descripción del proyecto.'),
      empresa: textoParam('Parte del nombre de la empresa del proyecto.'),
      estado: textoParam('Estado del proyecto (p. ej. activo, pausado, cerrado, cancelado).'),
      comercial: textoParam('Parte del nombre del comercial responsable.'),
    },
  ),
  herramienta(
    'buscar_facturas',
    'Busca facturas por empresa, número, comercial, línea o rango de fechas. Devuelve también la suma del valor de TODAS las facturas encontradas.',
    {
      empresa: textoParam('Parte del nombre de la empresa.'),
      numero_factura: textoParam('Número de factura (o parte de él).'),
      comercial: textoParam('Parte del nombre del comercial.'),
      linea: textoParam('Línea de negocio.'),
      desde: textoParam('Fecha mínima, formato YYYY-MM-DD.'),
      hasta: textoParam('Fecha máxima, formato YYYY-MM-DD.'),
    },
  ),
  herramienta(
    'buscar_recaudos',
    'Busca recaudos (pagos recibidos) por empresa, número de factura o rango de fechas. Devuelve también la suma de TODOS los recaudos encontrados.',
    {
      empresa: textoParam('Parte del nombre de la empresa.'),
      numero_factura: textoParam('Número de la factura a la que corresponde el recaudo.'),
      desde: textoParam('Fecha mínima, formato YYYY-MM-DD.'),
      hasta: textoParam('Fecha máxima, formato YYYY-MM-DD.'),
    },
  ),
  herramienta(
    'buscar_empresas',
    'Busca empresas del catálogo por nombre, razón social, NIT o sector.',
    { texto: textoParam('Parte del nombre, razón social, NIT o sector.') },
  ),
];

const enRango = (fechaISO, desde, hasta) => {
  if (!desde && !hasta) return true;
  if (!fechaISO) return false;
  return (!desde || fechaISO >= desde) && (!hasta || fechaISO <= hasta);
};

async function resumenGeneral(leer) {
  const [proyectos, facturas, recaudos] = await Promise.all([leer('proyectos'), leer('facturas'), leer('recaudos')]);
  const facturado = suma(facturas, (f) => f.valorTotal);
  const recaudado = suma(recaudos, (r) => r.valor);
  return {
    proyectos_total: proyectos.length,
    ...Object.fromEntries(Object.entries(contarPor(proyectos, { estado: (p) => p.estado, etapa: (p) => p.etapaActual })).map(([k, v]) => [`proyectos_por_${k}`, v])),
    facturas_total: facturas.length,
    valor_total_facturado: formatearMonto(facturado),
    recaudos_total: recaudos.length,
    valor_total_recaudado: formatearMonto(recaudado),
    diferencia_facturado_menos_recaudado: formatearMonto(facturado - recaudado),
    nota: 'La diferencia es solo facturado menos recaudado en total; el saldo por cliente o por factura se consulta con buscar_facturas y buscar_recaudos.',
  };
}

async function buscarProyectos({ texto, empresa, estado, comercial }, leer) {
  const [proyectos, empresas] = await Promise.all([leer('proyectos'), empresa ? leer('empresas') : Promise.resolve([])]);
  const nombreEmpresa = new Map(empresas.map((e) => [e.id, e.nombre]));
  const lista = proyectos
    .map((p) => ({ ...p, _empresa: p.empresaNombre || nombreEmpresa.get(p.empresaId) || null }))
    .filter((p) => (!texto || contiene(p.nombre, texto) || contiene(p.descripcion, texto))
      && (!empresa || contiene(p._empresa, empresa))
      && (!estado || contiene(p.estado, estado))
      && (!comercial || contiene(p.comercial, comercial)))
    .map((p) => ({
      nombre: p.nombre,
      empresa: p._empresa,
      estado: p.estado,
      etapa: p.etapaActual,
      fase: p.faseActual,
      comercial: p.comercial,
      linea: p.linea,
      valorAproximado: formatearMonto(p.valorAproximado),
      valorFinal: formatearMonto(p.valorFinal),
      fechaInicio: comoFechaISO(p.fechaInicio),
    }));
  return limitar(lista, { estado: (p) => p.estado, etapa: (p) => p.etapa });
}

async function buscarFacturas({ empresa, numero_factura: numero, comercial, linea, desde, hasta }, leer) {
  const crudas = (await leer('facturas'))
    .filter((f) => (!empresa || contiene(f.empresaNombre, empresa))
      && (!numero || contiene(f.numeroFactura, numero))
      && (!comercial || contiene(f.comercial, comercial))
      && (!linea || contiene(f.linea, linea))
      && enRango(comoFechaISO(f.fecha), desde, hasta))
    .sort((a, b) => (comoFechaISO(b.fecha) || '').localeCompare(comoFechaISO(a.fecha) || ''));
  const lista = crudas.map((f) => ({
    numeroFactura: f.numeroFactura,
    fecha: comoFechaISO(f.fecha),
    empresa: f.empresaNombre,
    comercial: f.comercial,
    linea: f.linea,
    descripcion: f.descripcion,
    valorTotal: formatearMonto(f.valorTotal),
  }));
  return limitar(lista, { linea: (f) => f.linea, comercial: (f) => f.comercial }, { suma_valor_total_de_todos_los_resultados: formatearMonto(suma(crudas, (f) => f.valorTotal)) });
}

async function buscarRecaudos({ empresa, numero_factura: numero, desde, hasta }, leer) {
  const crudos = (await leer('recaudos'))
    .filter((r) => (!empresa || contiene(r.empresaNombre, empresa))
      && (!numero || contiene(r.numeroFactura, numero))
      && enRango(comoFechaISO(r.fecha), desde, hasta))
    .sort((a, b) => (comoFechaISO(b.fecha) || '').localeCompare(comoFechaISO(a.fecha) || ''));
  const lista = crudos.map((r) => ({
    numeroRecaudo: r.numeroRecaudo,
    numeroFactura: r.numeroFactura,
    fecha: comoFechaISO(r.fecha),
    empresa: r.empresaNombre,
    valor: formatearMonto(r.valor),
    metodoPago: r.metodoPago || null,
  }));
  return limitar(lista, null, { suma_valor_de_todos_los_resultados: formatearMonto(suma(crudos, (r) => r.valor)) });
}

async function buscarEmpresas({ texto }, leer) {
  const lista = (await leer('empresas'))
    .filter((e) => !texto || contiene(e.nombre, texto) || contiene(e.razonSocial, texto) || contiene(e.nit, texto) || contiene(e.sector, texto))
    .map((e) => ({ nombre: e.nombre, razonSocial: e.razonSocial, nit: e.nit, sector: e.sector, ciudad: e.ciudad, pais: e.pais }));
  return limitar(lista, { sector: (e) => e.sector });
}

/** `contexto` no se usa aquí: FullService no tiene alcances distintos dentro del área. */
async function ejecutar(nombre, args, _contexto, leer) {
  switch (nombre) {
    case 'no_requiere_datos': return { ok: true };
    case 'resumen_general': return resumenGeneral(leer);
    case 'buscar_proyectos': return buscarProyectos(args, leer);
    case 'buscar_facturas': return buscarFacturas(args, leer);
    case 'buscar_recaudos': return buscarRecaudos(args, leer);
    case 'buscar_empresas': return buscarEmpresas(args, leer);
    default: return { error: `Herramienta desconocida: ${nombre}` };
  }
}

module.exports = {
  id: ID,
  nombre: 'FullService',
  /** Rol propio del área; además entra quien supervisa todas las áreas (ver registro.js). */
  rolesPropios: ['fullservice'],
  colecciones: COLECCIONES,
  alcance: 'proyectos, facturación, recaudos y empresas',
  ejemplosFueraDeAlcance: 'estudiantes, formaciones, espacios, agendamientos u oportunidades de otras áreas',
  herramientas: HERRAMIENTAS,
  ejecutar,
};

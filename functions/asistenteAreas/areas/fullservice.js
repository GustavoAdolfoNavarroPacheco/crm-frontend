// Área FullService del asistente: proyectos, facturación, recaudos y el catálogo de empresas. SOLO lectura.
// Las colecciones de esta lista son las únicas que sus herramientas pueden leer (ver crearLector en comun.js).

const {
  normalizarTexto, contiene, comoFechaISO, contarPor, limitar, suma, formatearMonto, herramienta, textoParam, HERRAMIENTA_NO_REQUIERE_DATOS,
  numeroDeCampo, limiteDeMonto, enRangoMonto, rangoDeFecha, limitesDeFecha, enRangoFechas, ordenarLista, parametroOrden, hoyISO,
} = require('../comun');
const { herramientasDeEscritura } = require('../escrituras');
const { calcularCartera, PLAZO_PAGO_DIAS } = require('../cartera');

const ID = 'fullservice';
const COLECCIONES = ['proyectos', 'facturas', 'recaudos', 'empresas'];

const HERRAMIENTAS_CONSULTA = [
  HERRAMIENTA_NO_REQUIERE_DATOS,
  herramienta(
    'resumen_general',
    'Devuelve las cifras EXACTAS de toda el área (no una muestra): proyectos (total, por estado y por etapa), facturas (total y valor facturado) y recaudos (total y valor recaudado). Úsala para "¿cómo vamos?", cuántos hay o totales generales.',
  ),
  herramienta(
    'buscar_proyectos',
    'Busca proyectos por nombre, empresa, etapa, estado, comercial, rango de valor o de fecha de inicio. Sin filtros devuelve todos. Úsala también cuando la persona escriba solo una etapa, un estado o un comercial (p. ej. «START», «activos», «Ana»): eso es un FILTRO, no el nombre de un proyecto. Los valores que existen están en la lista de VALORES de tus instrucciones.',
    {
      texto: textoParam('Parte del nombre o la descripción del proyecto. No lo uses para etapas, estados ni comerciales: para eso están los parámetros de abajo.'),
      empresa: textoParam('Parte del nombre de la empresa del proyecto.'),
      etapa: textoParam('Etapa del proyecto (p. ej. START, DEVELOP). «sin definir» para los que no tienen etapa.'),
      estado: textoParam('Estado del proyecto (p. ej. activo, pausado, cerrado, cancelado).'),
      comercial: textoParam('Parte del nombre del comercial responsable.'),
      valor_min: textoParam('Valor mínimo en pesos, solo el número (p. ej. 4500000 o 4.500.000). Se compara con el valor final o, si no hay, con el aproximado.'),
      valor_max: textoParam('Valor máximo en pesos, solo el número (p. ej. 4500000 o 4.500.000).'),
      desde: textoParam('Fecha de inicio del proyecto desde esta fecha, formato YYYY-MM-DD.'),
      hasta: textoParam('Fecha de inicio del proyecto hasta esta fecha, formato YYYY-MM-DD.'),
      orden: parametroOrden('Cómo ordenar: mas_reciente o mas_antiguo (por fecha de inicio), mayor_valor o menor_valor. Sin orden, el de los datos.'),
    },
  ),
  herramienta(
    'buscar_facturas',
    'Busca facturas por empresa, número, comercial, línea, rango de fechas o rango de valor. Devuelve también la suma del valor de TODAS las facturas encontradas.',
    {
      empresa: textoParam('Parte del nombre de la empresa.'),
      numero_factura: textoParam('Número de factura (o parte de él).'),
      comercial: textoParam('Parte del nombre del comercial.'),
      linea: textoParam('Línea de negocio.'),
      desde: textoParam('Fecha mínima, formato YYYY-MM-DD.'),
      hasta: textoParam('Fecha máxima, formato YYYY-MM-DD.'),
      valor_min: textoParam('Valor mínimo de la factura en pesos, solo el número (p. ej. 1000000).'),
      valor_max: textoParam('Valor máximo de la factura en pesos, solo el número (p. ej. 1000000).'),
      orden: parametroOrden('Cómo ordenar: mas_reciente o mas_antiguo (por fecha), mayor_valor o menor_valor. Sin orden, las más recientes primero.'),
    },
  ),
  herramienta(
    'buscar_recaudos',
    'Busca recaudos (pagos recibidos) por empresa, número de factura, rango de fechas o rango de valor. Devuelve también la suma de TODOS los recaudos encontrados.',
    {
      empresa: textoParam('Parte del nombre de la empresa.'),
      numero_factura: textoParam('Número de la factura a la que corresponde el recaudo.'),
      desde: textoParam('Fecha mínima, formato YYYY-MM-DD.'),
      hasta: textoParam('Fecha máxima, formato YYYY-MM-DD.'),
      valor_min: textoParam('Valor mínimo del recaudo en pesos, solo el número (p. ej. 400000).'),
      valor_max: textoParam('Valor máximo del recaudo en pesos, solo el número (p. ej. 400000).'),
      orden: parametroOrden('Cómo ordenar: mas_reciente o mas_antiguo (por fecha), mayor_valor o menor_valor. Sin orden, las más recientes primero.'),
    },
  ),
  herramienta(
    'consultar_cartera',
    'Cartera de las empresas: saldo pendiente, facturas vencidas y días de mora, calculados igual que la pantalla de Cartera (plazo de pago de 30 días, recaudos repartidos entre facturas con el mismo número). Por defecto, las facturas del año en curso. Úsala para "quién debe", "qué está en mora", "la cartera de X" o "facturas vencidas".',
    {
      empresa: textoParam('Parte del nombre de la empresa.'),
      estado: { type: 'string', enum: ['En mora', 'Al día', 'Pagado'], description: 'Estado de la empresa en cartera.' },
      dias_mora_min: textoParam('Solo empresas con al menos una factura con estos días de mora o más (solo el número, p. ej. 30).'),
      anio: textoParam('Año de las facturas, con cuatro cifras (p. ej. 2025). Por defecto el año en curso, como la pantalla de Cartera.'),
    },
  ),
  herramienta(
    'buscar_empresas',
    'Busca empresas del catálogo por nombre, razón social, NIT o sector.',
    { texto: textoParam('Parte del nombre, razón social, NIT o sector.') },
  ),
];

// Consultas y escrituras (crear, editar, eliminar): las escrituras solo PROPONEN; la persona confirma con botones.
const HERRAMIENTAS = [...HERRAMIENTAS_CONSULTA, ...herramientasDeEscritura(ID)];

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

/** Etiqueta que usan los datos cuando un proyecto todavía no tiene etapa (la misma que pone contarPor). */
const SIN_DEFINIR = 'Sin definir';

/** ¿Este proyecto está en la etapa pedida? «sin definir» (o «sin etapa») busca los que no tienen ninguna. */
function enEtapa(proyecto, etapa) {
  const pedida = normalizarTexto(etapa);
  if (pedida === 'sin definir' || pedida === 'sin etapa') return !String(proyecto.etapaActual || '').trim();
  return contiene(proyecto.etapaActual, etapa);
}

/** Valores reales de los filtros de proyectos, para que el modelo reconozca una etapa, un estado o un comercial aunque la persona no diga
 * qué es. Se lee de los datos: si mañana aparece una etapa nueva, Orbit ya la conoce. */
async function vocabulario(leer) {
  const proyectos = await leer('proyectos');
  const valores = (campo) => {
    const unicos = [...new Set(proyectos.map((p) => String(p[campo] || '').trim()).filter(Boolean))];
    return unicos.sort((a, b) => a.localeCompare(b, 'es'));
  };
  const etapas = valores('etapaActual');
  if (proyectos.some((p) => !String(p.etapaActual || '').trim())) etapas.push(SIN_DEFINIR);
  return [
    { descripcion: 'etapa de proyecto (parámetro etapa de buscar_proyectos)', valores: etapas },
    { descripcion: 'estado de proyecto (parámetro estado de buscar_proyectos)', valores: valores('estado') },
    { descripcion: 'comercial responsable (parámetro comercial de buscar_proyectos)', valores: valores('comercial') },
  ];
}

/** Si el texto buscado es, tal cual, un valor de etapa, estado o comercial, devuelve el parámetro que le corresponde; si no, null. */
function parametroDeValor(texto, proyectos) {
  const buscado = normalizarTexto(texto);
  if (!buscado) return null;
  const coincide = (valores) => valores.some((v) => normalizarTexto(v) === buscado);
  const etapas = [...new Set(proyectos.map((p) => String(p.etapaActual || '').trim()).filter(Boolean))];
  if (coincide(etapas)) return { parametro: 'etapa', valor: texto.trim() };
  if (coincide(proyectos.map((p) => String(p.estado || '').trim()))) return { parametro: 'estado', valor: texto.trim() };
  if (coincide(proyectos.map((p) => String(p.comercial || '').trim()))) return { parametro: 'comercial', valor: texto.trim() };
  return null;
}

/** Valor de un proyecto para filtrar y ordenar: el final o, si no hay, el aproximado. */
const valorDeProyecto = (p) => numeroDeCampo(p.valorFinal) ?? numeroDeCampo(p.valorAproximado);

async function buscarProyectos({ texto, empresa, estado, comercial, etapa, valor_min: min, valor_max: max, desde, hasta, orden }, leer) {
  const [proyectos, empresas] = await Promise.all([leer('proyectos'), empresa ? leer('empresas') : Promise.resolve([])]);
  const nombreEmpresa = new Map(empresas.map((e) => [e.id, e.nombre]));
  const fechas = limitesDeFecha(desde, hasta);
  const valorMin = limiteDeMonto(min);
  const valorMax = limiteDeMonto(max);
  const filtrados = proyectos
    .map((p) => ({ ...p, _empresa: p.empresaNombre || nombreEmpresa.get(p.empresaId) || null }))
    .filter((p) => (!texto || contiene(p.nombre, texto) || contiene(p.descripcion, texto))
      && (!empresa || contiene(p._empresa, empresa))
      && (!estado || contiene(p.estado, estado))
      && (!comercial || contiene(p.comercial, comercial))
      && (!etapa || enEtapa(p, etapa))
      && enRangoFechas(rangoDeFecha(p.fechaInicio), fechas.desde, fechas.hasta)
      && enRangoMonto(valorDeProyecto(p), valorMin, valorMax));
  const lista = ordenarLista(filtrados, orden, { fecha: (p) => rangoDeFecha(p.fechaInicio)?.inicio, valor: valorDeProyecto })
    .map((p) => ({
      id: p.id,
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
  // Lo buscado como nombre no existe, pero es un valor de un filtro: el modelo debe repetir la búsqueda con ese filtro, no decir que no se puede filtrar.
  const aviso = !lista.length && texto ? parametroDeValor(texto, proyectos) : null;
  const pista = aviso
    ? { aviso: `«${texto}» no es el nombre de un proyecto, sino un valor de ${aviso.parametro === 'etapa' ? 'etapa' : aviso.parametro}. Repite buscar_proyectos con ${aviso.parametro}="${aviso.valor}" (sin texto) antes de responder.` }
    : undefined;
  return limitar(lista, { estado: (p) => p.estado, etapa: (p) => p.etapaActual || SIN_DEFINIR }, pista);
}

async function buscarFacturas({ empresa, numero_factura: numero, comercial, linea, desde, hasta, valor_min: min, valor_max: max, orden }, leer) {
  const fechas = limitesDeFecha(desde, hasta);
  const valorMin = limiteDeMonto(min);
  const valorMax = limiteDeMonto(max);
  const filtradas = (await leer('facturas'))
    .filter((f) => (!empresa || contiene(f.empresaNombre, empresa))
      && (!numero || contiene(f.numeroFactura, numero))
      && (!comercial || contiene(f.comercial, comercial))
      && (!linea || contiene(f.linea, linea))
      && enRangoFechas(rangoDeFecha(f.fecha), fechas.desde, fechas.hasta)
      && enRangoMonto(f.valorTotal, valorMin, valorMax));
  const crudas = ordenarLista(filtradas, orden || 'mas_reciente', { fecha: (f) => rangoDeFecha(f.fecha)?.inicio, valor: (f) => numeroDeCampo(f.valorTotal) });
  const lista = crudas.map((f) => ({
    id: f.id,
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

async function buscarRecaudos({ empresa, numero_factura: numero, desde, hasta, valor_min: min, valor_max: max, orden }, leer) {
  const fechas = limitesDeFecha(desde, hasta);
  const valorMin = limiteDeMonto(min);
  const valorMax = limiteDeMonto(max);
  const filtrados = (await leer('recaudos'))
    .filter((r) => (!empresa || contiene(r.empresaNombre, empresa))
      && (!numero || contiene(r.numeroFactura, numero))
      && enRangoFechas(rangoDeFecha(r.fecha), fechas.desde, fechas.hasta)
      && enRangoMonto(r.valor, valorMin, valorMax));
  const crudos = ordenarLista(filtrados, orden || 'mas_reciente', { fecha: (r) => rangoDeFecha(r.fecha)?.inicio, valor: (r) => numeroDeCampo(r.valor) });
  const lista = crudos.map((r) => ({
    id: r.id,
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
    .map((e) => ({ id: e.id, nombre: e.nombre, razonSocial: e.razonSocial, nit: e.nit, sector: e.sector, ciudad: e.ciudad, pais: e.pais }));
  return limitar(lista, { sector: (e) => e.sector });
}

/** Cartera por empresa, con el mismo cálculo de la pantalla de Cartera. Por defecto, el año en curso, igual que esa pantalla. */
async function consultarCartera({ empresa, estado, dias_mora_min: diasMinimos, anio }, leer) {
  const hoy = hoyISO();
  const anioConsultado = anio ? Number(anio) : Number(hoy.slice(0, 4));
  if (!Number.isInteger(anioConsultado) || anioConsultado < 2000 || anioConsultado > 2100) throw new Error('Indica el año con cuatro cifras, p. ej. 2026.');
  const minimo = diasMinimos ? Number(diasMinimos) : null;
  if (minimo !== null && (!Number.isInteger(minimo) || minimo < 0)) throw new Error('Indica los días de mora como número entero, p. ej. 30.');
  const [facturas, recaudos] = await Promise.all([leer('facturas'), leer('recaudos')]);
  const diasQueCuentan = (f) => f.estadoPago === 'Pendiente' && (minimo === null || f.diasMora >= minimo);
  const filtradas = calcularCartera(facturas, recaudos, { hoy, anio: anioConsultado })
    .filter((e) => contiene(e.empresaNombre, empresa)
      && (!estado || normalizarTexto(e.estadoFinal) === normalizarTexto(estado))
      && (minimo === null || e.facturas.some(diasQueCuentan)));
  const filas = filtradas.map((e) => {
    const pendientes = e.facturas.filter(diasQueCuentan);
    return {
      empresa: e.empresaNombre,
      estado: e.estadoFinal,
      valor_facturado: formatearMonto(e.valorFacturadoTotal),
      valor_recaudado: formatearMonto(e.valorRecaudadoTotal),
      saldo_pendiente_de_la_empresa: formatearMonto(e.carteraPendienteTotal),
      facturas_con_saldo: pendientes.length,
      facturas_vencidas: pendientes.filter((f) => f.diasMora > 0).length,
      dias_de_mora_maximos: Math.max(0, ...pendientes.map((f) => f.diasMora)),
      detalle_pendientes: pendientes.slice(0, 10).map((f) => ({
        numeroFactura: f.numeroFactura,
        fechaEmision: f.fechaEmision,
        fechaVencimiento: f.fechaVencimiento,
        diasMora: f.diasMora,
        saldo: formatearMonto(f.saldoPendiente),
      })),
    };
  });
  return limitar(filas, { estado: (e) => e.estado }, {
    anio: anioConsultado,
    plazo_de_pago_dias: PLAZO_PAGO_DIAS,
    suma_saldo_pendiente_de_todos_los_resultados: formatearMonto(suma(filtradas, (e) => e.carteraPendienteTotal)),
    nota: 'Mismo cálculo que la pantalla de Cartera. "saldo_pendiente_de_la_empresa" es el de toda la empresa; "detalle_pendientes" lista sus facturas con saldo (máximo 10).',
  });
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
    case 'consultar_cartera': return consultarCartera(args, leer);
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
  vocabulario,
};

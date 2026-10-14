// Área Hubux del asistente: espacios, agendamientos (con consulta de disponibilidad) y oportunidades comerciales. SOLO lectura.

const {
  contiene, hoyISO, sumarDias, contarPor, limitar, suma, formatearMonto, herramienta, textoParam, HERRAMIENTA_NO_REQUIERE_DATOS,
} = require('../comun');

const ID = 'hubux';
const COLECCIONES = ['hubux_espacios', 'hubux_agendamientos', 'hubux_oportunidades'];
/** Etapas en las que la oportunidad ya no está abierta (ver ETAPAS_OPORTUNIDAD_HUBUX_FINALES en el CRM). */
const ETAPAS_FINALES = ['Facturado', 'Perdido', 'Cancelado'];

const HERRAMIENTAS = [
  HERRAMIENTA_NO_REQUIERE_DATOS,
  herramienta(
    'resumen_general',
    'Devuelve las cifras EXACTAS del área (no una muestra): espacios activos e inactivos, agendamientos de hoy y de los próximos 7 días, y oportunidades (total, por etapa y valor de las abiertas). Úsala para "¿cómo vamos?", cuántos hay o totales generales.',
  ),
  herramienta(
    'buscar_espacios',
    'Busca espacios por nombre, tipo o ubicación. Por defecto incluye también los inactivos, indicando su estado.',
    {
      texto: textoParam('Parte del nombre o la ubicación del espacio.'),
      tipo: textoParam('Tipo de espacio.'),
      solo_activos: { type: 'boolean', description: 'true para excluir los espacios inactivos.' },
    },
  ),
  herramienta(
    'buscar_agendamientos',
    'Busca agendamientos (reservas, confirmaciones y bloqueos de espacios) por fecha, rango de fechas, espacio, estado o cliente.',
    {
      fecha: textoParam('Fecha exacta, formato YYYY-MM-DD.'),
      desde: textoParam('Fecha mínima, formato YYYY-MM-DD.'),
      hasta: textoParam('Fecha máxima, formato YYYY-MM-DD.'),
      espacio: textoParam('Parte del nombre del espacio.'),
      estado: textoParam('Estado: Reservado, Confirmado o Bloqueado.'),
      cliente: textoParam('Parte del nombre del cliente.'),
    },
  ),
  herramienta(
    'consultar_disponibilidad',
    'Dice qué espacios ACTIVOS están libres y cuáles ocupados en una fecha, opcionalmente en una franja horaria. Un espacio bloqueado, reservado o confirmado cuenta como ocupado.',
    {
      fecha: textoParam('Fecha a consultar, formato YYYY-MM-DD.'),
      hora_inicio: textoParam('Hora de inicio en formato 24 h HH:MM (opcional).'),
      hora_fin: textoParam('Hora de fin en formato 24 h HH:MM (opcional).'),
      tipo: textoParam('Tipo de espacio (opcional).'),
    },
    ['fecha'],
  ),
  herramienta(
    'buscar_oportunidades',
    'Busca oportunidades comerciales por cliente, etapa o tipo de espacio.',
    {
      cliente: textoParam('Parte del nombre del cliente.'),
      etapa: textoParam('Etapa (p. ej. Prospecto, Cotizado, Disponibilidad, Reservado, Cerrado, Facturado, Perdido, Cancelado).'),
      tipo_espacio: textoParam('Tipo de espacio solicitado.'),
    },
  ),
];

const hora = (h) => String(h || '').slice(0, 5);

/** Dos franjas se traslapan si cada una empieza antes de que la otra termine ("HH:MM" con ceros se compara como texto). */
const seTraslapan = (aIni, aFin, bIni, bFin) => hora(aIni) < hora(bFin) && hora(bIni) < hora(aFin);

async function resumenGeneral(leer) {
  const [espacios, agendamientos, oportunidades] = await Promise.all([leer('hubux_espacios'), leer('hubux_agendamientos'), leer('hubux_oportunidades')]);
  const hoy = hoyISO();
  const limite = sumarDias(hoy, 7);
  const deHoy = agendamientos.filter((a) => a.fecha === hoy);
  const proximos = agendamientos.filter((a) => a.fecha > hoy && a.fecha <= limite);
  const abiertas = oportunidades.filter((o) => !ETAPAS_FINALES.includes(o.etapa));
  return {
    espacios_activos: espacios.filter((e) => e.activo !== false).length,
    espacios_inactivos: espacios.filter((e) => e.activo === false).length,
    agendamientos_hoy: deHoy.length,
    agendamientos_hoy_por_estado: contarPor(deHoy, { estado: (a) => a.estado }).estado,
    agendamientos_proximos_7_dias: proximos.length,
    oportunidades_total: oportunidades.length,
    oportunidades_abiertas: abiertas.length,
    oportunidades_por_etapa: contarPor(oportunidades, { etapa: (o) => o.etapa }).etapa,
    valor_oportunidades_abiertas: formatearMonto(suma(abiertas, (o) => o.valor)),
    fecha_de_hoy: hoy,
  };
}

async function buscarEspacios({ texto, tipo, solo_activos: soloActivos }, leer) {
  const lista = (await leer('hubux_espacios'))
    .filter((e) => (!texto || contiene(e.nombre, texto) || contiene(e.ubicacion, texto))
      && (!tipo || contiene(e.tipo, tipo))
      && (!soloActivos || e.activo !== false))
    .map((e) => ({ nombre: e.nombre, tipo: e.tipo, capacidad: e.capacidad, ubicacion: e.ubicacion, activo: e.activo !== false, observaciones: e.observaciones || null }));
  return limitar(lista, { tipo: (e) => e.tipo });
}

async function buscarAgendamientos({ fecha, desde, hasta, espacio, estado, cliente }, leer) {
  const [agendamientos, espacios] = await Promise.all([leer('hubux_agendamientos'), leer('hubux_espacios')]);
  const nombreEspacio = new Map(espacios.map((e) => [e.id, e.nombre]));
  const lista = agendamientos
    .map((a) => ({ ...a, _espacio: nombreEspacio.get(a.espacioId) || null }))
    .filter((a) => (!fecha || a.fecha === fecha)
      && (!desde || a.fecha >= desde)
      && (!hasta || a.fecha <= hasta)
      && (!espacio || contiene(a._espacio, espacio))
      && (!estado || contiene(a.estado, estado))
      && (!cliente || contiene(a.cliente, cliente)))
    .sort((a, b) => `${a.fecha} ${a.horaInicio}`.localeCompare(`${b.fecha} ${b.horaInicio}`))
    .map((a) => ({
      fecha: a.fecha,
      horaInicio: hora(a.horaInicio),
      horaFin: hora(a.horaFin),
      espacio: a._espacio,
      estado: a.estado,
      cliente: a.cliente || null,
      observaciones: a.observaciones || null,
    }));
  return limitar(lista, { estado: (a) => a.estado, espacio: (a) => a.espacio });
}

async function consultarDisponibilidad({ fecha, hora_inicio: horaInicio, hora_fin: horaFin, tipo }, leer) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(fecha || ''))) return { error: 'Indica la fecha en formato YYYY-MM-DD.' };
  const [espacios, agendamientos] = await Promise.all([leer('hubux_espacios'), leer('hubux_agendamientos')]);
  const delDia = agendamientos.filter((a) => a.fecha === fecha);
  const conRango = Boolean(horaInicio && horaFin);
  const libres = [];
  const ocupados = [];
  espacios.filter((e) => e.activo !== false && (!tipo || contiene(e.tipo, tipo))).forEach((e) => {
    const suyos = delDia.filter((a) => a.espacioId === e.id).sort((a, b) => hora(a.horaInicio).localeCompare(hora(b.horaInicio)));
    const chocan = conRango ? suyos.filter((a) => seTraslapan(a.horaInicio, a.horaFin, horaInicio, horaFin)) : suyos;
    const ficha = { espacio: e.nombre, tipo: e.tipo, capacidad: e.capacidad };
    if (chocan.length === 0) libres.push(ficha);
    else ocupados.push({ ...ficha, franjas_ocupadas: chocan.map((a) => ({ desde: hora(a.horaInicio), hasta: hora(a.horaFin), estado: a.estado, cliente: a.cliente || null })) });
  });
  return {
    fecha,
    franja_consultada: conRango ? `${hora(horaInicio)} a ${hora(horaFin)}` : 'todo el día',
    espacios_libres_total: libres.length,
    espacios_ocupados_total: ocupados.length,
    espacios_libres: libres.slice(0, 30),
    espacios_ocupados: ocupados.slice(0, 30),
  };
}

async function buscarOportunidades({ cliente, etapa, tipo_espacio: tipoEspacio }, leer) {
  const crudas = (await leer('hubux_oportunidades'))
    .filter((o) => (!cliente || contiene(o.cliente, cliente)) && (!etapa || contiene(o.etapa, etapa)) && (!tipoEspacio || contiene(o.tipoEspacio, tipoEspacio)));
  const lista = crudas.map((o) => ({
    cliente: o.cliente,
    contacto: o.contacto || null,
    tipoEspacio: o.tipoEspacio,
    etapa: o.etapa,
    valor: formatearMonto(o.valor),
    fechaEvento: o.fechaEvento || null,
    observaciones: o.observaciones || null,
  }));
  return limitar(lista, { etapa: (o) => o.etapa }, { suma_valor_de_todos_los_resultados: formatearMonto(suma(crudas, (o) => o.valor)) });
}

/** `contexto` no se usa aquí: en Hubux quien tiene el rol ve toda el área. */
async function ejecutar(nombre, args, _contexto, leer) {
  switch (nombre) {
    case 'no_requiere_datos': return { ok: true };
    case 'resumen_general': return resumenGeneral(leer);
    case 'buscar_espacios': return buscarEspacios(args, leer);
    case 'buscar_agendamientos': return buscarAgendamientos(args, leer);
    case 'consultar_disponibilidad': return consultarDisponibilidad(args, leer);
    case 'buscar_oportunidades': return buscarOportunidades(args, leer);
    default: return { error: `Herramienta desconocida: ${nombre}` };
  }
}

module.exports = {
  id: ID,
  nombre: 'Hubux',
  rolesPropios: ['hubux'],
  colecciones: COLECCIONES,
  alcance: 'espacios, agendamientos, disponibilidad y oportunidades comerciales',
  ejemplosFueraDeAlcance: 'proyectos, facturas, formaciones o estudiantes de otras áreas',
  herramientas: HERRAMIENTAS,
  ejecutar,
};

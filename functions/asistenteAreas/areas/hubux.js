// Área Hubux del asistente: espacios, agendamientos (con consulta de disponibilidad) y oportunidades comerciales. SOLO lectura.

const {
  contiene, hoyISO, sumarDias, contarPor, limitar, suma, formatearMonto, herramienta, textoParam, HERRAMIENTA_NO_REQUIERE_DATOS,
  numeroDeCampo, limiteDeMonto, enRangoMonto, rangoDeFecha, limitesDeFecha, enRangoFechas, ordenarLista, parametroOrden,
} = require('../comun');
const { herramientasDeEscritura } = require('../escrituras');

const ID = 'hubux';
// `hubux_agendamientos_historial` es la bitácora de cambios de los agendamientos (solo se crea, nunca se edita ni se borra).
const COLECCIONES = ['hubux_espacios', 'hubux_agendamientos', 'hubux_oportunidades', 'hubux_agendamientos_historial'];
/** Etapas en las que la oportunidad ya no está abierta (ver ETAPAS_OPORTUNIDAD_HUBUX_FINALES en el CRM). */
const ETAPAS_FINALES = ['Facturado', 'Perdido', 'Cancelado'];

const HERRAMIENTAS_CONSULTA = [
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
    'buscar_historial_agendamientos',
    'Historial de cambios de los agendamientos: quién creó, modificó o eliminó una reserva, cuándo, y qué cambió (de qué valor a qué valor). Úsala para "quién modificó esta reserva", "qué se cambió hoy", "quién eliminó un agendamiento". No muestra cambios de otras áreas.',
    {
      accion: { type: 'string', enum: ['Creado', 'Modificado', 'Eliminado'], description: 'Tipo de cambio.' },
      espacio: textoParam('Parte del nombre del espacio.'),
      usuario: textoParam('Parte del correo o del nombre de quien hizo el cambio.'),
      cliente: textoParam('Parte del nombre del cliente de la reserva.'),
      fecha_agendada: textoParam('Fecha de la reserva afectada, formato YYYY-MM-DD.'),
      cambio_desde: textoParam('Cambios hechos desde esta fecha, formato YYYY-MM-DD.'),
      cambio_hasta: textoParam('Cambios hechos hasta esta fecha, formato YYYY-MM-DD.'),
    },
  ),
  herramienta(
    'buscar_oportunidades',
    'Busca oportunidades comerciales por cliente, etapa, tipo de espacio, rango de valor o rango de fecha del evento. Devuelve también la suma del valor de TODAS las oportunidades encontradas.',
    {
      cliente: textoParam('Parte del nombre del cliente.'),
      etapa: textoParam('Etapa (p. ej. Prospecto, Cotizado, Disponibilidad, Reservado, Cerrado, Facturado, Perdido, Cancelado).'),
      tipo_espacio: textoParam('Tipo de espacio solicitado.'),
      valor_min: textoParam('Valor mínimo de la oportunidad en pesos, solo el número (p. ej. 2000000).'),
      valor_max: textoParam('Valor máximo de la oportunidad en pesos, solo el número (p. ej. 2000000).'),
      fecha_evento_desde: textoParam('Fecha del evento desde esta fecha, formato YYYY-MM-DD.'),
      fecha_evento_hasta: textoParam('Fecha del evento hasta esta fecha, formato YYYY-MM-DD.'),
      orden: parametroOrden('Cómo ordenar: mas_reciente o mas_antiguo (por fecha del evento), mayor_valor o menor_valor. Sin orden, el de los datos.'),
    },
  ),
];

// Consultas y escrituras (crear, editar, eliminar): las escrituras solo PROPONEN; la persona confirma con botones.
const HERRAMIENTAS = [...HERRAMIENTAS_CONSULTA, ...herramientasDeEscritura(ID)];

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
    .map((e) => ({ id: e.id, nombre: e.nombre, tipo: e.tipo, capacidad: e.capacidad, ubicacion: e.ubicacion, activo: e.activo !== false, observaciones: e.observaciones || null }));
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
      id: a.id,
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

async function buscarOportunidades({
  cliente, etapa, tipo_espacio: tipoEspacio, valor_min: min, valor_max: max, fecha_evento_desde: desde, fecha_evento_hasta: hasta, orden,
}, leer) {
  const fechas = limitesDeFecha(desde, hasta);
  const valorMin = limiteDeMonto(min);
  const valorMax = limiteDeMonto(max);
  const filtradas = (await leer('hubux_oportunidades'))
    .filter((o) => (!cliente || contiene(o.cliente, cliente))
      && (!etapa || contiene(o.etapa, etapa))
      && (!tipoEspacio || contiene(o.tipoEspacio, tipoEspacio))
      && enRangoFechas(rangoDeFecha(o.fechaEvento), fechas.desde, fechas.hasta)
      && enRangoMonto(o.valor, valorMin, valorMax));
  const crudas = ordenarLista(filtradas, orden, { fecha: (o) => rangoDeFecha(o.fechaEvento)?.inicio, valor: (o) => numeroDeCampo(o.valor) });
  const lista = crudas.map((o) => ({
    id: o.id,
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

/** Bitácora de cambios de agendamientos, más reciente primero. Quien tiene el rol de Hubux ve toda el área. */
async function buscarHistorialAgendamientos({ accion, espacio, usuario, cliente, fecha_agendada: fechaAgendada, cambio_desde: cambioDesde, cambio_hasta: cambioHasta }, leer) {
  const fechas = limitesDeFecha(cambioDesde, cambioHasta);
  const cuando = (e) => (e.createdAt && typeof e.createdAt.toDate === 'function' ? e.createdAt.toDate() : new Date(e.createdAt)).getTime();
  const lista = (await leer('hubux_agendamientos_historial'))
    .filter((e) => (!accion || e.accion === accion)
      && contiene(e.espacioNombre, espacio)
      && contiene(e.usuario, usuario)
      && contiene(e.cliente, cliente)
      && (!fechaAgendada || e.fecha === fechaAgendada)
      && enRangoFechas(rangoDeFecha(e.createdAt), fechas.desde, fechas.hasta))
    .sort((a, b) => cuando(b) - cuando(a))
    .map((e) => ({
      cuando: rangoDeFecha(e.createdAt)?.inicio ?? null,
      accion: e.accion,
      quien: e.usuario,
      espacio: e.espacioNombre,
      fecha_reserva: e.fecha,
      horario: `${hora(e.horaInicio)} a ${hora(e.horaFin)}`,
      cliente: e.cliente || null,
      estado: e.estado,
      cambios: (e.cambios || []).map((c) => ({ campo: c.campo, antes: c.antes, despues: c.despues })),
    }));
  return limitar(lista, { accion: (e) => e.accion, espacio: (e) => e.espacio });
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
    case 'buscar_historial_agendamientos': return buscarHistorialAgendamientos(args, leer);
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

// Entidades de FullService que el asistente puede escribir: proyectos, facturas, recaudos, empresas y clientes.
// Campos, valores permitidos y efectos espejo de functions/… y de src/features/proyectos, finanzas y fullservice (ver las referencias
// en los comentarios de cada entidad). Las cifras que se calculan (cartera, saldos, valor final) NUNCA se escriben desde el chat.

const { formatearMonto, rangoDeFecha } = require('../../comun');
const { registrarEntidad } = require('../motor');
const { db, ahora, ahoraIso, limpio, leer, donde, nombresDeCatalogo, notificar, claveNombre, referencias, esFullService, sinPermiso } = require('./base');

const ESTADOS_PROYECTO = ['identificación', 'negociación', 'activo', 'facturado', 'cerrado', 'pausado', 'perdido', 'cancelado'];
const PORCENTAJE = { tipo: 'entero', etiqueta: 'El porcentaje de cierre', min: 0, max: 100 };
const FECHA_ISO = (f) => (f instanceof Date ? f.toISOString().slice(0, 10) : rangoDeFecha(f)?.inicio ?? null);

/** Igual que en las consultas: la fecha de una factura se compara por día, sin importar cómo se guardó. */
const valorComparableFecha = (clave, valor) => {
  if (clave !== 'fecha') return String(valor ?? '');
  if (valor && typeof valor.toDate === 'function') return valor.toDate().toISOString().slice(0, 10);
  return FECHA_ISO(valor) ?? '';
};
const valorVisibleFecha = (clave, valor) => (clave === 'fecha' ? (FECHA_ISO(valor) ?? '(vacío)') : String(valor ?? '(vacío)'));

// ---------------------------------------------------------------------------------------------
// PROYECTO. El alta replica ProyectoDialog.tsx (etapa START, fase trazabilidad, sin cotizar, valor final 0).
// La etapa, la fase, la cotización, los arrays de fases y los PDFs se mueven en su pantalla: no se tocan desde el chat.
// ---------------------------------------------------------------------------------------------
registrarEntidad({
  area: 'fullservice',
  id: 'proyecto',
  etiqueta: 'el proyecto',
  coleccion: 'proyectos',
  campos: {
    nombre: { tipo: 'texto', etiqueta: 'El nombre', obligatorio: true, min: 3, max: 150 },
    empresaId: { tipo: 'referencia', etiqueta: 'La empresa', obligatorio: true, coleccion: 'empresas', nombreDe: (e) => e.nombre, nitDe: (e) => e.nit },
    estado: { tipo: 'enum', etiqueta: 'El estado', valores: ESTADOS_PROYECTO, obligatorio: false },
    valorAproximado: { tipo: 'monto', etiqueta: 'El valor aproximado', obligatorio: false },
    porcentajeCierre: { ...PORCENTAJE, obligatorio: false },
  },
  editables: ['nombre', 'estado', 'valorAproximado', 'porcentajeCierre'],
  operaciones: ['crear', 'editar', 'eliminar'],
  permiso: (_op, permisos) => sinPermiso(esFullService(permisos), 'Tu cuenta no puede modificar proyectos desde el chat.'),
  enriquecer: async (valores) => {
    const empresa = await leer('empresas', valores.empresaId);
    return { ...valores, empresaNombre: empresa ? empresa.nombre : '', estado: valores.estado || 'activo', porcentajeCierre: valores.porcentajeCierre ?? 0 };
  },
  validarNegocio: async (valores, { id }) => {
    const errores = [];
    if (valores.empresaId !== undefined) {
      const empresa = await leer('empresas', valores.empresaId);
      if (!empresa) errores.push('La empresa indicada no existe en el catálogo de empresas.');
    }
    if (valores.nombre !== undefined && id && valores.empresaId === undefined) {
      // Al editar el nombre, la empresa de referencia es la que ya tiene el proyecto: no cambia.
      const actual = await leer('proyectos', id);
      if (!actual) errores.push('El proyecto ya no existe.');
    }
    return errores;
  },
  duplicados: async (valores, { id }) => {
    if (valores.nombre === undefined) return [];
    const actual = id ? await leer('proyectos', id) : null;
    const empresaId = valores.empresaId ?? actual?.empresaId;
    if (!empresaId) return [];
    const clave = claveNombre(valores.nombre);
    const mismos = (await donde('proyectos', 'empresaId', empresaId))
      .filter((p) => p.id !== id && claveNombre(p.nombre) === clave);
    return mismos.map((p) => `«${p.nombre}» (${p.id})`);
  },
  crear: async (valores, { actor }) => {
    const empresa = await leer('empresas', valores.empresaId);
    const ref = await db().collection('proyectos').add(limpio({
      nombre: valores.nombre,
      empresaId: valores.empresaId,
      empresaNombre: empresa.nombre,
      estado: valores.estado || 'activo',
      etapaActual: 'START',
      faseActual: 'trazabilidad',
      estadoCotizacion: 'sin_cotizar',
      valorAproximado: valores.valorAproximado ?? 0,
      valorFinal: 0,
      porcentajeCierre: valores.porcentajeCierre ?? 0,
      alcances: [],
      facturas: [],
      trazabilidad: [],
      createdAt: ahora(),
    }));
    await notificar('proyecto_registro', `Se registró el proyecto «${valores.nombre}» (${empresa.nombre})`, `/fullservice/proyectos/${ref.id}/seguimiento`, actor);
    return ref.id;
  },
  editar: async (id, cambios) => {
    await db().collection('proyectos').doc(id).update({ ...cambios, updatedAt: ahoraIso() });
  },
  eliminar: async (id) => {
    await db().collection('proyectos').doc(id).delete();
  },
  // Las facturas de la colección global que apuntan al proyecto (proyectoId) quedarían colgadas: se avisa, no se borran.
  dependencias: async (id) => {
    const cuentas = await referencias([['facturas globales vinculadas', 'facturas', 'proyectoId', id]]);
    return [
      'Los PDFs del proyecto en Storage no se borran.',
      ...cuentas.map((c) => `Quedan ${c} apuntando a un proyecto que ya no existe.`),
    ];
  },
  etiquetaRegistro: (d) => `«${d.nombre}»`,
  resumenRegistro: (d) => [
    `Empresa: ${d.empresaNombre || d.empresaId || '(sin empresa)'}`,
    `Estado: ${d.estado || '(sin estado)'}`,
    `Valor aproximado: ${formatearMonto(d.valorAproximado) ?? '$0'}`,
    `Porcentaje de cierre: ${d.porcentajeCierre ?? 0}%`,
  ],
});

// ---------------------------------------------------------------------------------------------
// FACTURA. Alta como FacturaDialog: valor total = cantidad × precio. Número único en toda la colección (la regla del bot).
// El monto y la cantidad NO se editan desde el chat: cambian la cartera; se corrigen en la pantalla de Facturación.
// ---------------------------------------------------------------------------------------------
registrarEntidad({
  area: 'fullservice',
  id: 'factura',
  etiqueta: 'la factura',
  coleccion: 'facturas',
  campos: {
    numeroFactura: { tipo: 'texto', etiqueta: 'El número de factura', obligatorio: true, min: 1, max: 40 },
    empresaId: { tipo: 'referencia', etiqueta: 'La empresa', obligatorio: true, coleccion: 'empresas', nombreDe: (e) => e.nombre, nitDe: (e) => e.nit },
    fecha: { tipo: 'fecha', etiqueta: 'La fecha', obligatorio: true },
    descripcion: { tipo: 'texto_largo', etiqueta: 'La descripción', obligatorio: false, max: 300 },
    cantidad: { tipo: 'entero', etiqueta: 'La cantidad', obligatorio: true, min: 1, max: 100000 },
    precioUnitario: { tipo: 'monto', etiqueta: 'El precio unitario', obligatorio: true },
    comercial: { tipo: 'texto', etiqueta: 'El comercial', obligatorio: false, min: 1, max: 120 },
    linea: { tipo: 'texto', etiqueta: 'La línea de negocio', obligatorio: false, min: 1, max: 120 },
  },
  editables: ['numeroFactura', 'fecha', 'descripcion', 'comercial', 'linea'],
  operaciones: ['crear', 'editar', 'eliminar'],
  permiso: (_op, permisos) => sinPermiso(esFullService(permisos), 'Tu cuenta no puede modificar facturas desde el chat.'),
  valorComparable: valorComparableFecha,
  valorVisible: valorVisibleFecha,
  enriquecer: async (valores) => {
    const empresa = await leer('empresas', valores.empresaId);
    return { ...valores, empresaNombre: empresa ? empresa.nombre : '', nit: empresa ? empresa.nit : '', valorTotal: (valores.cantidad ?? 0) * (valores.precioUnitario ?? 0) };
  },
  validarNegocio: async (valores) => {
    const errores = [];
    if (valores.empresaId !== undefined) {
      const empresa = await leer('empresas', valores.empresaId);
      if (!empresa) errores.push('La empresa indicada no existe en el catálogo de empresas.');
    }
    if (valores.comercial !== undefined && !(await nombresDeCatalogo('comerciales')).includes(valores.comercial)) {
      errores.push(`«${valores.comercial}» no es un comercial del catálogo. Usa uno de los comerciales registrados.`);
    }
    if (valores.linea !== undefined && !(await nombresDeCatalogo('lineas')).includes(valores.linea)) {
      errores.push(`«${valores.linea}» no es una línea de negocio del catálogo.`);
    }
    return errores;
  },
  duplicados: async (valores, { id }) => {
    if (valores.numeroFactura === undefined) return [];
    const iguales = (await donde('facturas', 'numeroFactura', valores.numeroFactura)).filter((f) => f.id !== id);
    return iguales.map((f) => `la factura «${f.numeroFactura}» (${f.id})`);
  },
  crear: async (valores, { actor }) => {
    const empresa = await leer('empresas', valores.empresaId);
    const total = valores.cantidad * valores.precioUnitario;
    const ref = await db().collection('facturas').add(limpio({
      numeroFactura: valores.numeroFactura,
      empresaId: valores.empresaId,
      empresaNombre: empresa.nombre,
      nit: empresa.nit || '',
      fecha: new Date(valores.fecha),
      descripcion: valores.descripcion || '',
      cantidad: valores.cantidad,
      precioUnitario: valores.precioUnitario,
      valorTotal: total,
      comercial: valores.comercial || '',
      linea: valores.linea || '',
      createdAt: ahora(),
    }));
    await notificar('factura_registro', `Se registró la factura «${valores.numeroFactura}» de ${empresa.nombre} por ${formatearMonto(total)}`, '/fullservice/facturacion', actor);
    return ref.id;
  },
  editar: async (id, cambios) => {
    const datos = { ...cambios };
    if (datos.fecha !== undefined) datos.fecha = new Date(datos.fecha);
    await db().collection('facturas').doc(id).update(datos);
  },
  eliminar: async (id) => {
    await db().collection('facturas').doc(id).delete();
  },
  // Los recaudos de ese número se quedan sin factura: la cartera dejaría de conciliarlos. Se avisa; no se borran.
  dependencias: async (id, doc) => {
    const recaudos = await donde('recaudos', 'numeroFactura', doc.numeroFactura);
    return recaudos.length ? [`${recaudos.length} recaudo(s) con el número ${doc.numeroFactura} quedarán sin factura y dejarán de conciliarse en la cartera.`] : [];
  },
  etiquetaRegistro: (d) => `«${d.numeroFactura}»`,
  resumenRegistro: (d) => [
    `Número: ${d.numeroFactura || '(sin número)'}`,
    `Empresa: ${d.empresaNombre || '(sin empresa)'}`,
    `Fecha: ${FECHA_ISO(d.fecha) ?? '(sin fecha)'}`,
    `Valor total: ${formatearMonto(d.valorTotal) ?? '$0'}`,
  ],
});

// ---------------------------------------------------------------------------------------------
// RECAUDO. El número de recaudo debe ser único (la regla del bot); la factura debe existir.
// El comentario no se escribe desde el chat (campo libre con datos internos).
// ---------------------------------------------------------------------------------------------
registrarEntidad({
  area: 'fullservice',
  id: 'recaudo',
  etiqueta: 'el recaudo',
  coleccion: 'recaudos',
  campos: {
    numeroRecaudo: { tipo: 'texto', etiqueta: 'El número de recaudo', obligatorio: true, min: 1, max: 40 },
    numeroFactura: { tipo: 'texto', etiqueta: 'El número de la factura', obligatorio: true, min: 1, max: 40 },
    fecha: { tipo: 'fecha', etiqueta: 'La fecha', obligatorio: true },
    valor: { tipo: 'monto', etiqueta: 'El valor', obligatorio: true },
    metodoPago: { tipo: 'texto', etiqueta: 'El método de pago', obligatorio: false, min: 1, max: 60 },
  },
  editables: ['fecha', 'valor', 'metodoPago'],
  operaciones: ['crear', 'editar', 'eliminar'],
  permiso: (_op, permisos) => sinPermiso(esFullService(permisos), 'Tu cuenta no puede modificar recaudos desde el chat.'),
  valorComparable: valorComparableFecha,
  valorVisible: valorVisibleFecha,
  validarNegocio: async (valores) => {
    const errores = [];
    if (valores.numeroFactura !== undefined) {
      const facturas = await donde('facturas', 'numeroFactura', valores.numeroFactura);
      if (!facturas.length) errores.push(`No existe una factura con el número «${valores.numeroFactura}»: primero hay que registrarla.`);
    }
    if (valores.valor !== undefined && valores.valor <= 0) errores.push('El valor del recaudo debe ser mayor que cero.');
    return errores;
  },
  duplicados: async (valores, { id }) => {
    if (valores.numeroRecaudo === undefined) return [];
    const iguales = (await donde('recaudos', 'numeroRecaudo', valores.numeroRecaudo)).filter((r) => r.id !== id);
    return iguales.map((r) => `el recaudo «${r.numeroRecaudo}» (${r.id})`);
  },
  crear: async (valores, { actor }) => {
    const factura = (await donde('facturas', 'numeroFactura', valores.numeroFactura))[0];
    const ref = await db().collection('recaudos').add(limpio({
      numeroRecaudo: valores.numeroRecaudo,
      numeroFactura: valores.numeroFactura,
      fecha: new Date(valores.fecha),
      valor: valores.valor,
      metodoPago: valores.metodoPago || '',
      empresaNombre: factura.empresaNombre,
      nit: factura.nit || '',
      comercial: factura.comercial || '',
      linea: factura.linea || '',
      creadoPor: actor,
      createdAt: ahora(),
    }));
    return ref.id;
  },
  editar: async (id, cambios) => {
    const datos = { ...cambios };
    if (datos.fecha !== undefined) datos.fecha = new Date(datos.fecha);
    await db().collection('recaudos').doc(id).update(datos);
  },
  eliminar: async (id) => {
    await db().collection('recaudos').doc(id).delete();
  },
  dependencias: async () => ['No tiene Deshacer: borrarlo es definitivo, y la cartera de su factura vuelve a mostrar ese saldo como pendiente.'],
  etiquetaRegistro: (d) => `«${d.numeroRecaudo}»`,
  resumenRegistro: (d) => [
    `Número: ${d.numeroRecaudo || '(sin número)'}`,
    `Factura: ${d.numeroFactura || '(sin factura)'}`,
    `Fecha: ${FECHA_ISO(d.fecha) ?? '(sin fecha)'}`,
    `Valor: ${formatearMonto(d.valor) ?? '$0'}`,
  ],
});

// ---------------------------------------------------------------------------------------------
// EMPRESA. El chat crea y elimina, pero NO edita (regla de negocio). NIT único (bloquea); el nombre no se repite.
// Eliminar se bloquea si la empresa tiene proyectos, facturas o clientes: no se dejan datos colgados.
// ---------------------------------------------------------------------------------------------
registrarEntidad({
  area: 'fullservice',
  id: 'empresa',
  etiqueta: 'la empresa',
  coleccion: 'empresas',
  campos: {
    nombre: { tipo: 'texto', etiqueta: 'El nombre', obligatorio: true, min: 2, max: 150 },
    razonSocial: { tipo: 'texto', etiqueta: 'La razón social', obligatorio: true, min: 2, max: 200 },
    nit: { tipo: 'nit', etiqueta: 'El NIT', obligatorio: true },
  },
  editables: [],
  operaciones: ['crear', 'eliminar'],
  permiso: (_op, permisos) => sinPermiso(esFullService(permisos), 'Tu cuenta no puede modificar empresas desde el chat.'),
  duplicados: async (valores, { id }) => {
    const errores = [];
    if (valores.nit !== undefined) {
      const mismos = (await donde('empresas', 'nit', valores.nit)).filter((e) => e.id !== id);
      errores.push(...mismos.map((e) => `el NIT ya está en «${e.nombre}» (${e.id})`));
    }
    if (valores.nombre !== undefined) {
      const clave = claveNombre(valores.nombre);
      const iguales = (await db().collection('empresas').get()).docs
        .filter((d) => d.id !== id && claveNombre(d.data().nombre) === clave);
      errores.push(...iguales.map((d) => `ya existe una empresa llamada «${d.data().nombre}» (${d.id})`));
    }
    return errores;
  },
  crear: async (valores, { actor }) => {
    const ref = await db().collection('empresas').add(limpio({
      nombre: valores.nombre, razonSocial: valores.razonSocial, nit: valores.nit, creadoPor: actor, createdAt: ahora(),
    }));
    await notificar('empresa_registro', `Se registró la empresa «${valores.nombre}»`, '/fullservice/empresas', actor);
    return ref.id;
  },
  editar: async () => {
    throw new Error('Las empresas no se editan desde el chat.');
  },
  eliminar: async (id) => {
    await db().collection('empresas').doc(id).delete();
  },
  bloqueosEliminar: async (id) => {
    const usos = await referencias([
      ['proyectos', 'proyectos', 'empresaId', id],
      ['facturas', 'facturas', 'empresaId', id],
      ['clientes', 'clientes', 'empresaId', id],
    ]);
    return usos.length ? [`La empresa tiene ${usos.join(', ')} y quedarían sin empresa.`] : [];
  },
  dependencias: async () => ['Sus documentos adjuntos (RUT, cámara de comercio) en Storage no se borran.'],
  etiquetaRegistro: (d) => `«${d.nombre}»`,
  resumenRegistro: (d) => [`Razón social: ${d.razonSocial || '(sin razón social)'}`, `NIT: ${d.nit || '(sin NIT)'}`],
});

// ---------------------------------------------------------------------------------------------
// CLIENTE. Solo ELIMINAR desde el chat: crear exige cédula (dato personal) y editar lo excluye la regla del CRM. Eliminar se bloquea
// si hay proyectos o facturas que lo usan.
// ---------------------------------------------------------------------------------------------
registrarEntidad({
  area: 'fullservice',
  id: 'cliente',
  etiqueta: 'el cliente',
  coleccion: 'clientes',
  campos: {
    nombre: { tipo: 'texto', etiqueta: 'El nombre', obligatorio: true, min: 2, max: 150 },
    empresaId: { tipo: 'texto', etiqueta: 'La empresa', obligatorio: true },
  },
  editables: [],
  operaciones: ['eliminar'],
  permiso: (_op, permisos) => sinPermiso(esFullService(permisos), 'Tu cuenta no puede modificar clientes desde el chat.'),
  duplicados: async () => [],
  crear: async () => {
    throw new Error('Los clientes se crean desde la pantalla (exigen datos personales).');
  },
  editar: async () => {
    throw new Error('Los clientes no se editan desde el chat.');
  },
  eliminar: async (id) => {
    await db().collection('clientes').doc(id).delete();
  },
  bloqueosEliminar: async (id) => {
    const usos = await referencias([
      ['proyectos', 'proyectos', 'clienteId', id],
      ['facturas', 'facturas', 'clienteId', id],
    ]);
    return usos.length ? [`El cliente aparece en ${usos.join(' y en ')} y quedaría sin cliente.`] : [];
  },
  dependencias: async () => ['Sus archivos RUT y cámara de comercio en Storage no se borran.'],
  etiquetaRegistro: (d) => `«${d.nombre}»`,
  resumenRegistro: (d) => [`Cargo: ${d.cargo || '(sin cargo)'}`, `Rol: ${d.rol || '(sin rol)'}`],
});

module.exports = { ESTADOS_PROYECTO };

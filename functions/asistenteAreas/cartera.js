// Cartera de FullService para el asistente: el MISMO cálculo que la pantalla de Cartera (src/features/finanzas/hooks/useCartera.ts,
// computeCartera). Si cambia allá, cambia aquí. Los casos de pruebas-functions/carteraFullService.test.js son los de useCartera.test.ts
// y dan las mismas cifras. Aquí las fechas van como YYYY-MM-DD (día calendario de Colombia) en vez de Date.

const { rangoDeFecha, sumarDias } = require('./comun');

/** Plazo para pagar una factura, contado desde su emisión (igual que useCartera.ts). */
const PLAZO_PAGO_DIAS = 30;
const MS_POR_DIA = 24 * 60 * 60 * 1000;

const normalizar = (valor) => String(valor || '').trim().toUpperCase();

/** Días de a a b (YYYY-MM-DD). */
const diasEntre = (a, b) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / MS_POR_DIA);

/**
 * Agrupa las facturas por empresa (por empresaId), reparte cada recaudo en partes iguales entre las facturas que comparten número
 * (facturación recurrente) y calcula saldo, vencimiento, días de mora y estado. Solo cuenta las facturas del año `anio`.
 * `hoy` es YYYY-MM-DD. Devuelve una fila por empresa, ordenada por saldo pendiente de mayor a menor.
 */
function calcularCartera(facturas, recaudos, { hoy, anio }) {
  const recaudoPorNumero = new Map();
  (recaudos || []).forEach((r) => {
    const clave = normalizar(r.numeroFactura);
    if (!clave) return;
    recaudoPorNumero.set(clave, (recaudoPorNumero.get(clave) || 0) + (Number(r.valor) || 0));
  });

  const porEmpresa = new Map();
  (facturas || []).forEach((f) => {
    const fecha = rangoDeFecha(f.fecha)?.inicio;
    if (!f.empresaId || !fecha || Number(fecha.slice(0, 4)) !== anio) return;
    if (!porEmpresa.has(f.empresaId)) porEmpresa.set(f.empresaId, []);
    porEmpresa.get(f.empresaId).push({ ...f, _fecha: fecha });
  });

  const filas = [...porEmpresa].map(([, facturasEmpresa]) => {
    // Agrupa por número de factura dentro de la empresa: el recaudo se reparte entre todas las instancias del mismo número.
    const porNumero = new Map();
    facturasEmpresa.forEach((f) => {
      const clave = normalizar(f.numeroFactura);
      if (!porNumero.has(clave)) porNumero.set(clave, []);
      porNumero.get(clave).push(f);
    });

    const detalle = [];
    porNumero.forEach((grupo, clave) => {
      const recaudoPorFactura = (recaudoPorNumero.get(clave) || 0) / grupo.length;
      grupo.forEach((f) => {
        const vencimiento = sumarDias(f._fecha, PLAZO_PAGO_DIAS);
        const montoTotal = Number(f.valorTotal) || 0;
        const saldo = montoTotal - recaudoPorFactura;
        const pagada = saldo <= 0;
        detalle.push({
          numeroFactura: f.numeroFactura,
          fechaEmision: f._fecha,
          fechaVencimiento: vencimiento,
          diasMora: !pagada && hoy > vencimiento ? diasEntre(vencimiento, hoy) : 0,
          estadoPago: pagada ? 'Pagado' : 'Pendiente',
          montoTotal,
          recaudo: recaudoPorFactura,
          saldoPendiente: saldo,
        });
      });
    });
    detalle.sort((a, b) => (a.fechaEmision < b.fechaEmision ? 1 : a.fechaEmision > b.fechaEmision ? -1 : 0));

    const valorFacturado = detalle.reduce((s, d) => s + d.montoTotal, 0);
    const valorRecaudado = detalle.reduce((s, d) => s + d.recaudo, 0);
    const pendiente = valorFacturado - valorRecaudado;
    let estadoFinal = 'Al día';
    if (pendiente <= 0) estadoFinal = 'Pagado';
    else if (detalle.some((d) => d.diasMora > 0)) estadoFinal = 'En mora';

    return {
      empresaId: facturasEmpresa[0].empresaId,
      empresaNombre: facturasEmpresa[0].empresaNombre || '(Sin nombre)',
      valorFacturadoTotal: valorFacturado,
      valorRecaudadoTotal: valorRecaudado,
      carteraPendienteTotal: pendiente,
      estadoFinal,
      facturas: detalle,
    };
  });

  return filas.sort((a, b) => b.carteraPendienteTotal - a.carteraPendienteTotal);
}

module.exports = { calcularCartera, PLAZO_PAGO_DIAS };

import { useMemo } from 'react';
import { useData } from '@/contexts/DataContext';
import { CarteraEmpresaResumen, CarteraFacturaDetalle, Factura } from '@/types';

const PLAZO_PAGO_DIAS = 30;
const MS_POR_DIA = 24 * 60 * 60 * 1000;

function normalizar(valor?: string): string {
  return String(valor || '').trim().toUpperCase();
}

/**
 * Cartera unificada: agrupa las facturas por empresa (por empresaId, no por texto)
 * y reparte cada recaudo en partes iguales entre las facturas que comparten
 * un mismo número de factura (frecuente en facturación recurrente/mensual).
 * No lee ni escribe ninguna colección propia de "cartera": todo se deriva
 * en tiempo real de `facturas` + `recaudos`.
 *
 * Exportada como función pura (además del hook) para poder probarla sin
 * depender de Firebase/DataContext.
 */
export function computeCartera(
  facturas: Factura[],
  recaudos: { numeroFactura: string; valor: number }[],
  hoy: Date = new Date()
): CarteraEmpresaResumen[] {
  const anioActual = hoy.getFullYear();
  const facturasDelAnio = facturas.filter(f => {
    const fecha = f.fecha instanceof Date ? f.fecha : new Date(f.fecha);
    return fecha.getFullYear() === anioActual;
  });

  const porEmpresa = new Map<string, Factura[]>();
  facturasDelAnio.forEach(f => {
    if (!f.empresaId) return;
    if (!porEmpresa.has(f.empresaId)) porEmpresa.set(f.empresaId, []);
    porEmpresa.get(f.empresaId)!.push(f);
  });

  const recaudoPorNumero = new Map<string, number>();
  (recaudos || []).forEach(r => {
    const key = normalizar(r.numeroFactura);
    if (!key) return;
    recaudoPorNumero.set(key, (recaudoPorNumero.get(key) || 0) + (r.valor || 0));
  });

  const resultado: CarteraEmpresaResumen[] = [];

  porEmpresa.forEach((facturasEmpresa, empresaId) => {
    // Agrupar por # de factura dentro de la empresa: reparte el recaudo
    // entre todas las instancias que comparten número (ej. facturación mensual).
    const porNumero = new Map<string, Factura[]>();
    facturasEmpresa.forEach(f => {
      const key = normalizar(f.numeroFactura);
      if (!porNumero.has(key)) porNumero.set(key, []);
      porNumero.get(key)!.push(f);
    });

    const detalle: CarteraFacturaDetalle[] = [];

    porNumero.forEach((grupo, numeroKey) => {
      const recaudoTotalGrupo = recaudoPorNumero.get(numeroKey) || 0;
      const recaudoPorFactura = grupo.length > 0 ? recaudoTotalGrupo / grupo.length : 0;

      grupo.forEach(f => {
        const fechaEmision = f.fecha instanceof Date ? f.fecha : new Date(f.fecha);
        const fechaVencimiento = new Date(fechaEmision.getTime() + PLAZO_PAGO_DIAS * MS_POR_DIA);
        const montoTotal = f.valorTotal || 0;
        const saldoPendiente = montoTotal - recaudoPorFactura;
        const estadoPago: CarteraFacturaDetalle['estadoPago'] = saldoPendiente <= 0 ? 'Pagado' : 'Pendiente';
        const diasMora = estadoPago === 'Pendiente' && hoy.getTime() > fechaVencimiento.getTime()
          ? Math.floor((hoy.getTime() - fechaVencimiento.getTime()) / MS_POR_DIA)
          : 0;

        detalle.push({
          id: f.id,
          numeroFactura: f.numeroFactura,
          fechaEmision,
          fechaVencimiento,
          diasMora,
          estadoPago,
          montoTotal,
          recaudo: recaudoPorFactura,
          saldoPendiente,
        });
      });
    });

    detalle.sort((a, b) => b.fechaEmision.getTime() - a.fechaEmision.getTime());

    const valorFacturadoTotal = detalle.reduce((s, d) => s + d.montoTotal, 0);
    const valorRecaudadoTotal = detalle.reduce((s, d) => s + d.recaudo, 0);
    const carteraPendienteTotal = valorFacturadoTotal - valorRecaudadoTotal;

    let estadoFinal: CarteraEmpresaResumen['estadoFinal'];
    if (carteraPendienteTotal <= 0) {
      estadoFinal = 'Pagado';
    } else if (detalle.some(d => d.diasMora > 0)) {
      estadoFinal = 'En mora';
    } else {
      estadoFinal = 'Al día';
    }

    resultado.push({
      empresaId,
      empresaNombre: facturasEmpresa[0]?.empresaNombre || '(Sin nombre)',
      valorFacturadoTotal,
      valorRecaudadoTotal,
      carteraPendienteTotal,
      estadoFinal,
      facturas: detalle,
    });
  });

  return resultado.sort((a, b) => b.carteraPendienteTotal - a.carteraPendienteTotal);
}

export function useCartera(): CarteraEmpresaResumen[] {
  const { facturas, recaudos } = useData();
  return useMemo(() => computeCartera(facturas, recaudos), [facturas, recaudos]);
}

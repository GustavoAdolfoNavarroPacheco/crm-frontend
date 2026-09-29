// Indicadores de facturación y clientes de Reportes (§8.1/§8.2 del levantamiento): facturación
// pendiente, ingresos (lo recaudado) por modalidad, clientes activos y recurrencia de empresas.
// Lógica pura, sin Firestore, para poder probarla aparte de la pantalla.
//
// Nota de alcance: solo la modalidad Staffing genera una factura propia de Campuslands (§2.2),
// así que los ingresos por modalidad salen casi siempre en una sola barra; se muestra igual
// para que aparezca cuando otra modalidad empiece a facturar.

import { FacturaTechLeap } from './facturasTechLeapData';
import { RecaudoTechLeap } from './recaudosTechLeapData';
import { Vinculacion } from './vinculacionesData';
import { OportunidadTechLeap, MODALIDADES_VINCULACION } from './oportunidadesData';

/** Vinculaciones que ya ocurrieron o están en curso (no las que aún esperan documentos). */
const ESTADOS_VINCULACION_REALES = new Set(['Vinculado', 'En seguimiento', 'Finalizado']);
const ESTADOS_VINCULACION_EN_CURSO = new Set(['Vinculado', 'En seguimiento']);

export interface FacturacionTechLeap {
  /** Facturas sin pagar por completo (cualquier estado distinto de "Pagado"). */
  facturasPorCobrar: number;
  /** Suma de lo que falta por recaudar de esas facturas (valor − recaudado, nunca negativo). */
  valorPorCobrar: number;
  facturasConNovedad: number;
  /** Recaudos con fecha dentro del período, por modalidad de la vinculación de origen. */
  ingresosPorModalidad: { modalidad: string; valor: number }[];
  ingresosPeriodo: number;
  /** Empresas marcadas "Cliente activo" o con una vinculación en curso. */
  clientesActivos: number;
  /** Empresas con 2 o más vinculaciones (repiten). */
  empresasRecurrentes: number;
  /** Empresas con al menos una vinculación — base del porcentaje de recurrencia. */
  empresasConVinculacion: number;
}

interface Entrada {
  facturas: FacturaTechLeap[];
  recaudos: RecaudoTechLeap[];
  /** Vinculaciones que pasan los filtros (modalidad/responsable/ciudad), SIN filtrar por período. */
  vinculaciones: Vinculacion[];
  oportunidades: OportunidadTechLeap[];
  /** ¿la fecha (YYYY-MM-DD) cae dentro del período elegido? */
  enPeriodo: (fecha: string) => boolean;
}

export function calcularFacturacionTechLeap({ facturas, recaudos, vinculaciones, oportunidades, enPeriodo }: Entrada): FacturacionTechLeap {
  const vinculacionPorId = new Map(vinculaciones.map((v) => [v.id, v]));
  // Solo las facturas de las vinculaciones que pasan los filtros.
  const facturasFiltradas = facturas.filter((f) => vinculacionPorId.has(f.vinculacionId));
  const idsFactura = new Set(facturasFiltradas.map((f) => f.id));

  const recaudadoPorFactura = new Map<string, number>();
  recaudos.forEach((r) => {
    if (idsFactura.has(r.facturaId)) recaudadoPorFactura.set(r.facturaId, (recaudadoPorFactura.get(r.facturaId) ?? 0) + r.valor);
  });

  const pendientes = facturasFiltradas.filter((f) => f.estado !== 'Pagado');
  const valorPorCobrar = pendientes.reduce((acc, f) => acc + Math.max(f.valor - (recaudadoPorFactura.get(f.id) ?? 0), 0), 0);

  const modalidadDeFactura = new Map(facturasFiltradas.map((f) => [f.id, vinculacionPorId.get(f.vinculacionId)?.modalidad ?? 'Sin especificar']));
  const ingresos = new Map<string, number>(MODALIDADES_VINCULACION.map((m) => [m, 0]));
  let ingresosPeriodo = 0;
  recaudos.forEach((r) => {
    if (!idsFactura.has(r.facturaId) || !enPeriodo(r.fecha)) return;
    const modalidad = modalidadDeFactura.get(r.facturaId) ?? 'Sin especificar';
    ingresos.set(modalidad, (ingresos.get(modalidad) ?? 0) + r.valor);
    ingresosPeriodo += r.valor;
  });

  const empresasActivas = new Set<string>();
  oportunidades.forEach((op) => { if (op.estadoTechLeap === 'Cliente activo') empresasActivas.add(op.empresaId); });
  vinculaciones.forEach((v) => { if (ESTADOS_VINCULACION_EN_CURSO.has(v.estado)) empresasActivas.add(v.empresaId); });

  const vinculacionesPorEmpresa = new Map<string, number>();
  vinculaciones.filter((v) => ESTADOS_VINCULACION_REALES.has(v.estado)).forEach((v) => {
    vinculacionesPorEmpresa.set(v.empresaId, (vinculacionesPorEmpresa.get(v.empresaId) ?? 0) + 1);
  });

  return {
    facturasPorCobrar: pendientes.length,
    valorPorCobrar,
    facturasConNovedad: pendientes.filter((f) => f.estado === 'Con novedad').length,
    ingresosPorModalidad: Array.from(ingresos, ([modalidad, valor]) => ({ modalidad, valor })),
    ingresosPeriodo,
    clientesActivos: empresasActivas.size,
    empresasRecurrentes: Array.from(vinculacionesPorEmpresa.values()).filter((n) => n >= 2).length,
    empresasConVinculacion: vinculacionesPorEmpresa.size,
  };
}

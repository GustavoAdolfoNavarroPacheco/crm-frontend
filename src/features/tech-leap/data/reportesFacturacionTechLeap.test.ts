import { describe, expect, it } from 'vitest';
import { calcularFacturacionTechLeap } from './reportesFacturacionTechLeap';
import { FacturaTechLeap } from './facturasTechLeapData';
import { RecaudoTechLeap } from './recaudosTechLeapData';
import { Vinculacion } from './vinculacionesData';
import { OportunidadTechLeap } from './oportunidadesData';

const vinc = (over: Partial<Vinculacion>): Vinculacion => ({ id: 'v1', empresaId: 'e1', modalidad: 'Staffing', estado: 'Vinculado', ...over } as Vinculacion);
const fact = (over: Partial<FacturaTechLeap>): FacturaTechLeap => ({ id: 'f1', vinculacionId: 'v1', valor: 1_000_000, estado: 'Facturado', ...over } as FacturaTechLeap);
const rec = (over: Partial<RecaudoTechLeap>): RecaudoTechLeap => ({ id: 'r1', facturaId: 'f1', valor: 400_000, fecha: '2026-09-10', ...over } as RecaudoTechLeap);
const todoPeriodo = () => true;

describe('calcularFacturacionTechLeap', () => {
  it('la facturación por cobrar descuenta lo ya recaudado y ignora las pagadas', () => {
    const r = calcularFacturacionTechLeap({
      facturas: [fact({}), fact({ id: 'f2', vinculacionId: 'v2', valor: 500_000, estado: 'Pagado' })],
      recaudos: [rec({})],
      vinculaciones: [vinc({}), vinc({ id: 'v2', empresaId: 'e2' })],
      oportunidades: [],
      enPeriodo: todoPeriodo,
    });
    expect(r.facturasPorCobrar).toBe(1);
    expect(r.valorPorCobrar).toBe(600_000);
  });

  it('un recaudo mayor a la factura no genera saldo negativo', () => {
    const r = calcularFacturacionTechLeap({ facturas: [fact({})], recaudos: [rec({ valor: 2_000_000 })], vinculaciones: [vinc({})], oportunidades: [], enPeriodo: todoPeriodo });
    expect(r.valorPorCobrar).toBe(0);
  });

  it('cuenta las facturas con novedad', () => {
    const r = calcularFacturacionTechLeap({ facturas: [fact({ estado: 'Con novedad' })], recaudos: [], vinculaciones: [vinc({})], oportunidades: [], enPeriodo: todoPeriodo });
    expect(r.facturasConNovedad).toBe(1);
  });

  it('los ingresos son lo recaudado dentro del período, por modalidad; solo cuentan las vinculaciones filtradas', () => {
    const r = calcularFacturacionTechLeap({
      facturas: [fact({}), fact({ id: 'f9', vinculacionId: 'fuera' })],
      recaudos: [rec({}), rec({ id: 'r2', fecha: '2026-08-01', valor: 100_000 }), rec({ id: 'r3', facturaId: 'f9', valor: 999 })],
      vinculaciones: [vinc({})],
      oportunidades: [],
      enPeriodo: (fecha) => fecha >= '2026-09-01',
    });
    expect(r.ingresosPeriodo).toBe(400_000);
    expect(r.ingresosPorModalidad.find((m) => m.modalidad === 'Staffing')?.valor).toBe(400_000);
  });

  it('clientes activos: marcadas "Cliente activo" o con vinculación en curso, sin repetir', () => {
    const r = calcularFacturacionTechLeap({
      facturas: [], recaudos: [],
      vinculaciones: [vinc({ empresaId: 'e1' }), vinc({ id: 'v2', empresaId: 'e2', estado: 'En seguimiento' }), vinc({ id: 'v3', empresaId: 'e3', estado: 'Finalizado' })],
      oportunidades: [{ empresaId: 'e1', estadoTechLeap: 'Cliente activo' } as OportunidadTechLeap, { empresaId: 'e4', estadoTechLeap: 'Cliente activo' } as OportunidadTechLeap],
      enPeriodo: todoPeriodo,
    });
    expect(r.clientesActivos).toBe(3); // e1, e2, e4 (e3 ya finalizó)
  });

  it('recurrencia: empresas con 2 o más vinculaciones reales sobre las que tienen alguna', () => {
    const r = calcularFacturacionTechLeap({
      facturas: [], recaudos: [],
      vinculaciones: [
        vinc({ id: 'a', empresaId: 'e1' }), vinc({ id: 'b', empresaId: 'e1', estado: 'Finalizado' }),
        vinc({ id: 'c', empresaId: 'e2' }), vinc({ id: 'd', empresaId: 'e3', estado: 'Pendiente de documentos' }),
      ],
      oportunidades: [], enPeriodo: todoPeriodo,
    });
    expect(r.empresasRecurrentes).toBe(1);
    expect(r.empresasConVinculacion).toBe(2);
  });
});

import { describe, it, expect } from 'vitest';
import { computeCartera } from './useCartera';
import { Factura } from '@/types';

function factura(overrides: Partial<Factura>): Factura {
  return {
    id: 'f-default',
    empresaId: 'emp-1',
    fecha: new Date(2026, 0, 15),
    comercial: 'Test',
    linea: 'Test',
    nit: '900000000',
    empresaNombre: 'Empresa Test',
    descripcion: '',
    cantidad: 1,
    precioUnitario: 0,
    valorTotal: 0,
    numeroFactura: '1000',
    createdAt: new Date(2026, 0, 15),
    ...overrides,
  };
}

// Todas las fechas se construyen con new Date(año, mesIndex, día) — hora local,
// sin pasar por parsing de strings ISO (que se interpreta en UTC y puede
// desplazar el día/año según el huso horario de la máquina).
const HOY = new Date(2026, 7, 11); // 11 de agosto de 2026

function soloFecha(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

describe('computeCartera', () => {
  it('agrupa por empresaId y suma valorFactura/recaudo/pendiente a nivel de empresa', () => {
    const facturas = [
      factura({ id: 'f1', empresaId: 'emp-1', numeroFactura: '3000', valorTotal: 1_000_000 }),
      factura({ id: 'f2', empresaId: 'emp-1', numeroFactura: '3001', valorTotal: 2_000_000 }),
    ];
    const recaudos = [{ numeroFactura: '3000', valor: 1_000_000 }];

    const resultado = computeCartera(facturas, recaudos, HOY);

    expect(resultado).toHaveLength(1);
    const emp = resultado[0];
    expect(emp.empresaId).toBe('emp-1');
    expect(emp.valorFacturadoTotal).toBe(3_000_000);
    expect(emp.valorRecaudadoTotal).toBe(1_000_000);
    expect(emp.carteraPendienteTotal).toBe(2_000_000);
    expect(emp.facturas).toHaveLength(2);
  });

  it('reparte un recaudo en partes iguales entre facturas que comparten número (caso COLBEEF: mismo número, misma empresa, múltiples meses)', () => {
    const facturas = [
      factura({ id: 'f1', empresaId: 'emp-colbeef', numeroFactura: '3224', valorTotal: 40_000_000, fecha: new Date(2026, 0, 15) }),
      factura({ id: 'f2', empresaId: 'emp-colbeef', numeroFactura: '3224', valorTotal: 40_000_000, fecha: new Date(2026, 1, 15) }),
      factura({ id: 'f3', empresaId: 'emp-colbeef', numeroFactura: '3224', valorTotal: 40_000_000, fecha: new Date(2026, 2, 15) }),
    ];
    // Un recaudo agregado que en el join ingenuo por número parecía "sobrepago"
    const recaudos = [{ numeroFactura: '3224', valor: 60_000_000 }];

    const resultado = computeCartera(facturas, recaudos, HOY);
    const emp = resultado[0];

    // Cada factura recibe 60M / 3 = 20M, no el total completo
    emp.facturas.forEach(f => {
      expect(f.recaudo).toBe(20_000_000);
      expect(f.montoTotal).toBe(40_000_000);
      expect(f.saldoPendiente).toBe(20_000_000);
      expect(f.estadoPago).toBe('Pendiente');
    });

    // Ninguna factura individual queda "sobrepagada" (el artefacto que veíamos antes)
    expect(emp.facturas.every(f => f.saldoPendiente >= 0)).toBe(true);
    expect(emp.valorRecaudadoTotal).toBe(60_000_000);
    expect(emp.carteraPendienteTotal).toBe(60_000_000); // 120M facturado - 60M recaudado
  });

  it('un recaudo cuyo número de factura no existe en ninguna empresa simplemente no se atribuye a nadie (huérfano)', () => {
    const facturas = [
      factura({ id: 'f1', empresaId: 'emp-1', numeroFactura: '3000', valorTotal: 1_000_000 }),
    ];
    const recaudos = [{ numeroFactura: '9999-NO-EXISTE', valor: 500_000 }];

    const resultado = computeCartera(facturas, recaudos, HOY);
    const emp = resultado[0];

    expect(emp.valorRecaudadoTotal).toBe(0);
    expect(emp.carteraPendienteTotal).toBe(1_000_000);
  });

  it('calcula fecha de vencimiento a 30 días de la emisión, y días de mora solo si está vencida y pendiente', () => {
    const facturas = [
      // Emitida hace 45 días respecto a HOY (11 ago 2026) -> vencida hace 15 días, sin pagar
      factura({ id: 'f1', empresaId: 'emp-1', numeroFactura: 'A', valorTotal: 1_000_000, fecha: new Date(2026, 5, 27) }),
      // Emitida hace 10 días -> aún dentro del plazo de 30 días
      factura({ id: 'f2', empresaId: 'emp-1', numeroFactura: 'B', valorTotal: 1_000_000, fecha: new Date(2026, 7, 1) }),
    ];
    const resultado = computeCartera(facturas, [], HOY);
    const emp = resultado[0];

    const f1 = emp.facturas.find(f => f.numeroFactura === 'A')!;
    const f2 = emp.facturas.find(f => f.numeroFactura === 'B')!;

    expect(soloFecha(f1.fechaVencimiento)).toBe('2026-07-27');
    expect(f1.diasMora).toBeGreaterThan(0);
    expect(f1.estadoPago).toBe('Pendiente');

    expect(f2.diasMora).toBe(0); // aún no vence
    expect(f2.estadoPago).toBe('Pendiente');
  });

  it('estadoFinal es Pagado si no queda saldo, En mora si alguna factura está vencida, Al día si hay saldo pero nada vencido', () => {
    const pagada = computeCartera(
      [factura({ id: 'f1', empresaId: 'emp-a', numeroFactura: 'X', valorTotal: 1_000_000, fecha: new Date(2026, 7, 1) })],
      [{ numeroFactura: 'X', valor: 1_000_000 }],
      HOY
    );
    expect(pagada[0].estadoFinal).toBe('Pagado');

    const enMora = computeCartera(
      [factura({ id: 'f2', empresaId: 'emp-b', numeroFactura: 'Y', valorTotal: 1_000_000, fecha: new Date(2026, 5, 1) })],
      [],
      HOY
    );
    expect(enMora[0].estadoFinal).toBe('En mora');

    const alDia = computeCartera(
      [factura({ id: 'f3', empresaId: 'emp-c', numeroFactura: 'Z', valorTotal: 1_000_000, fecha: new Date(2026, 7, 5) })],
      [],
      HOY
    );
    expect(alDia[0].estadoFinal).toBe('Al día');
  });

  it('ignora facturas fuera del año 2026 y facturas sin empresaId', () => {
    const facturas = [
      factura({ id: 'f1', empresaId: 'emp-1', fecha: new Date(2025, 11, 31), valorTotal: 1_000_000 }),
      factura({ id: 'f2', empresaId: '', fecha: new Date(2026, 4, 1), valorTotal: 1_000_000 }),
      factura({ id: 'f3', empresaId: 'emp-1', fecha: new Date(2026, 4, 1), valorTotal: 1_000_000 }),
    ];
    const resultado = computeCartera(facturas, [], HOY);

    expect(resultado).toHaveLength(1);
    expect(resultado[0].facturas.map(f => f.id)).toEqual(['f3']);
  });
});

import { describe, expect, it } from 'vitest';
import type { Empresa, Factura, Meta, Proyecto, Recaudo } from '@/types';
import { actividadRecienteFullService, construirAtencionFullService, resumirMesFullService } from './dashboardFullServiceData';

const HOY = new Date(2026, 8, 24, 9, 0);

const empresa = (id: string, fechaReunion?: Date, reunion = true) => ({ id, nombre: `Empresa ${id}`, reunion, fechaReunion }) as Empresa;
const factura = (id: string, fecha: Date, valorTotal: number, numeroFactura = id) =>
  ({ id, empresaId: 'e1', empresaNombre: 'Acme', fecha, valorTotal, numeroFactura, createdAt: fecha }) as Factura;
const recaudo = (numeroFactura: string, valor: number, fecha: Date) =>
  ({ id: `r-${numeroFactura}`, numeroFactura, valor, fecha, empresaNombre: 'Acme', numeroRecaudo: '1', createdAt: fecha }) as Recaudo;

describe('construirAtencionFullService', () => {
  it('reuniones de hoy a 3 días; hoy es urgente y muestra la hora', () => {
    const items = construirAtencionFullService({
      empresas: [
        empresa('hoy', new Date(2026, 8, 24, 15, 0)),
        empresa('en3', new Date(2026, 8, 27)),
        empresa('lejos', new Date(2026, 8, 30)),
        empresa('ayer', new Date(2026, 8, 23)),
        empresa('sin', new Date(2026, 8, 24), false),
      ],
      facturas: [],
      recaudos: [],
      hoy: HOY,
    });
    expect(items.map((i) => i.id)).toEqual(['reunion-hoy', 'reunion-en3']);
    expect(items[0]).toMatchObject({ grupo: 'Reuniones', urgente: true, href: '/empresas/hoy' });
    expect(items[0].meta).toMatch(/^Hoy · 3:00/);
    expect(items[1].meta).toBe('En 3 días');
  });

  it('cartera: vencidas (con días de mora) antes que por vencer; ignora pagadas', () => {
    const items = construirAtencionFullService({
      empresas: [],
      facturas: [
        factura('vieja', new Date(2026, 7, 1), 1_000_000), // vence 31 ago → 24 d de mora
        factura('pagada', new Date(2026, 7, 1), 500_000),
        factura('proxima', new Date(2026, 7, 27), 2_000_000), // vence 26 sep
        factura('nueva', new Date(2026, 8, 20), 800_000), // vence 20 oct
      ],
      recaudos: [recaudo('pagada', 500_000, new Date(2026, 7, 10)), recaudo('vieja', 400_000, new Date(2026, 7, 15))],
      hoy: HOY,
    });
    expect(items.map((i) => i.id)).toEqual(['mora-vieja', 'vence-proxima']);
    expect(items[0]).toMatchObject({ grupo: 'Cartera vencida', meta: '24 d', urgente: true, href: '/fullservice/cartera/e1' });
    expect(items[0].detalle).toContain('Factura N° vieja');
    expect(items[1]).toMatchObject({ grupo: 'Por vencer', meta: 'Vence en 2 d', urgente: false });
  });
});

describe('resumirMesFullService', () => {
  it('suma solo el mes en curso y lo compara con la meta', () => {
    const r = resumirMesFullService({
      facturas: [factura('a', new Date(2026, 8, 5), 3_000_000), factura('b', new Date(2026, 7, 5), 9_000_000)],
      recaudos: [recaudo('a', 1_000_000, new Date(2026, 8, 10))],
      metas: [
        { id: 'm1', mes: '8', anio: '2026', tipo: 'facturacion', valor: 6_000_000, createdAt: HOY },
        { id: 'm2', mes: '7', anio: '2026', tipo: 'recaudo', valor: 1, createdAt: HOY },
      ] as Meta[],
      proyectos: [
        { id: 'p1', estado: 'activo', etapaActual: 'START' },
        { id: 'p2', estado: 'activo', etapaActual: 'DEVELOP' },
        { id: 'p3', estado: 'cerrado', etapaActual: 'DEVELOP' },
      ] as Proyecto[],
      hoy: HOY,
    });
    expect(r.facturacion).toEqual({ valor: 3_000_000, meta: 6_000_000, porcentaje: 50 });
    expect(r.recaudo).toEqual({ valor: 1_000_000, meta: null, porcentaje: null });
    expect(r.proyectosActivos).toBe(2);
    expect(r.porEtapa).toEqual({ START: 1, DEVELOP: 1 });
    // "a" (3 M, emitida el 5 sep) aún no vence; "b" (9 M, emitida el 5 ago, sin recaudos) sí.
    expect(r.carteraVencida).toEqual({ saldo: 9_000_000, facturas: 1 });
  });
});

describe('actividadRecienteFullService', () => {
  it('mezcla proyectos, facturas y recaudos del más nuevo al más viejo', () => {
    const eventos = actividadRecienteFullService(
      {
        proyectos: [{ id: 'p1', nombre: 'Portal', empresaNombre: 'Acme', createdAt: new Date(2026, 8, 22) } as Proyecto],
        facturas: [factura('f1', new Date(2026, 8, 23), 1_000_000)],
        recaudos: [recaudo('f1', 500_000, new Date(2026, 8, 24))],
      },
      2,
    );
    expect(eventos.map((e) => e.tipo)).toEqual(['Recaudo', 'Factura']);
    expect(eventos[0].href).toBe('/fullservice/cartera');
  });
});

import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CotizacionItem, Empresa, Proyecto } from '@/types';

/* jsPDF y autoTable se simulan: se comprueba QUÉ se escribe en el documento (filas, totales, nombre del archivo), no su dibujo. */
const pdf = vi.hoisted(() => ({
  textos: [] as string[],
  guardado: [] as string[],
  tabla: null as null | { head: string[][]; body: string[][]; foot: { content: string }[][] },
}));
vi.mock('jspdf', () => ({
  default: class {
    lastAutoTable = { finalY: 120 };
    setFillColor() {} setTextColor() {} setFontSize() {} setFont() {} setDrawColor() {} setLineWidth() {}
    rect() {} roundedRect() {} line() {} addImage() {}
    splitTextToSize(t: string) { return [t]; }
    text(t: string | string[]) { pdf.textos.push(Array.isArray(t) ? t.join(' ') : t); }
    save(nombre: string) { pdf.guardado.push(nombre); }
  },
}));
vi.mock('jspdf-autotable', () => ({
  default: (_doc: unknown, opciones: { head: string[][]; body: string[][]; foot: { content: string }[][] }) => { pdf.tabla = opciones; },
}));

import { PARAMETROS_COTIZACION_POR_DEFECTO, valorHoraRol } from '../../data/parametrosCotizacionData';
import { HOUR_FACTOR, aplanarFilas, formatCurrency } from './cotizacionFormato';
import { generarPdfCotizacion, type DatosPdfCotizacion } from './cotizacionPdf';

const item = (id: string, nombre: string, extra: Partial<CotizacionItem> = {}): CotizacionItem => ({ id, nombre, fase: '1', isOpen: true, dias: {}, children: [], ...extra });

describe('formatCurrency', () => {
  it('formatea en pesos colombianos, sin decimales', () => {
    expect(formatCurrency(1234567)).toMatch(/^\$\s?1\.234\.567$/);
    expect(formatCurrency(0)).toMatch(/^\$\s?0$/);
    expect(formatCurrency(1999.6)).toMatch(/^\$\s?2\.000$/);
  });
});

describe('HOUR_FACTOR', () => {
  it('es 1/8: una jornada de 8 horas', () => {
    expect(HOUR_FACTOR).toBe(0.125);
  });

  it('coincide con la jornada con la que se calcula el costo, así que capturar 8 horas o 1 día cuesta lo mismo', () => {
    expect(HOUR_FACTOR).toBe(1 / PARAMETROS_COTIZACION_POR_DEFECTO.jornada);
    const rol = PARAMETROS_COTIZACION_POR_DEFECTO.roles[0];
    const costoDeDias = (dias: number) => dias * PARAMETROS_COTIZACION_POR_DEFECTO.jornada * valorHoraRol(rol.id, PARAMETROS_COTIZACION_POR_DEFECTO);
    expect(costoDeDias(8 * HOUR_FACTOR)).toBeCloseTo(costoDeDias(1), 6);
  });
});

describe('aplanarFilas', () => {
  const arbol = [
    item('a', 'Módulo A', { children: [item('a1', 'Tarea A1', { children: [item('a1x', 'Subtarea')] }), item('a2', 'Tarea A2')] }),
    item('b', 'Módulo B', { isOpen: false, children: [item('b1', 'Tarea B1')] }),
  ];

  it('devuelve cada nodo con su nivel, en orden de lectura', () => {
    expect(aplanarFilas(arbol).map((f) => [f.id, f.level])).toEqual([['a', 0], ['a1', 1], ['a1x', 2], ['a2', 1], ['b', 0]]);
  });

  it('no incluye los hijos de un módulo cerrado, pero sí el módulo', () => {
    expect(aplanarFilas(arbol).map((f) => f.id)).not.toContain('b1');
  });

  it('un nodo sin `isOpen` cuenta como abierto', () => {
    const sinFlag = { ...item('c', 'C', { children: [item('c1', 'C1')] }), isOpen: undefined };
    expect(aplanarFilas([sinFlag]).map((f) => f.id)).toEqual(['c', 'c1']);
  });

  it('lista vacía → sin filas; y respeta el nivel inicial', () => {
    expect(aplanarFilas([])).toEqual([]);
    expect(aplanarFilas([item('z', 'Z')], 3)[0].level).toBe(3);
  });
});

describe('generarPdfCotizacion', () => {
  const costos: Record<string, number> = { a: 600, a1: 200, a2: 100, b: 400 };
  const dias: Record<string, number> = { a: 6, a1: 2, a2: 1, b: 4 };
  const items = [
    item('a', 'Módulo A', { fase: '1', children: [item('a1', 'Tarea A1'), item('a2', 'Tarea A2')] }),
    item('b', 'Módulo B', { fase: '2' }),
  ];
  const datos = (extra: Partial<DatosPdfCotizacion> = {}): DatosPdfCotizacion => ({
    proyecto: { id: 'p1', nombre: 'Portal Web Nuevo', empresaId: 'e1' } as Proyecto,
    empresas: [{ id: 'e1', nombre: 'Acme S.A.S.' } as Empresa],
    items,
    margen: 50,
    observaciones: '',
    totalCosto: 1000,
    calcNodeStats: (n) => ({ costo: costos[n.id] ?? 0, totalesRoles: {}, totalDias: dias[n.id] ?? 0 }),
    ...extra,
  });

  beforeEach(() => {
    pdf.textos = [];
    pdf.guardado = [];
    pdf.tabla = null;
    // El logo no se carga en jsdom: se simula una imagen que falla enseguida (el PDF debe generarse igual).
    vi.stubGlobal('Image', class { height = 0; width = 0; onload?: () => void; onerror?: () => void; set src(_v: string) { setTimeout(() => this.onerror?.(), 0); } });
  });

  it('guarda el archivo con el nombre del proyecto (espacios → «_»)', async () => {
    await generarPdfCotizacion(datos());
    expect(pdf.guardado).toEqual(['Cotizacion_Portal_Web_Nuevo.pdf']);
  });

  it('escribe la empresa (por id; si no existe, la del proyecto o N/A) y el proyecto', async () => {
    await generarPdfCotizacion(datos());
    expect(pdf.textos).toContain('Nombre: Acme S.A.S.');
    expect(pdf.textos).toContain('Proyecto: Portal Web Nuevo');
    pdf.textos = [];
    await generarPdfCotizacion(datos({ empresas: [], proyecto: { id: 'p', nombre: 'X', empresaId: 'nada', empresaNombre: 'Respaldo Ltda' } as Proyecto }));
    expect(pdf.textos).toContain('Nombre: Respaldo Ltda');
    pdf.textos = [];
    await generarPdfCotizacion(datos({ empresas: [], proyecto: { id: 'p', nombre: 'X', empresaId: 'nada' } as Proyecto }));
    expect(pdf.textos).toContain('Nombre: N/A');
  });

  it('una fila por módulo y tarea; el valor de venta (costo ÷ (1 − margen)) solo en los módulos de primer nivel', async () => {
    await generarPdfCotizacion(datos());
    const cuerpo = pdf.tabla!.body;
    expect(cuerpo.map((f) => f[0].trim())).toEqual(['Módulo A', 'Tarea A1', 'Tarea A2', 'Módulo B']);
    expect(cuerpo[1][0]).toBe('  Tarea A1'); // sangría por nivel
    // margen 50 % → factor 0,5: A = 600/0,5 = 1.200; B = 400/0,5 = 800
    expect(cuerpo[0][3]).toBe(formatCurrency(1200));
    expect(cuerpo[1][3]).toBe('-');
    expect(cuerpo[3][3]).toBe(formatCurrency(800));
  });

  it('el total de inversión usa el costo total con el margen', async () => {
    await generarPdfCotizacion(datos());
    expect(pdf.tabla!.foot[0][1].content).toBe(formatCurrency(2000)); // 1000 / 0,5
    expect(pdf.tabla!.foot[0][0].content).toBe('TOTAL INVERSIÓN COP');
  });

  it('en días muestra el tiempo con un decimal y «d»; en horas lo divide por HOUR_FACTOR y usa «h»', async () => {
    await generarPdfCotizacion(datos());
    expect(pdf.tabla!.head[0][2]).toBe('Tiempo (D)');
    expect(pdf.tabla!.body[0][2]).toBe('6.0 d');
    await generarPdfCotizacion(datos({ unit: 'horas' }));
    expect(pdf.tabla!.head[0][2]).toBe('Tiempo (H)');
    expect(pdf.tabla!.body[0][2]).toBe(`${(6 / HOUR_FACTOR).toFixed(1)} h`);
  });

  it('con módulos filtrados exporta solo esos (con sus tareas) y recalcula el total sobre ellos', async () => {
    await generarPdfCotizacion(datos({ filteredItemIds: ['b'] }));
    expect(pdf.tabla!.body.map((f) => f[0].trim())).toEqual(['Módulo B']);
    expect(pdf.tabla!.foot[0][1].content).toBe(formatCurrency(800)); // solo B: 400 / 0,5
  });

  it('un filtro vacío equivale a exportar todo', async () => {
    await generarPdfCotizacion(datos({ filteredItemIds: [] }));
    expect(pdf.tabla!.body).toHaveLength(4);
    expect(pdf.tabla!.foot[0][1].content).toBe(formatCurrency(2000));
  });

  it('las observaciones solo se escriben si existen', async () => {
    await generarPdfCotizacion(datos());
    expect(pdf.textos).not.toContain('OBSERVACIONES Y NOTAS:');
    pdf.textos = [];
    await generarPdfCotizacion(datos({ observaciones: 'Incluye soporte por 3 meses.' }));
    expect(pdf.textos).toContain('OBSERVACIONES Y NOTAS:');
    expect(pdf.textos).toContain('Incluye soporte por 3 meses.');
  });
});

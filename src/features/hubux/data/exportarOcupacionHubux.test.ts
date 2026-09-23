import { describe, expect, it, vi } from 'vitest';
import * as XLSX from 'xlsx-js-style';
import { AgendamientoHubux } from './agendamientosHubuxData';
import { EspacioHubux } from './espaciosHubuxData';
import { calcularReporteOcupacionHubux } from './ocupacionHubuxData';

const descargar = vi.fn();
vi.mock('@/lib/excelExport', async (importOriginal) => {
  const original = await importOriginal<typeof import('@/lib/excelExport')>();
  return { ...original, descargarLibroEstilizado: (...args: unknown[]) => descargar(...args) };
});

const { exportarOcupacionHubuxExcel } = await import('./exportarOcupacionHubux');

const espacios = [
  { id: 'a', nombre: 'Sputnik', tipo: 'Salón', capacidad: 35, ubicacion: 'Zona franca', activo: true },
  { id: 'b', nombre: 'Skylab', tipo: 'Salón', capacidad: 20, ubicacion: 'Zona franca', activo: true },
] as EspacioHubux[];

const agendamientos: AgendamientoHubux[] = [
  {
    id: '1', espacioId: 'a', fecha: '2026-09-26', horaInicio: '08:00', horaFin: '12:00', estado: 'Confirmado',
    cliente: 'Empresa A', oportunidadId: 'op1', origen: 'manual', serieId: 'serie_1', createdAt: '2026-09-20T00:00:00.000Z',
  },
];

const filas = (ws: XLSX.WorkSheet) => XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1 });

describe('exportarOcupacionHubuxExcel', () => {
  const reporte = calcularReporteOcupacionHubux(agendamientos, espacios, '2026-09-26', '2026-09-27');
  exportarOcupacionHubuxExcel(reporte, (id) => (id === 'op1' ? 'Oportunidad Empresa A' : undefined));
  const [nombreArchivo, hojas] = descargar.mock.calls[0] as [string, { nombre: string; ws: XLSX.WorkSheet }[]];

  it('nombra el archivo con el rango y genera las 3 hojas', () => {
    expect(nombreArchivo).toBe('Hubux_Ocupacion_2026-09-26_a_2026-09-27.xlsx');
    expect(hojas.map((h) => h.nombre)).toEqual(['Resumen', 'Ocupación diaria', 'Agendamientos']);
  });

  it('resumen: una fila por espacio más el total', () => {
    const resumen = filas(hojas[0].ws);
    const sputnik = resumen.find((f) => f[0] === 'Sputnik')!;
    expect(sputnik.slice(3, 8)).toEqual([28, 4, 0, '14%', 1]);
    expect(resumen[resumen.length - 1][0]).toBe('Total');
  });

  it('ocupación diaria: una columna por día y el promedio', () => {
    const diario = filas(hojas[1].ws);
    const encabezado = diario.find((f) => f[0] === 'Espacio')!;
    expect(encabezado).toHaveLength(1 + 2 + 1);
    expect(encabezado[encabezado.length - 1]).toBe('Promedio');
  });

  it('agendamientos: detalle legible con oportunidad y marca de lote', () => {
    const detalle = filas(hojas[2].ws);
    expect(detalle[1]).toEqual(['26/09/2026', 'sábado', 'Sputnik', '8:00 AM', '12:00 PM', 4, 'Confirmado', 'Empresa A', 'Oportunidad Empresa A', '—', 'Sí']);
  });
});

import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import type { PreferenciasTablaControl } from '@/hooks/usePreferenciasTabla';
import type { ColumnConfig } from '@/types';
import { ExcelTable } from './ExcelTable';

type Fila = { id: string; a: string; b: string; c: string };

const columnas: ColumnConfig<Fila>[] = [
  { key: 'a', header: 'Col A' },
  { key: 'b', header: 'Col B' },
  { key: 'c', header: 'Col C' },
];

const datos: Fila[] = [
  { id: '1', a: 'x1', b: 'z', c: 'k1' },
  { id: '2', a: 'x2', b: 'a', c: 'k2' },
];

/** Una vista como la que entrega `usePreferenciasTabla`, para probar la tabla sin pasar por el almacenamiento. */
const vista = (cambios: Partial<PreferenciasTablaControl> = {}): PreferenciasTablaControl => ({
  densidad: 'comoda',
  ocultas: new Set<string>(),
  cambiarDensidad: () => {},
  alternarColumna: () => {},
  restablecer: () => {},
  esPorDefecto: true,
  ...cambios,
});

const encabezados = () => screen.getAllByRole('columnheader').map((th) => th.textContent?.replace(/\s+/g, ' ').trim());
const primerasCeldas = () => screen.getAllByRole('row').slice(1).map((fila) => within(fila).getAllByRole('cell')[0].textContent);

describe('ExcelTable con la vista de la persona (botón «Vista»)', () => {
  it('sin vista se ve como la declara su página: todas las columnas', () => {
    render(<ExcelTable data={datos} columns={columnas} />);
    expect(encabezados()).toEqual(['Col A', 'Col B', 'Col C']);
  });

  it('con columnas ocultas, la tabla no las dibuja (ni su encabezado ni sus celdas)', () => {
    render(<ExcelTable data={datos} columns={columnas} vista={vista({ ocultas: new Set(['b']) })} />);
    expect(encabezados()).toEqual(['Col A', 'Col C']);
    expect(screen.queryByText('z')).not.toBeInTheDocument();
    expect(screen.getByText('k2')).toBeInTheDocument();
  });

  it('la primera columna (la que identifica la fila) nunca se oculta, aunque figure entre las ocultas', () => {
    render(<ExcelTable data={datos} columns={columnas} vista={vista({ ocultas: new Set(['a', 'c']) })} />);
    expect(encabezados()).toEqual(['Col A', 'Col B']);
  });

  it('densidad cómoda: texto normal y celdas holgadas; compacta: texto pequeño y el relleno compacto de la vista', () => {
    const { rerender } = render(<ExcelTable data={datos} columns={columnas} vista={vista()} />);
    expect(screen.getByRole('table')).toHaveClass('text-sm');
    expect(screen.getAllByRole('cell')[0]).toHaveClass('p-4');

    rerender(<ExcelTable data={datos} columns={columnas} vista={vista({ densidad: 'compacta' })} />);
    expect(screen.getByRole('table')).toHaveClass('text-xs');
    expect(screen.getAllByRole('cell')[0]).toHaveClass('px-3', 'py-2');
    expect(screen.getAllByRole('columnheader')[0]).toHaveClass('h-11', 'px-3');
  });

  it('con vista, la densidad la manda la persona, no el `compact` de la página', () => {
    render(<ExcelTable data={datos} columns={columnas} compact vista={vista({ densidad: 'comoda' })} />);
    expect(screen.getByRole('table')).toHaveClass('text-sm');
    expect(screen.getAllByRole('cell')[0]).toHaveClass('p-4');
  });

  it('con vista compacta, una tabla que declara su propio relleno compacto lo conserva', () => {
    render(<ExcelTable data={datos} columns={columnas} espaciadoCompacto={{ celda: 'px-9 py-9', encabezado: 'h-20 px-9' }} vista={vista({ densidad: 'compacta' })} />);
    expect(screen.getAllByRole('cell')[0]).toHaveClass('px-9', 'py-9');
  });

  it('sin vista, el `compact` de la página sigue funcionando como antes', () => {
    render(<ExcelTable data={datos} columns={columnas} compact />);
    expect(screen.getByRole('table')).toHaveClass('text-xs');
    expect(screen.getAllByRole('cell')[0]).toHaveClass('py-1', 'px-1');
  });

  it('sin filas, el mensaje vacío ocupa solo las columnas que se ven', () => {
    render(<ExcelTable data={[]} columns={columnas} vista={vista({ ocultas: new Set(['b']) })} />);
    expect(screen.getByText('No hay datos disponibles').closest('td')).toHaveAttribute('colspan', '2');
  });

  it('si se oculta la columna por la que se ordenaba, el orden se quita (sin su flecha nadie sabría por qué están así)', () => {
    const { rerender } = render(<ExcelTable data={datos} columns={columnas} vista={vista()} />);
    expect(primerasCeldas()).toEqual(['x1', 'x2']);

    fireEvent.click(screen.getByRole('button', { name: /Col B/ }));
    expect(primerasCeldas()).toEqual(['x2', 'x1']); // ordenada por B ascendente: 'a' antes que 'z'.

    rerender(<ExcelTable data={datos} columns={columnas} vista={vista({ ocultas: new Set(['b']) })} />);
    expect(primerasCeldas()).toEqual(['x1', 'x2']); // sin B, vuelve al orden original.

    rerender(<ExcelTable data={datos} columns={columnas} vista={vista()} />);
    expect(primerasCeldas()).toEqual(['x1', 'x2']); // y volver a mostrarla no reaplica el orden por su cuenta.
  });

  it('ocultar una columna que NO era la del orden no lo altera', () => {
    const { rerender } = render(<ExcelTable data={datos} columns={columnas} vista={vista()} />);
    fireEvent.click(screen.getByRole('button', { name: /Col B/ }));
    rerender(<ExcelTable data={datos} columns={columnas} vista={vista({ ocultas: new Set(['c']) })} />);
    expect(primerasCeldas()).toEqual(['x2', 'x1']);
  });
});

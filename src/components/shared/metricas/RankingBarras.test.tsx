import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RankingBarras } from './RankingBarras';
import { FiltrosMetricas } from './FiltrosMetricas';

const items = [
  { etiqueta: 'Bucaramanga', valor: 62, id: 'Bucaramanga' },
  { etiqueta: 'Medellín', valor: 22, id: 'Medellín' },
  { etiqueta: 'Cúcuta', valor: 13, id: 'Cúcuta' },
  { etiqueta: 'Bogotá', valor: 7, id: 'Bogotá' },
  { etiqueta: 'Cali', valor: 4, id: 'Cali' },
  { etiqueta: 'Pereira', valor: 2, id: 'Pereira' },
];

describe('RankingBarras', () => {
  it('sin onSeleccionar es solo lectura: las filas no son botones', () => {
    render(<RankingBarras items={items} modo="panel" />);
    expect(screen.queryAllByRole('button')).toHaveLength(0);
    expect(screen.getByText('Bucaramanga')).toBeInTheDocument();
  });

  it('con onSeleccionar las filas con id se eligen con un clic, y «Otros» no es elegible', async () => {
    const user = userEvent.setup();
    const alElegir = vi.fn();
    render(<RankingBarras items={items} modo="panel" maxFilas={4} onSeleccionar={alElegir} />);

    // 3 filas visibles + «Otros (3)» (que no es un botón)
    expect(screen.getAllByRole('button')).toHaveLength(3);
    expect(screen.getByText('Otros (3)')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Medellín/ }));
    expect(alElegir).toHaveBeenCalledWith(expect.objectContaining({ etiqueta: 'Medellín', id: 'Medellín', valor: 22 }));
  });

  it('marca como presionada solo la fila seleccionada', () => {
    render(<RankingBarras items={items} modo="panel" onSeleccionar={() => {}} seleccionadoId="Cúcuta" />);
    expect(screen.getByRole('button', { name: /Cúcuta/ })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: /Medellín/ })).toHaveAttribute('aria-pressed', 'false');
  });

  it('con «concentracion» dibuja una franja con la parte de cada fila en el total', () => {
    render(<RankingBarras items={items} modo="panel" maxFilas={4} concentracion />);
    const franja = screen.getByRole('img');
    expect(franja.getAttribute('aria-label')).toMatch(/Bucaramanga 56,4 %/);
    expect(franja.children).toHaveLength(4);
  });
});

describe('FiltrosMetricas — selecciones desde las gráficas', () => {
  it('muestra un chip removible por selección y «Limpiar» las quita todas', async () => {
    const user = userEvent.setup();
    const quitarCiudad = vi.fn();
    const quitarSector = vi.fn();
    render(
      <FiltrosMetricas
        filtros={[]}
        seleccionados={[
          { id: 'c', label: 'Ciudad', valor: 'Medellín', onQuitar: quitarCiudad },
          { id: 's', label: 'Sector', valor: 'Manufactura', onQuitar: quitarSector },
        ]}
      />,
    );
    expect(screen.getByText('Medellín')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Quitar selección Ciudad' }));
    expect(quitarCiudad).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: 'Limpiar' }));
    expect(quitarCiudad).toHaveBeenCalledTimes(2);
    expect(quitarSector).toHaveBeenCalledTimes(1);
  });
});

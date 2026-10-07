import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { BotonFiltros, BuscadorFiltro, CampoFiltro, FiltrosDesplegable } from './ControlesFiltro';

describe('BotonFiltros', () => {
  it('sin filtros activos no muestra insignia y mide lo mismo que el resto de controles de la barra (h-10)', () => {
    render(<BotonFiltros activos={0} />);
    const boton = screen.getByRole('button', { name: 'Filtros' });
    expect(boton).toHaveClass('h-10', 'text-sm', 'bg-card');
    expect(screen.queryByLabelText(/filtros? activos?/)).not.toBeInTheDocument();
  });

  it('con filtros activos muestra la insignia con el número y el nombre accesible en singular o plural', () => {
    const { rerender } = render(<BotonFiltros activos={1} />);
    expect(screen.getByLabelText('1 filtro activo')).toHaveTextContent('1');
    rerender(<BotonFiltros activos={3} />);
    expect(screen.getByLabelText('3 filtros activos')).toHaveTextContent('3');
  });
});

describe('FiltrosDesplegable', () => {
  it('el panel está cerrado hasta pulsar «Filtros» y muestra los campos que se le pasan', async () => {
    const user = userEvent.setup();
    render(
      <FiltrosDesplegable activos={0} onLimpiar={() => {}}>
        <CampoFiltro etiqueta="Estado"><span>campo-estado</span></CampoFiltro>
      </FiltrosDesplegable>,
    );
    expect(screen.queryByText('campo-estado')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Filtros' }));
    expect(screen.getByText('campo-estado')).toBeInTheDocument();
    expect(screen.getByText('Estado')).toBeInTheDocument();
  });

  it('«Quitar filtros» solo aparece con filtros activos y los limpia', async () => {
    const user = userEvent.setup();
    const onLimpiar = vi.fn();
    const { rerender } = render(<FiltrosDesplegable activos={0} onLimpiar={onLimpiar}><span>x</span></FiltrosDesplegable>);
    await user.click(screen.getByRole('button', { name: 'Filtros' }));
    expect(screen.queryByRole('button', { name: 'Quitar filtros' })).not.toBeInTheDocument();

    rerender(<FiltrosDesplegable activos={2} onLimpiar={onLimpiar}><span>x</span></FiltrosDesplegable>);
    await user.click(screen.getByRole('button', { name: 'Quitar filtros' }));
    expect(onLimpiar).toHaveBeenCalledTimes(1);
  });
});

describe('BuscadorFiltro', () => {
  it('es un campo de búsqueda con nombre accesible que informa lo escrito', () => {
    const onChange = vi.fn();
    render(<BuscadorFiltro valor="" onChange={onChange} placeholder="Nombre o correo…" />);
    const campo = screen.getByRole('searchbox', { name: 'Nombre o correo…' });
    fireEvent.change(campo, { target: { value: 'ana' } });
    expect(onChange).toHaveBeenCalledWith('ana');
  });
});
